import { NextResponse } from 'next/server';
import { createServerSupabase } from '@/lib/supabase/server';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { isHomeworkAnswerMatch } from '@/lib/homework/checkAnswer';

const EXAM_GRACE_MS = 120_000;

export async function POST(request: Request) {
  try {
    const supabase = await createServerSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Нужно войти в аккаунт' }, { status: 401 });
    }

    const body = await request.json();
    const taskId = String(body.taskId || '');
    const answerText = String(body.answerText || '');
    const photoPath = body.photoPath ? String(body.photoPath).trim() : null;

    if (!taskId) {
      return NextResponse.json({ error: 'Не указан ID задания' }, { status: 400 });
    }

    if (
      photoPath &&
      (!photoPath.startsWith(`${user.id}/`) || photoPath.includes('..'))
    ) {
      return NextResponse.json(
        { error: 'Недопустимый путь к файлу фотографии' },
        { status: 403 }
      );
    }

    const admin = createAdminSupabase();

    const [{ data: task, error: taskErr }, { data: callerProfile }, { data: existing }] =
      await Promise.all([
        admin
          .from('homework_tasks')
          .select('id, topic_id, type, points')
          .eq('id', taskId)
          .single(),
        admin
          .from('profiles')
          .select('role')
          .eq('id', user.id)
          .maybeSingle(),
        admin
          .from('submissions')
          .select('status, photo_path')
          .eq('task_id', taskId)
          .eq('student_id', user.id)
          .maybeSingle(),
      ]);

    if (taskErr || !task) {
      return NextResponse.json({ error: 'Задание не найдено' }, { status: 404 });
    }

    const { data: topic } = await admin
      .from('topics')
      .select('is_assessment')
      .eq('id', task.topic_id)
      .maybeSingle();

    const isTeacher = callerProfile?.role === 'teacher';
    const isAssessment = Boolean(topic?.is_assessment);

    const cleanupRejectedPhoto = async () => {
      if (
        photoPath &&
        photoPath !== existing?.photo_path &&
        photoPath.startsWith(`${user.id}/`)
      ) {
        await admin.storage.from('student-submissions').remove([photoPath]);
      }
    };

    if (!isTeacher && existing?.status === 'graded') {
      await cleanupRejectedPhoto();
      return NextResponse.json(
        { error: 'Эта работа уже проверена учителем — изменить ответ нельзя.' },
        { status: 403 }
      );
    }

    // Серверная проверка попытки СОР / СОЧ
    if (!isTeacher && isAssessment) {
      const { data: attempt } = await admin
        .from('exam_attempts')
        .select('ends_at, finished_at')
        .eq('student_id', user.id)
        .eq('topic_id', task.topic_id)
        .maybeSingle();

      if (!attempt) {
        await cleanupRejectedPhoto();
        return NextResponse.json(
          { error: 'Сначала нажмите «Начать СОР / СОЧ».' },
          { status: 403 }
        );
      }

      if (attempt.finished_at) {
        await cleanupRejectedPhoto();
        return NextResponse.json(
          { error: 'Работа СОР/СОЧ уже сдана и заблокирована.' },
          { status: 403 }
        );
      }

      const endsAtMs = new Date(String(attempt.ends_at)).getTime();
      if (Number.isFinite(endsAtMs) && Date.now() > endsAtMs + EXAM_GRACE_MS) {
        await cleanupRejectedPhoto();
        return NextResponse.json(
          { error: 'Время на выполнение СОР/СОЧ истекло.' },
          { status: 403 }
        );
      }

      if (task.type !== 'open' && existing?.status === 'checked') {
        return NextResponse.json(
          { error: 'Ответ на задание СОР/СОЧ уже сдан и заблокирован.' },
          { status: 403 }
        );
      }
    }

    // Развёрнутая задача отправляется на ручную проверку учителю
    if (task.type === 'open') {
      if (!answerText.trim() && !photoPath) {
        return NextResponse.json(
          { error: 'Напишите решение или прикрепите фото тетради' },
          { status: 400 }
        );
      }

      const oldPhotoPath = existing?.photo_path
        ? String(existing.photo_path)
        : null;
      const nextPhotoPath = photoPath ?? oldPhotoPath;

      const { data: submission, error: subErr } = await admin
        .from('submissions')
        .upsert(
          {
            task_id: task.id,
            student_id: user.id,
            answer_text: answerText.trim(),
            photo_path: nextPhotoPath,
            is_correct: null,
            score: 0,
            status: 'pending_review',
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'task_id,student_id' }
        )
        .select()
        .single();

      if (subErr) {
        await cleanupRejectedPhoto();
        return NextResponse.json({ error: subErr.message }, { status: 500 });
      }

      // Удаляем предыдущее фото из хранилища после успешной замены
      if (
        photoPath &&
        oldPhotoPath &&
        oldPhotoPath !== photoPath &&
        oldPhotoPath.startsWith(`${user.id}/`)
      ) {
        await admin.storage.from('student-submissions').remove([oldPhotoPath]);
      }

      return NextResponse.json({ submission, hint: '' });
    }

    // Автопроверка для test и input
    const { data: keyRow, error: keyErr } = await admin
      .from('homework_answer_keys')
      .select('correct_answer, solution_hint')
      .eq('task_id', task.id)
      .single();

    if (keyErr || !keyRow) {
      return NextResponse.json(
        { error: 'Для этого задания не задан ключ ответа' },
        { status: 500 }
      );
    }

    const isCorrect = isHomeworkAnswerMatch(
      answerText,
      keyRow.correct_answer,
      task.type === 'input'
    );
    const score = isCorrect ? task.points : 0;

    const { data: submission, error: subErr } = await admin
      .from('submissions')
      .upsert(
        {
          task_id: task.id,
          student_id: user.id,
          answer_text: answerText.trim(),
          is_correct: isCorrect,
          score,
          status: 'checked',
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'task_id,student_id' }
      )
      .select()
      .single();

    if (subErr) {
      return NextResponse.json({ error: subErr.message }, { status: 500 });
    }

    return NextResponse.json({
      submission,
      hint: isCorrect || isAssessment ? '' : keyRow.solution_hint || '',
    });
  } catch (err) {
    console.error('homework/check error:', err);
    return NextResponse.json({ error: 'Внутренняя ошибка сервера' }, { status: 500 });
  }
}
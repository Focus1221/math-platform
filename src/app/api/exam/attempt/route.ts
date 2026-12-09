import { NextResponse } from 'next/server';
import { createServerSupabase } from '@/lib/supabase/server';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { isHomeworkAnswerMatch } from '@/lib/homework/checkAnswer';

const EXAM_GRACE_MS = 120_000; // 2 минуты запаса на автоотправку при плохом интернете
const MAX_DRAFT_KEYS = 100;
const MAX_ANSWER_LEN = 5000;

interface ExamAttemptRow {
  id: string;
  student_id: string;
  topic_id: string;
  started_at: string;
  ends_at: string;
  finished_at: string | null;
  draft_answers: Record<string, string> | null;
}

type AdminClient = ReturnType<typeof createAdminSupabase>;

function getExamDurationMinutes(topicTitle: string): number {
  return /соч/i.test(topicTitle) ? 40 : 20;
}

function sanitizeDraftAnswers(
  raw: unknown,
  allowedTaskIds?: Set<string>
): Record<string, string> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result: Record<string, string> = {};
  let count = 0;

  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (count >= MAX_DRAFT_KEYS) break;
    if (typeof v !== 'string') continue;
    if (allowedTaskIds && !allowedTaskIds.has(k)) continue;
    result[k] = v.slice(0, MAX_ANSWER_LEN);
    count++;
  }

  return result;
}

function hasAnySubmittedAnswer(
  subs: { answer_text?: unknown; photo_path?: unknown }[] | null | undefined
): boolean {
  return (subs || []).some(
    (s) =>
      (typeof s.answer_text === 'string' && s.answer_text.trim().length > 0) ||
      Boolean(s.photo_path)
  );
}

async function fetchExamTasks(admin: AdminClient, topicId: string) {
  const { data } = await admin
    .from('homework_tasks')
    .select('*')
    .eq('topic_id', topicId)
    .order('order_index', { ascending: true });

  const tasks = data || [];
  const maxPoints = tasks.reduce(
    (sum, t) => sum + Math.max(0, Number(t.points || 0)),
    0
  );

  return {
    tasks,
    taskCount: tasks.length,
    maxPoints,
  };
}

async function resolveLegacyFinishedAttempt(
  admin: AdminClient,
  studentId: string,
  topicId: string
): Promise<ExamAttemptRow | null> {
  const { data: tasks } = await admin
    .from('homework_tasks')
    .select('id, type')
    .eq('topic_id', topicId);

  const taskList = tasks || [];
  if (taskList.length === 0) return null;

  const taskIds = taskList.map((t) => String(t.id));
  const { data: subs } = await admin
    .from('submissions')
    .select('task_id, status, updated_at')
    .eq('student_id', studentId)
    .in('task_id', taskIds);

  const subList = subs || [];
  if (subList.length === 0) return null;

  const typeById = new Map(taskList.map((t) => [String(t.id), String(t.type)]));
  const hasAutoChecked = subList.some(
    (s) => typeById.get(String(s.task_id)) !== 'open' && s.status === 'checked'
  );
  const hasGraded = subList.some((s) => s.status === 'graded');
  const allSubmitted = taskIds.every((id) =>
    subList.some((s) => String(s.task_id) === id)
  );

  if (!hasAutoChecked && !hasGraded && !allSubmitted) {
    return null;
  }

  const timestamps = subList
    .map((s) => (s.updated_at ? new Date(String(s.updated_at)).getTime() : 0))
    .filter((t) => t > 0);
  const tsIso = new Date(
    timestamps.length > 0 ? Math.max(...timestamps) : Date.now()
  ).toISOString();

  const { data: created } = await admin
    .from('exam_attempts')
    .upsert(
      {
        student_id: studentId,
        topic_id: topicId,
        started_at: tsIso,
        ends_at: tsIso,
        finished_at: tsIso,
        draft_answers: {},
        updated_at: tsIso,
      },
      { onConflict: 'student_id,topic_id' }
    )
    .select(
      'id, student_id, topic_id, started_at, ends_at, finished_at, draft_answers'
    )
    .single();

  return (created as ExamAttemptRow | null) || null;
}

export async function GET(request: Request) {
  try {
    const supabase = await createServerSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Нужен вход в аккаунт' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const topicId = String(searchParams.get('topicId') || '').trim();
    if (!topicId) {
      return NextResponse.json({ error: 'Не указан ID темы' }, { status: 400 });
    }

    const admin = createAdminSupabase();
    const [
      { data: profile },
      { data: topic },
      { data: existingAttempt },
      { data: taskMetaRows },
    ] = await Promise.all([
      admin.from('profiles').select('role').eq('id', user.id).maybeSingle(),
      admin
        .from('topics')
        .select('id, title, is_assessment')
        .eq('id', topicId)
        .maybeSingle(),
      admin
        .from('exam_attempts')
        .select(
          'id, student_id, topic_id, started_at, ends_at, finished_at, draft_answers'
        )
        .eq('student_id', user.id)
        .eq('topic_id', topicId)
        .maybeSingle(),
      admin
        .from('homework_tasks')
        .select('id, points')
        .eq('topic_id', topicId),
    ]);

    if (!topic || !topic.is_assessment) {
      return NextResponse.json(
        { attempt: null, serverNow: Date.now() },
        { status: 200 }
      );
    }

    if (profile?.role === 'teacher') {
      return NextResponse.json({
        attempt: null,
        isTeacher: true,
        serverNow: Date.now(),
      });
    }

    let attempt = (existingAttempt as ExamAttemptRow | null) || null;
    if (!attempt) {
      attempt = await resolveLegacyFinishedAttempt(admin, user.id, topicId);
    }

    const metaList = taskMetaRows || [];
    const taskCount = metaList.length;
    const maxPoints = metaList.reduce(
      (sum, t) => sum + Math.max(0, Number(t.points || 0)),
      0
    );

    // Полный список заданий отдаём строго после старта попытки
    const tasks = attempt ? (await fetchExamTasks(admin, topicId)).tasks : [];

    return NextResponse.json({
      attempt,
      tasks,
      taskCount,
      maxPoints,
      durationMin: getExamDurationMinutes(String(topic.title || '')),
      serverNow: Date.now(),
    });
  } catch (err) {
    console.error('GET /api/exam/attempt error:', err);
    return NextResponse.json(
      { error: 'Не удалось загрузить статус СОР/СОЧ' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createServerSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Нужен вход в аккаунт' }, { status: 401 });
    }

    const body = await request.json();
    const topicId = String(body.topicId || '').trim();
    const action =
      body.action === 'finish'
        ? 'finish'
        : body.action === 'save'
          ? 'save'
          : 'start';

    if (!topicId) {
      return NextResponse.json({ error: 'Не указан ID темы' }, { status: 400 });
    }

    const admin = createAdminSupabase();
    const [{ data: profile }, { data: topic }] = await Promise.all([
      admin.from('profiles').select('role').eq('id', user.id).maybeSingle(),
      admin
        .from('topics')
        .select('id, title, is_assessment')
        .eq('id', topicId)
        .maybeSingle(),
    ]);

    if (!topic) {
      return NextResponse.json({ error: 'Тема не найдена' }, { status: 404 });
    }

    if (!topic.is_assessment) {
      return NextResponse.json(
        { error: 'Эта тема не является СОР или СОЧ' },
        { status: 400 }
      );
    }

    if (profile?.role === 'teacher') {
      return NextResponse.json(
        { error: 'Режим таймера СОР/СОЧ предназначен для учеников' },
        { status: 400 }
      );
    }

    const { data: existingRow } = await admin
      .from('exam_attempts')
      .select(
        'id, student_id, topic_id, started_at, ends_at, finished_at, draft_answers'
      )
      .eq('student_id', user.id)
      .eq('topic_id', topicId)
      .maybeSingle();

    const durationMin = getExamDurationMinutes(String(topic.title || ''));

    // 1. СТАРТ СОР / СОЧ
    if (action === 'start') {
      if (existingRow) {
        const taskBundle = await fetchExamTasks(admin, topicId);
        return NextResponse.json({
          attempt: existingRow as ExamAttemptRow,
          ...taskBundle,
          durationMin,
          serverNow: Date.now(),
        });
      }

      const legacy = await resolveLegacyFinishedAttempt(admin, user.id, topicId);
      if (legacy) {
        const taskBundle = await fetchExamTasks(admin, topicId);
        return NextResponse.json({
          attempt: legacy,
          ...taskBundle,
          durationMin,
          serverNow: Date.now(),
        });
      }

      const nowMs = Date.now();
      const startedAt = new Date(nowMs).toISOString();
      const endsAt = new Date(nowMs + durationMin * 60_000).toISOString();

      const { data: inserted, error: insErr } = await admin
        .from('exam_attempts')
        .insert({
          student_id: user.id,
          topic_id: topicId,
          started_at: startedAt,
          ends_at: endsAt,
          finished_at: null,
          draft_answers: {},
          updated_at: startedAt,
        })
        .select(
          'id, student_id, topic_id, started_at, ends_at, finished_at, draft_answers'
        )
        .single();

      if (insErr) {
        if (insErr.code === '23505') {
          const [{ data: raced }, taskBundle] = await Promise.all([
            admin
              .from('exam_attempts')
              .select(
                'id, student_id, topic_id, started_at, ends_at, finished_at, draft_answers'
              )
              .eq('student_id', user.id)
              .eq('topic_id', topicId)
              .single(),
            fetchExamTasks(admin, topicId),
          ]);
          return NextResponse.json({
            attempt: raced as ExamAttemptRow,
            ...taskBundle,
            durationMin,
            serverNow: Date.now(),
          });
        }
        return NextResponse.json({ error: insErr.message }, { status: 500 });
      }

      const taskBundle = await fetchExamTasks(admin, topicId);
      return NextResponse.json({
        attempt: inserted as ExamAttemptRow,
        ...taskBundle,
        durationMin,
        serverNow: Date.now(),
      });
    }

    const attempt = (existingRow as ExamAttemptRow | null) || null;
    if (!attempt) {
      return NextResponse.json(
        { error: 'Сначала нужно нажать «Начать СОР / СОЧ».' },
        { status: 403 }
      );
    }

    const { data: taskRows } = await admin
      .from('homework_tasks')
      .select('id, type, points')
      .eq('topic_id', topicId)
      .order('order_index', { ascending: true });

    const tasks = taskRows || [];
    const taskIds = tasks.map((t) => String(t.id));
    const allowedTaskSet = new Set(taskIds);

    // 2. ФОНОВЫЙ АВТОСЕЙВ ЧЕРНОВИКОВ НА СЕРВЕР
    if (action === 'save') {
      if (attempt.finished_at) {
        return NextResponse.json(
          { error: 'Работа уже сдана', alreadyFinished: true },
          { status: 409 }
        );
      }

      const nowMs = Date.now();
      const endsAtMs = new Date(attempt.ends_at).getTime();
      if (Number.isFinite(endsAtMs) && nowMs > endsAtMs + EXAM_GRACE_MS) {
        return NextResponse.json(
          { error: 'Время СОР/СОЧ уже истекло', expired: true },
          { status: 403 }
        );
      }

      const prevDrafts = sanitizeDraftAnswers(
        attempt.draft_answers,
        allowedTaskSet
      );
      const incomingDrafts = sanitizeDraftAnswers(body.answers, allowedTaskSet);
      const mergedDrafts = { ...prevDrafts, ...incomingDrafts };

      const { error: saveErr } = await admin
        .from('exam_attempts')
        .update({
          draft_answers: mergedDrafts,
          updated_at: new Date(nowMs).toISOString(),
        })
        .eq('id', attempt.id)
        .is('finished_at', null);

      if (saveErr) {
        return NextResponse.json({ error: saveErr.message }, { status: 500 });
      }

      return NextResponse.json({ ok: true, savedAt: nowMs });
    }

    // 3. ЗАВЕРШЕНИЕ И ПАКЕТНАЯ ПРОВЕРКА СОР / СОЧ
    if (attempt.finished_at) {
      const { data: existingSubs } = taskIds.length
        ? await admin
            .from('submissions')
            .select('*')
            .eq('student_id', user.id)
            .in('task_id', taskIds)
        : { data: [] };

      return NextResponse.json({
        attempt,
        submissions: existingSubs || [],
        hasAnswered: hasAnySubmittedAnswer(existingSubs),
        serverNow: Date.now(),
        alreadyFinished: true,
      });
    }

    const nowMs = Date.now();
    const endsAtMs = new Date(attempt.ends_at).getTime();
    const expiredBeyondGrace = nowMs > endsAtMs + EXAM_GRACE_MS;

    const savedServerDrafts = sanitizeDraftAnswers(
      attempt.draft_answers,
      allowedTaskSet
    );
    const incomingAnswers = sanitizeDraftAnswers(body.answers, allowedTaskSet);

    // Если время вышло больше чем на 2 мин — оцениваем только автосохранённые до дедлайна черновики
    const effectiveAnswers: Record<string, string> = expiredBeyondGrace
      ? savedServerDrafts
      : { ...savedServerDrafts, ...incomingAnswers };

    const hasSavedDraftAnswers = Object.values(effectiveAnswers).some(
      (v) => v.trim().length > 0
    );

    const { data: existingSubs } = taskIds.length
      ? await admin
          .from('submissions')
          .select('task_id, status, photo_path, answer_text')
          .eq('student_id', user.id)
          .in('task_id', taskIds)
      : { data: [] };

    const hasExistingSubs = (existingSubs || []).length > 0;
    const shouldGrade =
      taskIds.length > 0 &&
      (!expiredBeyondGrace || hasSavedDraftAnswers || hasExistingSubs);

    if (shouldGrade) {
      const { data: keyRows } = await admin
        .from('homework_answer_keys')
        .select('task_id, correct_answer')
        .in('task_id', taskIds);

      const subByTask = new Map(
        (existingSubs || []).map((s) => [String(s.task_id), s])
      );
      const keyByTask = new Map(
        (keyRows || []).map((k) => [String(k.task_id), String(k.correct_answer)])
      );

      const nowIso = new Date(nowMs).toISOString();
      const upsertRows: {
        task_id: string;
        student_id: string;
        answer_text: string;
        photo_path?: string | null;
        is_correct: boolean | null;
        score: number;
        status: 'checked' | 'pending_review';
        updated_at: string;
      }[] = [];

      for (const task of tasks) {
        const tid = String(task.id);
        const existing = subByTask.get(tid);

        if (existing?.status === 'graded') continue;

        if (task.type === 'open') {
          const existingPhoto = existing?.photo_path
            ? String(existing.photo_path)
            : null;
          const answerText = String(
            effectiveAnswers[tid] ?? existing?.answer_text ?? ''
          ).trim();

          if (!answerText && !existingPhoto) continue;

          upsertRows.push({
            task_id: tid,
            student_id: user.id,
            answer_text: answerText,
            photo_path: existingPhoto,
            is_correct: null,
            score: 0,
            status: 'pending_review',
            updated_at: nowIso,
          });
          continue;
        }

        if (existing?.status === 'checked') continue;

        const answerText = String(effectiveAnswers[tid] ?? '').trim();
        const correctKey = keyByTask.get(tid);
        const isCorrect =
          correctKey !== undefined
            ? isHomeworkAnswerMatch(answerText, correctKey, task.type === 'input')
            : false;
        const points = Math.max(0, Number(task.points || 0));

        upsertRows.push({
          task_id: tid,
          student_id: user.id,
          answer_text: answerText,
          is_correct: isCorrect,
          score: isCorrect ? points : 0,
          status: 'checked',
          updated_at: nowIso,
        });
      }

      if (upsertRows.length > 0) {
        const { error: upsertErr } = await admin
          .from('submissions')
          .upsert(upsertRows, { onConflict: 'task_id,student_id' });

        if (upsertErr) {
          return NextResponse.json({ error: upsertErr.message }, { status: 500 });
        }
      }
    }

    const finishedIso = expiredBeyondGrace
      ? attempt.ends_at
      : new Date(nowMs).toISOString();

    const { data: closedAttempt, error: closeErr } = await admin
      .from('exam_attempts')
      .update({
        finished_at: finishedIso,
        draft_answers: effectiveAnswers,
        updated_at: new Date(nowMs).toISOString(),
      })
      .eq('id', attempt.id)
      .is('finished_at', null)
      .select(
        'id, student_id, topic_id, started_at, ends_at, finished_at, draft_answers'
      )
      .maybeSingle();

    if (closeErr) {
      return NextResponse.json({ error: closeErr.message }, { status: 500 });
    }

    const { data: finalSubs } = taskIds.length
      ? await admin
          .from('submissions')
          .select('*')
          .eq('student_id', user.id)
          .in('task_id', taskIds)
      : { data: [] };

    return NextResponse.json({
      attempt: (closedAttempt as ExamAttemptRow | null) || {
        ...attempt,
        finished_at: finishedIso,
        draft_answers: effectiveAnswers,
      },
      submissions: finalSubs || [],
      hasAnswered: hasAnySubmittedAnswer(finalSubs),
      serverNow: Date.now(),
      expiredBeyondGrace,
      gradedFromSavedDrafts: expiredBeyondGrace && shouldGrade,
    });
  } catch (err) {
    console.error('POST /api/exam/attempt error:', err);
    return NextResponse.json(
      { error: 'Ошибка обработки попытки СОР/СОЧ' },
      { status: 500 }
    );
  }
}
import { NextResponse } from 'next/server';
import {
  assertTeacherOwnsClassroom,
  requireTeacher,
} from '@/lib/auth/teacherAccess';
import {
  sanitizeKspRubric,
  sanitizeStudentScores,
} from '@/lib/ksp/rubric';

export async function GET(request: Request) {
  try {
    const ctx = await requireTeacher();
    if (!ctx) {
      return NextResponse.json({ error: 'Доступ только для учителя' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const classroomId = String(searchParams.get('classroomId') || '').trim();
    const topicId = String(searchParams.get('topicId') || '').trim();

    if (!classroomId || !topicId) {
      return NextResponse.json(
        { error: 'Укажите classroomId и topicId' },
        { status: 400 }
      );
    }

    const classroom = await assertTeacherOwnsClassroom(ctx.admin, ctx.userId, classroomId);
    if (!classroom) {
      return NextResponse.json(
        { error: 'Класс не найден или принадлежит другому учителю' },
        { status: 403 }
      );
    }

    const [{ data: topic }, { data: students }, { data: scoreRows }] = await Promise.all([
      ctx.admin
        .from('topics')
        .select('id, title, order_index, quarter, ksp_rubric')
        .eq('id', topicId)
        .maybeSingle(),
      ctx.admin
        .from('profiles')
        .select('id, full_name')
        .eq('classroom_id', classroomId)
        .eq('role', 'student')
        .order('full_name', { ascending: true }),
      ctx.admin
        .from('lesson_fo_scores')
        .select('id, student_id, scores, total_score, is_absent, group_no, comment, updated_at')
        .eq('classroom_id', classroomId)
        .eq('topic_id', topicId),
    ]);

    if (!topic) {
      return NextResponse.json({ error: 'Тема не найдена' }, { status: 404 });
    }

    return NextResponse.json({
      rubric: sanitizeKspRubric(topic.ksp_rubric),
      students: (students || []).map((s) => ({
        id: String(s.id),
        full_name: String(s.full_name || 'Ученик'),
      })),
      scores: scoreRows || [],
    });
  } catch (err) {
    console.error('GET /api/teacher/fo error:', err);
    return NextResponse.json({ error: 'Не удалось загрузить ведомость ФО' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requireTeacher();
    if (!ctx) {
      return NextResponse.json({ error: 'Доступ только для учителя' }, { status: 403 });
    }

    const body = await request.json();
    const classroomId = String(body.classroomId || '').trim();
    const topicId = String(body.topicId || '').trim();
    const rawEntries = Array.isArray(body.entries) ? body.entries : [];

    if (!classroomId || !topicId || rawEntries.length === 0) {
      return NextResponse.json(
        { error: 'Некорректные данные для сохранения ФО' },
        { status: 400 }
      );
    }

    const classroom = await assertTeacherOwnsClassroom(ctx.admin, ctx.userId, classroomId);
    if (!classroom) {
      return NextResponse.json(
        { error: 'Класс не найден или принадлежит другому учителю' },
        { status: 403 }
      );
    }

    const [{ data: topic }, { data: classStudents }] = await Promise.all([
      ctx.admin
        .from('topics')
        .select('id, ksp_rubric')
        .eq('id', topicId)
        .maybeSingle(),
      ctx.admin
        .from('profiles')
        .select('id')
        .eq('classroom_id', classroomId)
        .eq('role', 'student'),
    ]);

    if (!topic) {
      return NextResponse.json({ error: 'Тема не найдена' }, { status: 404 });
    }

    const allowedStudentIds = new Set((classStudents || []).map((s) => String(s.id)));
    const rubric = sanitizeKspRubric(topic.ksp_rubric);
    const nowIso = new Date().toISOString();

    const rowsToUpsert: {
      classroom_id: string;
      topic_id: string;
      student_id: string;
      scores: Record<string, number>;
      total_score: number;
      is_absent: boolean;
      group_no: number | null;
      comment: string;
      updated_at: string;
    }[] = [];

    for (const item of rawEntries.slice(0, 60)) {
      if (!item || typeof item !== 'object') continue;
      const e = item as Record<string, unknown>;
      const studentId = String(e.studentId || '').trim();
      if (!studentId || !allowedStudentIds.has(studentId)) continue;

      const isAbsent = Boolean(e.isAbsent);
      const rawGroup = e.groupNo === null || e.groupNo === undefined ? null : Number(e.groupNo);
      const groupNo =
        rawGroup !== null && Number.isInteger(rawGroup) && rawGroup >= 1 && rawGroup <= 6
          ? rawGroup
          : null;
      const comment = String(e.comment || '').trim().slice(0, 300);

      const { scores, total } = sanitizeStudentScores(rubric, e.scores, isAbsent);

      rowsToUpsert.push({
        classroom_id: classroomId,
        topic_id: topicId,
        student_id: studentId,
        scores,
        total_score: total,
        is_absent: isAbsent,
        group_no: groupNo,
        comment,
        updated_at: nowIso,
      });
    }

    if (rowsToUpsert.length === 0) {
      return NextResponse.json({ ok: true, saved: 0 });
    }

    const { error } = await ctx.admin
      .from('lesson_fo_scores')
      .upsert(rowsToUpsert, { onConflict: 'classroom_id,topic_id,student_id' });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true, saved: rowsToUpsert.length, savedAt: Date.now() });
  } catch (err) {
    console.error('POST /api/teacher/fo error:', err);
    return NextResponse.json({ error: 'Ошибка сохранения баллов ФО' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const ctx = await requireTeacher();
    if (!ctx) {
      return NextResponse.json({ error: 'Доступ только для учителя' }, { status: 403 });
    }

    const body = await request.json();
    const topicId = String(body.topicId || '').trim();
    const rubric = sanitizeKspRubric(body.rubric);

    if (!topicId || !rubric) {
      return NextResponse.json(
        { error: 'Укажите тему и хотя бы один этап с дескрипторами' },
        { status: 400 }
      );
    }

    const { data, error } = await ctx.admin
      .from('topics')
      .update({ ksp_rubric: rubric })
      .eq('id', topicId)
      .select('id, ksp_rubric')
      .maybeSingle();

    if (error || !data) {
      return NextResponse.json(
        { error: error?.message || 'Тема не найдена' },
        { status: error ? 500 : 404 }
      );
    }

    return NextResponse.json({ ok: true, rubric });
  } catch (err) {
    console.error('PUT /api/teacher/fo error:', err);
    return NextResponse.json({ error: 'Ошибка сохранения критериев КСП' }, { status: 500 });
  }
}
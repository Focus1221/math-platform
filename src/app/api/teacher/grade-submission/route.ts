import { NextResponse } from 'next/server';
import {
  canTeacherManageStudent,
  requireTeacher,
} from '@/lib/auth/teacherAccess';

export async function POST(request: Request) {
  try {
    const ctx = await requireTeacher();
    if (!ctx) {
      return NextResponse.json({ error: 'Доступ только для учителя' }, { status: 403 });
    }

    const body = await request.json();
    const submissionId = String(body.submissionId || '').trim();
    const teacherComment = String(body.teacherComment || '').trim();

    if (!submissionId) {
      return NextResponse.json({ error: 'Не указана работа' }, { status: 400 });
    }

    const { data: subRow, error: subErr } = await ctx.admin
      .from('submissions')
      .select('id, task_id, student_id')
      .eq('id', submissionId)
      .single();

    if (subErr || !subRow) {
      return NextResponse.json({ error: 'Работа не найдена' }, { status: 404 });
    }

    const student = await canTeacherManageStudent(
      ctx.admin,
      ctx.userId,
      String(subRow.student_id)
    );
    if (!student) {
      return NextResponse.json(
        { error: 'Нет доступа к работе этого ученика' },
        { status: 403 }
      );
    }

    const { data: taskRow } = await ctx.admin
      .from('homework_tasks')
      .select('points')
      .eq('id', subRow.task_id)
      .maybeSingle();

    const maxPoints = Math.max(1, Number(taskRow?.points || 1));
    const rawScore = Number(body.score);
    const score = Number.isFinite(rawScore)
      ? Math.max(0, Math.min(maxPoints, Math.round(rawScore)))
      : 0;

    const { error } = await ctx.admin
      .from('submissions')
      .update({
        score,
        teacher_comment: teacherComment,
        status: 'graded',
        is_correct: score > 0,
        updated_at: new Date().toISOString(),
      })
      .eq('id', submissionId);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true, score });
  } catch (err) {
    console.error('grade-submission error:', err);
    return NextResponse.json({ error: 'Ошибка сохранения оценки' }, { status: 500 });
  }
}
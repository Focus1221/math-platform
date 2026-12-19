import { NextResponse } from 'next/server';
import {
  assertTeacherOwnsClassroom,
  requireTeacher,
} from '@/lib/auth/teacherAccess';

export async function GET(request: Request) {
  try {
    const ctx = await requireTeacher();
    if (!ctx) {
      return NextResponse.json({ error: 'Доступ только для учителя' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const classroomId = String(searchParams.get('classroomId') || '').trim();
    if (!classroomId) {
      return NextResponse.json({ error: 'Укажите classroomId' }, { status: 400 });
    }

    const classroom = await assertTeacherOwnsClassroom(ctx.admin, ctx.userId, classroomId);
    if (!classroom) {
      return NextResponse.json({ error: 'Класс не найден' }, { status: 403 });
    }

    const { data: students } = await ctx.admin
      .from('profiles')
      .select('id, full_name, xp')
      .eq('classroom_id', classroomId)
      .eq('role', 'student')
      .order('full_name');

    const studentList = students || [];
    const studentIds = studentList.map((s) => String(s.id));

    // Средний балл ФО для умной балансировки групп
    const foAvgMap = new Map<string, number>();
    if (studentIds.length > 0) {
      try {
        const { data: foRows } = await ctx.admin
          .from('lesson_fo_scores')
          .select('student_id, total_score, is_absent')
          .eq('classroom_id', classroomId)
          .in('student_id', studentIds);

        const sums = new Map<string, { total: number; count: number }>();
        for (const r of foRows || []) {
          if (r.is_absent) continue;
          const sid = String(r.student_id);
          const cur = sums.get(sid) || { total: 0, count: 0 };
          cur.total += Number(r.total_score || 0);
          cur.count += 1;
          sums.set(sid, cur);
        }
        for (const [sid, val] of sums.entries()) {
          if (val.count > 0) {
            foAvgMap.set(sid, Math.round((val.total / val.count) * 10) / 10);
          }
        }
      } catch {
        // Если таблица ФО пустая или недоступна — балансируем по XP
      }
    }

    return NextResponse.json({
      students: studentList.map((s) => {
        const sid = String(s.id);
        return {
          id: sid,
          full_name: String(s.full_name || 'Ученик'),
          xp: Number(s.xp || 0),
          avgFo: foAvgMap.get(sid) ?? null,
        };
      }),
    });
  } catch (err) {
    console.error('GET /api/teacher/classroom-students error:', err);
    return NextResponse.json({ error: 'Ошибка загрузки учеников' }, { status: 500 });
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
    const groups: { studentId: string; groupNo: number }[] = Array.isArray(body.groups)
      ? body.groups
      : [];

    if (!classroomId || !topicId || groups.length === 0) {
      return NextResponse.json({ error: 'Некорректные данные групп' }, { status: 400 });
    }

    const classroom = await assertTeacherOwnsClassroom(ctx.admin, ctx.userId, classroomId);
    if (!classroom) {
      return NextResponse.json({ error: 'Класс не найден' }, { status: 403 });
    }

    const [{ data: classStudents }, { data: existingRows }] = await Promise.all([
      ctx.admin
        .from('profiles')
        .select('id')
        .eq('classroom_id', classroomId)
        .eq('role', 'student'),
      ctx.admin
        .from('lesson_fo_scores')
        .select('student_id, scores, total_score, is_absent, comment')
        .eq('classroom_id', classroomId)
        .eq('topic_id', topicId),
    ]);

    const allowed = new Set((classStudents || []).map((s) => String(s.id)));
    const existingMap = new Map(
      (existingRows || []).map((r) => [String(r.student_id), r])
    );
    const nowIso = new Date().toISOString();

    const rows = groups
      .filter(
        (g) =>
          allowed.has(String(g.studentId)) &&
          Number.isInteger(g.groupNo) &&
          g.groupNo >= 1 &&
          g.groupNo <= 6
      )
      .map((g) => {
        const sid = String(g.studentId);
        const prev = existingMap.get(sid);
        return {
          classroom_id: classroomId,
          topic_id: topicId,
          student_id: sid,
          scores: prev?.scores && typeof prev.scores === 'object' ? prev.scores : {},
          total_score: Number(prev?.total_score || 0),
          is_absent: Boolean(prev?.is_absent),
          group_no: g.groupNo,
          comment: prev?.comment ? String(prev.comment) : '',
          updated_at: nowIso,
        };
      });

    if (rows.length === 0) {
      return NextResponse.json({ error: 'Нет учеников для сохранения' }, { status: 400 });
    }

    const { error } = await ctx.admin
      .from('lesson_fo_scores')
      .upsert(rows, { onConflict: 'classroom_id,topic_id,student_id' });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true, saved: rows.length });
  } catch (err) {
    console.error('POST /api/teacher/classroom-students error:', err);
    return NextResponse.json({ error: 'Ошибка сохранения групп в ФО' }, { status: 500 });
  }
}

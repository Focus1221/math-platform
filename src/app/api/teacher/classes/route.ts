import { randomInt } from 'node:crypto';
import { NextResponse } from 'next/server';
import {
  assertTeacherOwnsClassroom,
  canTeacherManageStudent,
  requireTeacher,
} from '@/lib/auth/teacherAccess';

function generateJoinCode(grade: number) {
  const num = randomInt(1000, 10000);
  return `${grade}KL-${num}`;
}

export async function POST(request: Request) {
  const ctx = await requireTeacher();
  if (!ctx) {
    return NextResponse.json({ error: 'Доступ только для учителя' }, { status: 403 });
  }

  const body = await request.json();
  const name = String(body.name || '').trim();
  const gradeNumber = Number(body.gradeNumber || 5);
  const rawCode = String(body.joinCode || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '');

  if (!name) {
    return NextResponse.json(
      { error: 'Укажите название класса (напр. 5 «А»)' },
      { status: 400 }
    );
  }

  const joinCode = rawCode || generateJoinCode(gradeNumber);

  const { data, error } = await ctx.admin
    .from('classrooms')
    .insert({
      name,
      grade_number: gradeNumber,
      join_code: joinCode,
      teacher_id: ctx.userId,
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json(
      { error: error.code === '23505' ? 'Такой код класса уже занят' : error.message },
      { status: 400 }
    );
  }

  return NextResponse.json({ classroom: data });
}

export async function PATCH(request: Request) {
  const ctx = await requireTeacher();
  if (!ctx) {
    return NextResponse.json({ error: 'Доступ только для учителя' }, { status: 403 });
  }

  const body = await request.json();
  const studentId = String(body.studentId || '').trim();
  const classroomId = body.classroomId ? String(body.classroomId).trim() : null;

  if (!studentId) {
    return NextResponse.json({ error: 'Не указан ученик' }, { status: 400 });
  }

  // Управлять можно строго учениками, которые уже состоят в классах этого учителя
  const student = await canTeacherManageStudent(
    ctx.admin,
    ctx.userId,
    studentId
  );
  if (!student) {
    return NextResponse.json(
      { error: 'Нет доступа к этому ученику' },
      { status: 403 }
    );
  }

  let nextClassName = '';
  let nextGradeNumber: number | null = null;

  if (classroomId) {
    const cls = await assertTeacherOwnsClassroom(ctx.admin, ctx.userId, classroomId);
    if (!cls) {
      return NextResponse.json(
        { error: 'Класс не найден или принадлежит другому учителю' },
        { status: 403 }
      );
    }

    nextClassName = cls.name;
    nextGradeNumber = cls.grade_number;
  }

  const { data: prevProfile } = await ctx.admin
    .from('profiles')
    .select('classroom_id, class_name, grade_number')
    .eq('id', studentId)
    .maybeSingle();

  const { error } = await ctx.admin
    .from('profiles')
    .update({
      classroom_id: classroomId,
      class_name: nextClassName,
      grade_number: nextGradeNumber,
    })
    .eq('id', studentId)
    .eq('role', 'student');

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const { error: cardErr } = await ctx.admin
    .from('student_access_cards')
    .update({
      classroom_id: classroomId,
      updated_at: new Date().toISOString(),
    })
    .eq('student_id', studentId);

  if (cardErr) {
    if (prevProfile) {
      await ctx.admin
        .from('profiles')
        .update({
          classroom_id: prevProfile.classroom_id,
          class_name: prevProfile.class_name,
          grade_number: prevProfile.grade_number,
        })
        .eq('id', studentId)
        .eq('role', 'student');
    }
    return NextResponse.json({ error: cardErr.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const ctx = await requireTeacher();
  if (!ctx) {
    return NextResponse.json({ error: 'Доступ только для учителя' }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');
  if (!id) {
    return NextResponse.json({ error: 'Не указан ID класса' }, { status: 400 });
  }

  const owned = await assertTeacherOwnsClassroom(ctx.admin, ctx.userId, id);
  if (!owned) {
    return NextResponse.json(
      { error: 'Класс не найден или принадлежит другому учителю' },
      { status: 403 }
    );
  }

  const [{ data: affectedStudents }, { data: affectedCards }] = await Promise.all([
    ctx.admin
      .from('profiles')
      .select('id')
      .eq('classroom_id', id)
      .eq('role', 'student'),
    ctx.admin
      .from('student_access_cards')
      .select('student_id')
      .eq('classroom_id', id),
  ]);

  const studentIds = (affectedStudents || []).map((row) => String(row.id));
  const cardStudentIds = (affectedCards || []).map((row) => String(row.student_id));
  const nowIso = new Date().toISOString();

  // Сбрасываем не только classroom_id, но и текстовое class_name,
  // чтобы у откреплённых учеников не оставалось устаревшее название класса
  const { error: detachErr } = await ctx.admin
    .from('profiles')
    .update({
      classroom_id: null,
      class_name: '',
    })
    .eq('classroom_id', id)
    .eq('role', 'student');

  if (detachErr) {
    return NextResponse.json({ error: detachErr.message }, { status: 500 });
  }

  // Явно открепляем PIN-карточки до удаления класса, чтобы они не удалились каскадно
  // и ученик смог заново войти в новый класс по коду на /today
  const { error: cardDetachErr } = await ctx.admin
    .from('student_access_cards')
    .update({
      classroom_id: null,
      updated_at: nowIso,
    })
    .eq('classroom_id', id);

  if (cardDetachErr) {
    if (studentIds.length > 0) {
      await ctx.admin
        .from('profiles')
        .update({ classroom_id: id, class_name: owned.name })
        .in('id', studentIds)
        .eq('role', 'student');
    }
    return NextResponse.json({ error: cardDetachErr.message }, { status: 500 });
  }

  const { error } = await ctx.admin
    .from('classrooms')
    .delete()
    .eq('id', id)
    .eq('teacher_id', ctx.userId);

  if (error) {
    if (studentIds.length > 0) {
      await ctx.admin
        .from('profiles')
        .update({ classroom_id: id, class_name: owned.name })
        .in('id', studentIds)
        .eq('role', 'student');
    }
    if (cardStudentIds.length > 0) {
      await ctx.admin
        .from('student_access_cards')
        .update({ classroom_id: id, updated_at: new Date().toISOString() })
        .in('student_id', cardStudentIds);
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
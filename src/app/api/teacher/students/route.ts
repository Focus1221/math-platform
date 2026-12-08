import { NextResponse } from 'next/server';
import {
  canTeacherManageStudent,
  requireTeacher,
  type AdminClient,
} from '@/lib/auth/teacherAccess';

async function cleanupStudentSubmissionFiles(
  admin: AdminClient,
  studentId: string
): Promise<void> {
  const paths = new Set<string>();

  const [{ data: subRows }, { data: bucketFiles }] = await Promise.all([
    admin
      .from('submissions')
      .select('photo_path')
      .eq('student_id', studentId)
      .not('photo_path', 'is', null),
    admin.storage
      .from('student-submissions')
      .list(studentId, { limit: 1000 }),
  ]);

  for (const row of subRows || []) {
    if (row.photo_path) paths.add(String(row.photo_path));
  }

  for (const file of bucketFiles || []) {
    if (file.name) paths.add(`${studentId}/${file.name}`);
  }

  const allPaths = Array.from(paths);
  for (let i = 0; i < allPaths.length; i += 100) {
    const chunk = allPaths.slice(i, i + 100);
    await admin.storage.from('student-submissions').remove(chunk);
  }
}

export async function PATCH(request: Request) {
  try {
    const ctx = await requireTeacher();
    if (!ctx) {
      return NextResponse.json({ error: 'Доступ только для учителя' }, { status: 403 });
    }

    const body = await request.json();
    const studentId = String(body.studentId || '').trim();
    const fullName = String(body.fullName || '').trim();

    if (!studentId || fullName.length < 2) {
      return NextResponse.json(
        { error: 'Укажите корректное имя ученика (минимум 2 символа).' },
        { status: 400 }
      );
    }

    const student = await canTeacherManageStudent(ctx.admin, ctx.userId, studentId);
    if (!student) {
      return NextResponse.json(
        { error: 'Нет доступа к этому ученику.' },
        { status: 403 }
      );
    }

    const [{ error: profErr }, { error: authErr }] = await Promise.all([
      ctx.admin
        .from('profiles')
        .update({ full_name: fullName })
        .eq('id', studentId),
      ctx.admin.auth.admin.updateUserById(studentId, {
        user_metadata: { full_name: fullName },
      }),
    ]);

    if (profErr || authErr) {
      return NextResponse.json(
        { error: profErr?.message || authErr?.message || 'Ошибка переименования' },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true, fullName });
  } catch (err) {
    console.error('teacher/students PATCH error:', err);
    return NextResponse.json({ error: 'Ошибка переименования' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const ctx = await requireTeacher();
    if (!ctx) {
      return NextResponse.json({ error: 'Доступ только для учителя' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ error: 'Не указан ID ученика' }, { status: 400 });
    }

    const student = await canTeacherManageStudent(ctx.admin, ctx.userId, id);
    if (!student) {
      return NextResponse.json(
        { error: 'Нет доступа к этому ученику.' },
        { status: 403 }
      );
    }

    await cleanupStudentSubmissionFiles(ctx.admin, id);

    // Удаление из auth.users каскадно очищает профиль, карточку PIN, прогресс и сдачи ДЗ
    const { error } = await ctx.admin.auth.admin.deleteUser(id);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('teacher/students DELETE error:', err);
    return NextResponse.json({ error: 'Ошибка удаления ученика' }, { status: 500 });
  }
}
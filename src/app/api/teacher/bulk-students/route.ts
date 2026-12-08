import { NextResponse } from 'next/server';
import {
  assertTeacherOwnsClassroom,
  requireTeacher,
  type AdminClient,
} from '@/lib/auth/teacherAccess';
import {
  STUDENT_EMAIL_DOMAIN,
  buildBaseLogin,
  generatePinCode,
  studentLoginToEmail,
  studentPinToPassword,
} from '@/lib/auth/studentLogin';

async function collectUsedLogins(admin: AdminClient): Promise<Set<string>> {
  const used = new Set<string>();
  const pageSize = 1000;

  let from = 0;
  while (true) {
    const { data } = await admin
      .from('student_access_cards')
      .select('login_username')
      .range(from, from + pageSize - 1);

    const batch = data || [];
    for (const c of batch) {
      if (c.login_username) used.add(String(c.login_username).toLowerCase());
    }
    if (batch.length < pageSize) break;
    from += pageSize;
  }

  const suffix = `@${STUDENT_EMAIL_DOMAIN}`;
  let page = 1;
  while (true) {
    const { data } = await admin.auth.admin.listUsers({
      page,
      perPage: pageSize,
    });
    const users = data?.users || [];
    for (const u of users) {
      const email = (u.email || '').toLowerCase();
      if (email.endsWith(suffix)) {
        used.add(email.slice(0, -suffix.length));
      }
    }
    if (users.length < pageSize) break;
    page++;
  }

  return used;
}

export async function POST(request: Request) {
  try {
    const ctx = await requireTeacher();
    if (!ctx) {
      return NextResponse.json({ error: 'Доступ только для учителя' }, { status: 403 });
    }

    const body = await request.json();
    const classroomId = String(body.classroomId || '').trim();
    const rawNames = String(body.namesText || '');

    if (!classroomId) {
      return NextResponse.json(
        { error: 'Выберите класс для добавления учеников.' },
        { status: 400 }
      );
    }

    const classroom = await assertTeacherOwnsClassroom(
      ctx.admin,
      ctx.userId,
      classroomId
    );

    if (!classroom) {
      return NextResponse.json(
        { error: 'Класс не найден или принадлежит другому учителю.' },
        { status: 403 }
      );
    }

    const names = rawNames
      .split(/\r?\n/)
      .map((line) => line.replace(/^\s*\d+[\.\)\-\s]+/, '').trim())
      .filter((line) => line.length >= 2)
      .slice(0, 45);

    if (names.length === 0) {
      return NextResponse.json(
        { error: 'Вставьте хотя бы одно имя ученика (каждый ученик с новой строки).' },
        { status: 400 }
      );
    }

    const usedLogins = await collectUsedLogins(ctx.admin);

    const created: {
      id: string;
      full_name: string;
      email: string;
      classroom_id: string;
      login_username: string;
      pin_code: string;
    }[] = [];
    const failed: { name: string; reason: string }[] = [];

    for (const fullName of names) {
      const base = buildBaseLogin(fullName, classroom.name);
      let login = base;
      let suffix = 2;
      while (usedLogins.has(login)) {
        login = `${base}${suffix}`;
        suffix++;
      }
      usedLogins.add(login);

      const pin = generatePinCode();
      const email = studentLoginToEmail(login);
      const password = studentPinToPassword(pin);

      const { data: authData, error: authErr } =
        await ctx.admin.auth.admin.createUser({
          email,
          password,
          email_confirm: true,
          user_metadata: { full_name: fullName },
        });

      if (authErr || !authData.user) {
        failed.push({
          name: fullName,
          reason: authErr?.message || 'Ошибка создания',
        });
        continue;
      }

      const studentId = authData.user.id;

      const { error: profErr } = await ctx.admin.from('profiles').upsert({
        id: studentId,
        full_name: fullName,
        role: 'student',
        grade_number: classroom.grade_number,
        class_name: classroom.name,
        classroom_id: classroom.id,
      });

      if (profErr) {
        await ctx.admin.auth.admin.deleteUser(studentId);
        failed.push({ name: fullName, reason: profErr.message });
        continue;
      }

      const { error: cardErr } = await ctx.admin
        .from('student_access_cards')
        .upsert({
          student_id: studentId,
          classroom_id: classroom.id,
          login_username: login,
          pin_code: pin,
          updated_at: new Date().toISOString(),
        });

      if (cardErr) {
        await ctx.admin.auth.admin.deleteUser(studentId);
        failed.push({ name: fullName, reason: cardErr.message });
        continue;
      }

      created.push({
        id: studentId,
        full_name: fullName,
        email,
        classroom_id: classroom.id,
        login_username: login,
        pin_code: pin,
      });
    }

    return NextResponse.json({ created, failed });
  } catch (err) {
    console.error('bulk-students error:', err);
    return NextResponse.json(
      { error: 'Внутренняя ошибка при создании учеников.' },
      { status: 500 }
    );
  }
}
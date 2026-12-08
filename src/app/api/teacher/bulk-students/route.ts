import { NextResponse } from 'next/server';
import {
  assertTeacherOwnsClassroom,
  requireTeacher,
  type AdminClient,
} from '@/lib/auth/teacherAccess';
import {
  buildBaseLogin,
  generatePinCode,
  studentLoginToEmail,
  studentPinToPassword,
} from '@/lib/auth/studentLogin';

export const maxDuration = 60;

const BATCH_SIZE = 6;

interface PlannedStudent {
  fullName: string;
  baseLogin: string;
  login: string;
  pin: string;
}

interface CreatedAuthStudent {
  id: string;
  full_name: string;
  email: string;
  classroom_id: string;
  login_username: string;
  pin_code: string;
}

async function collectUsedLoginsByPrefixes(
  admin: AdminClient,
  baseLogins: string[]
): Promise<Set<string>> {
  const used = new Set<string>();
  const uniquePrefixes = Array.from(
    new Set(baseLogins.map((b) => b.replace(/[^a-z0-9]/g, '')).filter(Boolean))
  );

  for (let i = 0; i < uniquePrefixes.length; i += 20) {
    const chunk = uniquePrefixes.slice(i, i + 20);
    const orFilter = chunk.map((p) => `login_username.ilike.${p}%`).join(',');
    const { data } = await admin
      .from('student_access_cards')
      .select('login_username')
      .or(orFilter)
      .limit(1000);

    for (const row of data || []) {
      if (row.login_username) {
        used.add(String(row.login_username).toLowerCase());
      }
    }
  }

  return used;
}

function isDuplicateEmailError(message?: string): boolean {
  if (!message) return false;
  const lower = message.toLowerCase();
  return (
    lower.includes('already been registered') ||
    lower.includes('already exists') ||
    lower.includes('duplicate')
  );
}

async function createAuthAccountWithRetry(
  admin: AdminClient,
  plan: PlannedStudent,
  classroomId: string,
  usedLogins: Set<string>
): Promise<
  | { ok: true; student: CreatedAuthStudent }
  | { ok: false; name: string; reason: string }
> {
  let currentLogin = plan.login;

  for (let attempt = 0; attempt < 4; attempt++) {
    const email = studentLoginToEmail(currentLogin);
    const password = studentPinToPassword(plan.pin);

    const { data: authData, error: authErr } =
      await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: plan.fullName },
      });

    if (!authErr && authData.user) {
      return {
        ok: true,
        student: {
          id: authData.user.id,
          full_name: plan.fullName,
          email,
          classroom_id: classroomId,
          login_username: currentLogin,
          pin_code: plan.pin,
        },
      };
    }

    if (isDuplicateEmailError(authErr?.message) && attempt < 3) {
      usedLogins.add(currentLogin);
      let suffix = 2;
      while (usedLogins.has(`${plan.baseLogin}${suffix}`)) {
        suffix++;
      }
      currentLogin = `${plan.baseLogin}${suffix}`;
      usedLogins.add(currentLogin);
      continue;
    }

    return {
      ok: false,
      name: plan.fullName,
      reason: authErr?.message || 'Ошибка создания аккаунта',
    };
  }

  return {
    ok: false,
    name: plan.fullName,
    reason: 'Не удалось подобрать свободный логин',
  };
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

    const baseLogins = names.map((n) => buildBaseLogin(n, classroom.name));
    const usedLogins = await collectUsedLoginsByPrefixes(ctx.admin, baseLogins);

    const planned: PlannedStudent[] = names.map((fullName, idx) => {
      const base = baseLogins[idx];
      let login = base;
      let suffix = 2;
      while (usedLogins.has(login)) {
        login = `${base}${suffix}`;
        suffix++;
      }
      usedLogins.add(login);

      return {
        fullName,
        baseLogin: base,
        login,
        pin: generatePinCode(),
      };
    });

    const createdAuth: CreatedAuthStudent[] = [];
    const failed: { name: string; reason: string }[] = [];

    for (let i = 0; i < planned.length; i += BATCH_SIZE) {
      const batch = planned.slice(i, i + BATCH_SIZE);
      const settled = await Promise.allSettled(
        batch.map((item) =>
          createAuthAccountWithRetry(ctx.admin, item, classroom.id, usedLogins)
        )
      );

      settled.forEach((res, idx) => {
        if (res.status === 'fulfilled') {
          if (res.value.ok) {
            createdAuth.push(res.value.student);
          } else {
            failed.push({ name: res.value.name, reason: res.value.reason });
          }
        } else {
          failed.push({
            name: batch[idx].fullName,
            reason: 'Сетевая ошибка при создании аккаунта',
          });
        }
      });
    }

    if (createdAuth.length === 0) {
      return NextResponse.json({ created: [], failed });
    }

    const nowIso = new Date().toISOString();
    const profileRows = createdAuth.map((st) => ({
      id: st.id,
      full_name: st.full_name,
      role: 'student',
      grade_number: classroom.grade_number,
      class_name: classroom.name,
      classroom_id: classroom.id,
    }));

    const cardRows = createdAuth.map((st) => ({
      student_id: st.id,
      classroom_id: classroom.id,
      login_username: st.login_username,
      pin_code: st.pin_code,
      updated_at: nowIso,
    }));

    const { error: profErr } = await ctx.admin.from('profiles').upsert(profileRows);
    const { error: cardErr } = profErr
      ? { error: null }
      : await ctx.admin.from('student_access_cards').upsert(cardRows);

    if (profErr || cardErr) {
      await Promise.allSettled(
        createdAuth.map((st) => ctx.admin.auth.admin.deleteUser(st.id))
      );
      return NextResponse.json(
        {
          error:
            profErr?.message ||
            cardErr?.message ||
            'Не удалось сохранить профили и PIN-карточки',
        },
        { status: 500 }
      );
    }

    return NextResponse.json({ created: createdAuth, failed });
  } catch (err) {
    console.error('bulk-students error:', err);
    return NextResponse.json(
      { error: 'Внутренняя ошибка при создании учеников.' },
      { status: 500 }
    );
  }
}
import { createHash, timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { createServerSupabase } from '@/lib/supabase/server';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { checkRateLimit, getClientIp } from '@/lib/security/rateLimit';

function safeSecretEqual(provided: string, expected: string): boolean {
  const hashA = createHash('sha256').update(provided).digest();
  const hashB = createHash('sha256').update(expected).digest();
  return timingSafeEqual(hashA, hashB);
}

export async function POST(request: Request) {
  try {
    const clientIp = getClientIp(request);

    // Общий потолок от флуда (60/час), чтобы не блокировать целый школьный класс за общим Wi-Fi/NAT
    const burstLimit = await checkRateLimit(`register_burst:${clientIp}`, 60, 3600);
    if (!burstLimit.allowed) {
      return NextResponse.json(
        { error: 'Слишком много попыток регистрации. Попробуй позже.' },
        { status: 429 }
      );
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json(
        { error: 'Некорректный формат запроса.' },
        { status: 400 }
      );
    }

    const fullName = String(body.fullName || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const role = body.role === 'teacher' ? 'teacher' : 'student';
    const inviteCode = String(body.inviteCode || '').trim();
    const classCode = String(body.classCode || '').trim().toUpperCase();

    if (
      fullName.length < 2 ||
      fullName.length > 80 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      password.length < 6
    ) {
      return NextResponse.json(
        { error: 'Заполните корректное имя, email и пароль (минимум 6 символов).' },
        { status: 400 }
      );
    }

    const emailLimit = await checkRateLimit(`register_email:${email}`, 5, 900);
    if (!emailLimit.allowed) {
      return NextResponse.json(
        { error: 'Слишком много попыток для этого email. Подождите 15 минут.' },
        { status: 429 }
      );
    }

    const admin = createAdminSupabase();
    let classroomId: string | null = null;
    let className = '';
    let gradeNumber: number | null = null;

    if (role === 'teacher') {
      const teacherLimit = await checkRateLimit(
        `register_teacher:${clientIp}`,
        10,
        3600
      );
      if (!teacherLimit.allowed) {
        return NextResponse.json(
          { error: 'Слишком много попыток регистрации. Попробуй позже.' },
          { status: 429 }
        );
      }

      const inviteLimit = await checkRateLimit(
        `teacher_invite:${clientIp}`,
        5,
        900,
        { failClosed: true }
      );
      if (!inviteLimit.allowed) {
        return NextResponse.json(
          { error: 'Слишком много попыток ввода кода учителя. Подождите 15 минут.' },
          { status: 429 }
        );
      }

      const secret = (process.env.TEACHER_INVITE_CODE || '').trim();
      if (!secret) {
        return NextResponse.json(
          { error: 'Регистрация учителей временно отключена на сервере.' },
          { status: 500 }
        );
      }
      if (!inviteCode || !safeSecretEqual(inviteCode, secret)) {
        return NextResponse.json(
          { error: 'Неверный код приглашения учителя.' },
          { status: 403 }
        );
      }
    } else if (classCode) {
      // Расширенный лимит для класса за школьным Wi-Fi/NAT (до 45 учеников/час)
      const classIpLimit = await checkRateLimit(
        `register_class_ip:${clientIp}`,
        45,
        3600
      );
      if (!classIpLimit.allowed) {
        return NextResponse.json(
          { error: 'Слишком много регистраций с этого подключения. Попробуй позже.' },
          { status: 429 }
        );
      }

      const { data: cls } = await admin
        .from('classrooms')
        .select('id, name, grade_number')
        .eq('join_code', classCode)
        .maybeSingle();

      if (!cls) {
        const badCodeLimit = await checkRateLimit(
          `register_bad_class:${clientIp}`,
          10,
          900,
          { failClosed: true }
        );
        if (!badCodeLimit.allowed) {
          return NextResponse.json(
            { error: 'Слишком много неверных попыток ввода кода класса. Подождите 15 минут.' },
            { status: 429 }
          );
        }
        return NextResponse.json(
          { error: `Класс с кодом «${classCode}» не найден. Проверьте код у учителя.` },
          { status: 400 }
        );
      }

      const perClassLimit = await checkRateLimit(
        `register_classroom:${cls.id}`,
        45,
        3600
      );
      if (!perClassLimit.allowed) {
        return NextResponse.json(
          { error: 'Достигнут часовой лимит регистраций в этот класс. Попробуйте позже.' },
          { status: 429 }
        );
      }

      classroomId = cls.id;
      className = cls.name;
      gradeNumber = cls.grade_number;
    } else {
      // Открытая регистрация без кода класса — более строгий IP-лимит
      const openLimit = await checkRateLimit(`register_open:${clientIp}`, 15, 3600);
      if (!openLimit.allowed) {
        return NextResponse.json(
          { error: 'Слишком много попыток регистрации. Попробуй позже.' },
          { status: 429 }
        );
      }
    }

    const supabase = await createServerSupabase();
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName },
      },
    });

    if (error || !data.user) {
      return NextResponse.json(
        { error: error?.message || 'Не удалось создать аккаунт.' },
        { status: 400 }
      );
    }

    // Уже подтверждённый аккаунт (пустой identities)
    if (
      Array.isArray(data.user.identities) &&
      data.user.identities.length === 0
    ) {
      return NextResponse.json(
        { error: 'Аккаунт с таким email уже зарегистрирован.' },
        { status: 400 }
      );
    }

    // Защита от повторного signUp на уже существующий неподтверждённый аккаунт
    const createdAtMs = data.user.created_at
      ? new Date(data.user.created_at).getTime()
      : NaN;
    if (Number.isFinite(createdAtMs) && Date.now() - createdAtMs > 15_000) {
      return NextResponse.json(
        {
          error:
            'Аккаунт с таким email уже создан и ожидает подтверждения. Проверьте входящие письма.',
        },
        { status: 400 }
      );
    }

    const { data: existingProfile } = await admin
      .from('profiles')
      .select('id, full_name, role, classroom_id')
      .eq('id', data.user.id)
      .maybeSingle();

    if (existingProfile) {
      const existingName = String(existingProfile.full_name || '').trim();
      const isAlreadyPopulated =
        existingProfile.role === 'teacher' ||
        Boolean(existingProfile.classroom_id) ||
        (existingName.length > 0 && existingName !== fullName);

      if (isAlreadyPopulated) {
        return NextResponse.json(
          { error: 'Аккаунт с таким email уже зарегистрирован.' },
          { status: 400 }
        );
      }

      // Профиль только что создан DB-триггером на auth.users — аккуратно дополняем поля
      const { data: updatedProfile, error: updErr } = await admin
        .from('profiles')
        .update({
          full_name: fullName,
          role,
          classroom_id: classroomId,
          class_name: className,
          grade_number: gradeNumber,
        })
        .eq('id', data.user.id)
        .eq('role', 'student')
        .is('classroom_id', null)
        .select('id')
        .maybeSingle();

      if (updErr) {
        await admin.auth.admin.deleteUser(data.user.id);
        return NextResponse.json({ error: updErr.message }, { status: 500 });
      }

      if (!updatedProfile) {
        return NextResponse.json(
          { error: 'Аккаунт с таким email уже зарегистрирован.' },
          { status: 400 }
        );
      }
    } else {
      const { error: insErr } = await admin.from('profiles').insert({
        id: data.user.id,
        full_name: fullName,
        role,
        classroom_id: classroomId,
        class_name: className,
        grade_number: gradeNumber,
      });

      if (insErr) {
        if (insErr.code === '23505') {
          return NextResponse.json(
            { error: 'Аккаунт с таким email уже зарегистрирован.' },
            { status: 400 }
          );
        }
        await admin.auth.admin.deleteUser(data.user.id);
        return NextResponse.json({ error: insErr.message }, { status: 500 });
      }
    }

    return NextResponse.json({
      ok: true,
      role,
      needsEmailConfirmation: !data.session,
    });
  } catch (err) {
    console.error('auth/register error:', err);
    return NextResponse.json(
      { error: 'Внутренняя ошибка при регистрации.' },
      { status: 500 }
    );
  }
}
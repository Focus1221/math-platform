import { NextResponse } from 'next/server';
import { createServerSupabase } from '@/lib/supabase/server';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { checkRateLimit } from '@/lib/security/rateLimit';

export async function POST(request: Request) {
  try {
    const supabase = await createServerSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: 'Войдите в аккаунт, чтобы присоединиться к классу.' },
        { status: 401 }
      );
    }

    // Жёсткий rate-limit для защиты кодов классов от перебора
    const rate = await checkRateLimit(`join_class:${user.id}`, 10, 900, {
      failClosed: true,
    });
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Слишком много попыток ввода кода. Попробуйте через 15 минут.' },
        { status: 429 }
      );
    }

    const body = await request.json().catch(() => null);
    const rawCode = typeof body?.classCode === 'string' ? body.classCode : '';
    const classCode = rawCode.trim().toUpperCase();

    if (classCode.length < 3 || classCode.length > 32) {
      return NextResponse.json(
        { error: 'Введите корректный код класса от учителя.' },
        { status: 400 }
      );
    }

    const admin = createAdminSupabase();

    const { data: profile, error: profFetchErr } = await admin
      .from('profiles')
      .select('id, role, classroom_id, class_name, grade_number')
      .eq('id', user.id)
      .maybeSingle();

    if (profFetchErr || !profile) {
      return NextResponse.json(
        { error: 'Профиль ученика не найден.' },
        { status: 404 }
      );
    }

    if (profile.role !== 'student') {
      return NextResponse.json(
        { error: 'Присоединение по коду доступно только для аккаунтов учеников.' },
        { status: 403 }
      );
    }

    if (profile.classroom_id) {
      return NextResponse.json(
        {
          error:
            'Вы уже прикреплены к классу. Если нужно перейти в другой класс, попросите учителя.',
        },
        { status: 409 }
      );
    }

    const { data: cls } = await admin
      .from('classrooms')
      .select('id, name, grade_number, join_code')
      .eq('join_code', classCode)
      .maybeSingle();

    if (!cls) {
      return NextResponse.json(
        {
          error: `Класс с кодом «${classCode}» не найден. Проверьте код у учителя.`,
        },
        { status: 404 }
      );
    }

    const { error: updErr } = await admin
      .from('profiles')
      .update({
        classroom_id: cls.id,
        class_name: cls.name,
        grade_number: cls.grade_number,
      })
      .eq('id', user.id)
      .eq('role', 'student')
      .is('classroom_id', null);

    if (updErr) {
      return NextResponse.json(
        { error: 'Не удалось прикрепить аккаунт к классу.' },
        { status: 500 }
      );
    }

    // Если у ученика была PIN-карточка, синхронизируем её classroom_id
    const { error: cardErr } = await admin
      .from('student_access_cards')
      .update({
        classroom_id: cls.id,
        updated_at: new Date().toISOString(),
      })
      .eq('student_id', user.id);

    if (cardErr) {
      await admin
        .from('profiles')
        .update({
          classroom_id: null,
          class_name: profile.class_name || '',
          grade_number: profile.grade_number,
        })
        .eq('id', user.id)
        .eq('role', 'student');

      return NextResponse.json(
        { error: 'Не удалось обновить карточку доступа класса.' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      classroom: {
        id: String(cls.id),
        name: String(cls.name),
        gradeNumber: Number(cls.grade_number || 5),
      },
    });
  } catch (err) {
    console.error('POST /api/student/join-class error:', err);
    return NextResponse.json(
      { error: 'Ошибка сервера при присоединении к классу.' },
      { status: 500 }
    );
  }
}

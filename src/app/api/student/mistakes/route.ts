import { NextResponse } from 'next/server';
import { createServerSupabase } from '@/lib/supabase/server';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { checkRateLimit } from '@/lib/security/rateLimit';

export async function GET() {
  try {
    const supabase = await createServerSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ items: [], localOnly: true });

    const admin = createAdminSupabase();
    const { data, error } = await admin
      .from('student_mistakes')
      .select('id, generator_id, difficulty, topic_title, prompt, answer, miss_count, updated_at')
      .eq('student_id', user.id)
      .eq('resolved', false)
      .order('updated_at', { ascending: false })
      .limit(30);

    if (error) {
      return NextResponse.json({ items: [], localOnly: true });
    }
    return NextResponse.json({ items: data || [], localOnly: false });
  } catch {
    return NextResponse.json({ items: [], localOnly: true });
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createServerSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ ok: true, localOnly: true });

    const body = await request.json();
    const generatorId = String(body.generatorId || '').trim().slice(0, 64);
    const difficulty = String(body.difficulty || 'base').trim().slice(0, 20);
    const topicTitle = String(body.topicTitle || '').trim().slice(0, 120);
    const prompt = String(body.prompt || '').trim().slice(0, 260);
    const answer = String(body.answer || '').trim().slice(0, 100);
    if (!generatorId || !prompt) {
      return NextResponse.json({ ok: false }, { status: 400 });
    }

    const admin = createAdminSupabase();
    await admin.from('student_mistakes').upsert(
      {
        student_id: user.id,
        generator_id: generatorId,
        difficulty,
        topic_title: topicTitle,
        prompt,
        answer,
        resolved: false,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'student_id,generator_id,prompt' }
    );

    return NextResponse.json({ ok: true });
  } catch {
    // Таблица student_mistakes опциональна — не ломаем клиент
    return NextResponse.json({ ok: true, localOnly: true });
  }
}

export async function PATCH(request: Request) {
  try {
    const supabase = await createServerSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ ok: true, awardedXp: 0 });

    const body = await request.json();
    const generatorId = String(body.generatorId || '').trim().slice(0, 64);
    const prompt = String(body.prompt || '').trim().slice(0, 260);

    const admin = createAdminSupabase();

    // Помечаем ошибку закрытой (если таблица подключена)
    try {
      if (generatorId && prompt) {
        await admin
          .from('student_mistakes')
          .update({ resolved: true, updated_at: new Date().toISOString() })
          .eq('student_id', user.id)
          .eq('generator_id', generatorId)
          .eq('prompt', prompt);
      }
    } catch {
      // Игнорируем, если таблица ещё не создана
    }

    // Бонус +10 XP за исправление ошибки (до 15 раз в час)
    const rate = await checkRateLimit(`mistake_fix:${user.id}`, 15, 3600);
    let awardedXp = 0;
    if (rate.allowed) {
      const { data: prof } = await admin
        .from('profiles')
        .select('xp')
        .eq('id', user.id)
        .single();
      if (prof) {
        awardedXp = 10;
        await admin
          .from('profiles')
          .update({ xp: Number(prof.xp || 0) + awardedXp })
          .eq('id', user.id);
      }
    }

    return NextResponse.json({ ok: true, awardedXp });
  } catch {
    return NextResponse.json({ ok: true, awardedXp: 0 });
  }
}

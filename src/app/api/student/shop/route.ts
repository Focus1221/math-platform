import { NextResponse } from 'next/server';
import { createServerSupabase } from '@/lib/supabase/server';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { checkRateLimit } from '@/lib/security/rateLimit';
import { getAlmatyDateStr } from '@/lib/gamification';
import { SHOP_ITEMS, getTotalCoinsFromXp } from '@/lib/gamification/shopCatalog';

export async function GET() {
  try {
    const supabase = await createServerSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ state: null });
    }

    const admin = createAdminSupabase();
    try {
      const { data, error } = await admin
        .from('student_cosmetics')
        .select(
          'owned_ids, equipped_avatar, equipped_title, spent_coins, freeze_charges, last_freeze_date'
        )
        .eq('student_id', user.id)
        .maybeSingle();

      if (error || !data) {
        return NextResponse.json({ state: null });
      }

      return NextResponse.json({
        state: {
          ownedIds: Array.isArray(data.owned_ids) ? data.owned_ids : [],
          equippedAvatar: data.equipped_avatar || null,
          equippedTitle: data.equipped_title || null,
          spentCoins: Number(data.spent_coins || 0),
          freezeCharges: Number(data.freeze_charges || 0),
          lastFreezeDate: data.last_freeze_date || null,
        },
      });
    } catch {
      // Таблица student_cosmetics опциональна — клиент продолжит работать через localStorage
      return NextResponse.json({ state: null });
    }
  } catch {
    return NextResponse.json({ state: null });
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createServerSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ ok: false, skipped: 'guest' });
    }

    const body = await request.json();
    const action = String(body.action || 'sync');
    const state = body.state || {};
    const itemId = typeof body.itemId === 'string' ? body.itemId : null;

    const admin = createAdminSupabase();

    if (action === 'purchase' && itemId) {
      const item = SHOP_ITEMS.find((i) => i.id === itemId);
      if (!item) {
        return NextResponse.json({ error: 'Товар не найден' }, { status: 400 });
      }

      const { data: profile } = await admin
        .from('profiles')
        .select('xp, badges')
        .eq('id', user.id)
        .single();

      if (profile) {
        const totalCoins = getTotalCoinsFromXp(Number(profile.xp || 0));
        const spent = Math.max(0, Number(state.spentCoins || 0));
        if (spent > totalCoins) {
          return NextResponse.json(
            { error: 'Недостаточно монет для покупки' },
            { status: 400 }
          );
        }

        const existingBadges = Array.isArray(profile.badges)
          ? (profile.badges as string[])
          : [];
        if (!existingBadges.includes('shop_collector')) {
          await admin
            .from('profiles')
            .update({ badges: [...existingBadges, 'shop_collector'] })
            .eq('id', user.id);
        }
      }
    }

    if (action === 'use_freeze') {
      const rate = await checkRateLimit(`streak_freeze:${user.id}`, 2, 7 * 86400);
      if (!rate.allowed) {
        return NextResponse.json(
          { error: 'Заморозку можно применять не чаще 2 раз в неделю' },
          { status: 429 }
        );
      }

      const today = getAlmatyDateStr();
      const { data: profile } = await admin
        .from('profiles')
        .select('streak_days, last_active_date')
        .eq('id', user.id)
        .single();

      if (profile) {
        // Защищаем стрик: фиксируем сегодняшнюю дату активности, не обнуляя текущую серию
        await admin
          .from('profiles')
          .update({
            last_active_date: today,
            streak_days: Math.max(1, Number(profile.streak_days || 0)),
          })
          .eq('id', user.id);
      }
    }

    // Опциональное сохранение в student_cosmetics (безопасно игнорируется, если таблица не мигрирована)
    try {
      const ownedIds = Array.isArray(state.ownedIds)
        ? state.ownedIds.filter((x: unknown): x is string => typeof x === 'string')
        : [];
      await admin.from('student_cosmetics').upsert(
        {
          student_id: user.id,
          owned_ids: ownedIds,
          equipped_avatar:
            typeof state.equippedAvatar === 'string' ? state.equippedAvatar : null,
          equipped_title:
            typeof state.equippedTitle === 'string' ? state.equippedTitle : null,
          spent_coins: Math.max(0, Number(state.spentCoins || 0)),
          freeze_charges: Math.max(0, Math.min(2, Number(state.freezeCharges || 0))),
          last_freeze_date:
            typeof state.lastFreezeDate === 'string' ? state.lastFreezeDate : null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'student_id' }
      );
    } catch {
      // Таблица ещё не создана — не мешаем работе
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('POST /api/student/shop error:', err);
    return NextResponse.json({ error: 'Ошибка магазина' }, { status: 500 });
  }
}

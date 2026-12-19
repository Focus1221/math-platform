import { NextResponse } from 'next/server';
import { createServerSupabase } from '@/lib/supabase/server';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { checkRateLimit } from '@/lib/security/rateLimit';
import {
  BADGES,
  getAlmatyDateStr,
  getYesterdayAlmatyDateStr,
} from '@/lib/gamification';

export async function POST(request: Request) {
  try {
    const supabase = await createServerSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ ok: false, skipped: 'guest' }, { status: 200 });
    }

    const rate = await checkRateLimit(`arena_finish:${user.id}`, 12, 3600);
    if (!rate.allowed) {
      return NextResponse.json({ ok: false, skipped: 'rate_limit' }, { status: 200 });
    }

    const body = await request.json();
    const solved = Math.max(0, Math.min(100, Math.round(Number(body.solved || 0))));
    const wrong = Math.max(0, Math.min(100, Math.round(Number(body.wrong || 0))));
    const rank = Math.max(1, Math.min(100, Math.round(Number(body.rank || 99))));
    const mode = String(body.mode || 'battle');
    const victory = Boolean(body.victory);

    if (solved === 0 && wrong === 0) {
      return NextResponse.json({ ok: true, awardedXp: 0, newBadges: [] });
    }

    const total = solved + wrong;
    const accuracy = total > 0 ? Math.round((solved / total) * 100) : 0;

    // Справедливый расчёт XP за матч Арены (макс. 75 XP за раунд)
    let awardedXp = 10 + Math.min(40, solved * 3);
    if (mode === 'boss' && victory && solved >= 2) awardedXp += 15;
    if (accuracy >= 85 && solved >= 5) awardedXp += 10;
    if (rank <= 3 && solved >= 3) awardedXp += 5;
    awardedXp = Math.min(75, awardedXp);

    const admin = createAdminSupabase();
    const { data: profile, error: profErr } = await admin
      .from('profiles')
      .select('xp, streak_days, best_streak, last_active_date, badges')
      .eq('id', user.id)
      .single();

    if (profErr || !profile) {
      return NextResponse.json({ error: 'Профиль не найден' }, { status: 404 });
    }

    const existingBadges = Array.isArray(profile.badges)
      ? (profile.badges as string[])
      : [];
    const badgeSet = new Set(existingBadges);
    const newlyUnlockedIds: string[] = [];

    const unlock = (id: string) => {
      if (!badgeSet.has(id)) {
        badgeSet.add(id);
        newlyUnlockedIds.push(id);
      }
    };

    if (mode === 'boss' && victory && solved >= 2) {
      unlock('arena_boss_slayer');
    }
    if (accuracy >= 85 && solved >= 5) {
      unlock('arena_sniper');
    }
    if (rank <= 3 && solved >= 3) {
      unlock('arena_mvp');
    }

    const nextXp = Number(profile.xp || 0) + awardedXp;
    if (nextXp >= 500) unlock('xp_500');

    const today = getAlmatyDateStr();
    const yesterday = getYesterdayAlmatyDateStr();
    const lastActive = profile.last_active_date
      ? String(profile.last_active_date).slice(0, 10)
      : null;

    let nextStreak = Number(profile.streak_days || 0);
    if (lastActive !== today) {
      nextStreak = lastActive === yesterday ? nextStreak + 1 : 1;
    }
    const nextBestStreak = Math.max(Number(profile.best_streak || 0), nextStreak);
    if (nextStreak >= 3) unlock('streak_3');
    if (nextStreak >= 7) unlock('streak_7');

    await admin
      .from('profiles')
      .update({
        xp: nextXp,
        streak_days: nextStreak,
        best_streak: nextBestStreak,
        last_active_date: today,
        badges: Array.from(badgeSet),
      })
      .eq('id', user.id);

    const newBadges = BADGES.filter((b) => newlyUnlockedIds.includes(b.id));

    return NextResponse.json({
      ok: true,
      awardedXp,
      totalXp: nextXp,
      newBadges,
    });
  } catch (err) {
    console.error('POST /api/arena/finish error:', err);
    return NextResponse.json({ error: 'Ошибка начисления XP за Арену' }, { status: 500 });
  }
}

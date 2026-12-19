import { NextResponse } from 'next/server';
import { createServerSupabase } from '@/lib/supabase/server';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { checkRateLimit } from '@/lib/security/rateLimit';
import {
  BADGES,
  getAlmatyDateStr,
  getYesterdayAlmatyDateStr,
} from '@/lib/gamification';
import {
  getDailyChallenge,
  verifyDailyChallengeAnswer,
} from '@/lib/gamification/dailyChallenge';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const answer = String(body.answer || '').trim();
    if (!answer) {
      return NextResponse.json({ ok: false, correct: false }, { status: 400 });
    }

    const today = getAlmatyDateStr();
    const challenge = getDailyChallenge(today);
    const correct = verifyDailyChallengeAnswer(today, answer);

    if (!correct) {
      return NextResponse.json({ ok: true, correct: false });
    }

    const supabase = await createServerSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({
        ok: true,
        correct: true,
        awardedXp: 0,
        newBadges: [],
        guest: true,
      });
    }

    // Не больше 1 начисления XP за «Задачу дня» в сутки
    const claimRate = await checkRateLimit(
      `daily_challenge:${user.id}:${today}`,
      1,
      86400
    );
    if (!claimRate.allowed) {
      return NextResponse.json({
        ok: true,
        correct: true,
        awardedXp: 0,
        newBadges: [],
        alreadyClaimed: true,
      });
    }

    const admin = createAdminSupabase();
    const { data: profile } = await admin
      .from('profiles')
      .select('xp, streak_days, best_streak, last_active_date, badges')
      .eq('id', user.id)
      .single();

    if (!profile) {
      return NextResponse.json({
        ok: true,
        correct: true,
        awardedXp: 0,
        newBadges: [],
      });
    }

    const awardedXp = challenge.rewardXp;
    const nextXp = Number(profile.xp || 0) + awardedXp;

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

    unlock('daily_champion');
    if (nextXp >= 500) unlock('xp_500');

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
      correct: true,
      awardedXp,
      totalXp: nextXp,
      newBadges,
    });
  } catch (err) {
    console.error('POST /api/student/daily-challenge error:', err);
    return NextResponse.json(
      { error: 'Не удалось проверить задачу дня' },
      { status: 500 }
    );
  }
}

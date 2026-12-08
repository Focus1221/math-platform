import { NextResponse } from 'next/server';
import { createServerSupabase } from '@/lib/supabase/server';
import { createAdminSupabase } from '@/lib/supabase/admin';
import {
  BADGES,
  getAlmatyDateStr,
  getYesterdayAlmatyDateStr,
  type StudentGamificationStats,
  type TopicStarProgress,
} from '@/lib/gamification';

type GamificationAction = 'slides_done' | 'practice_solved' | 'homework_done';

interface RpcGamificationPayload {
  error?: string;
  stats?: StudentGamificationStats;
  topicStars?: TopicStarProgress;
  awardedXp?: number;
  newBadgeIds?: string[];
}

export async function GET() {
  try {
    const supabase = await createServerSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Нужен вход в аккаунт' }, { status: 401 });
    }

    const admin = createAdminSupabase();
    const [{ data: profile }, { data: rows }] = await Promise.all([
      admin
        .from('profiles')
        .select('xp, streak_days, best_streak, last_active_date, badges')
        .eq('id', user.id)
        .single(),
      admin
        .from('lesson_stars')
        .select('topic_id, slides_done, practice_done, practice_solved, homework_done')
        .eq('user_id', user.id),
    ]);

    const today = getAlmatyDateStr();
    const yesterday = getYesterdayAlmatyDateStr();
    const lastActive = profile?.last_active_date
      ? String(profile.last_active_date).slice(0, 10)
      : null;

    const liveStreak =
      lastActive === today || lastActive === yesterday
        ? Number(profile?.streak_days || 0)
        : 0;

    const stats: StudentGamificationStats = {
      xp: Number(profile?.xp || 0),
      streak_days: liveStreak,
      best_streak: Number(profile?.best_streak || 0),
      last_active_date: lastActive,
      badges: Array.isArray(profile?.badges) ? profile.badges : [],
    };

    const starsMap: Record<string, TopicStarProgress> = {};
    for (const r of rows || []) {
      const tid = String(r.topic_id);
      starsMap[tid] = {
        topic_id: tid,
        slides_done: Boolean(r.slides_done),
        practice_done: Boolean(r.practice_done),
        practice_solved: Number(r.practice_solved || 0),
        homework_done: Boolean(r.homework_done),
      };
    }

    return NextResponse.json({ stats, starsMap });
  } catch (err) {
    console.error('GET /api/student/gamification error:', err);
    return NextResponse.json(
      { error: 'Не удалось загрузить прогресс' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createServerSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Нужен вход в аккаунт' }, { status: 401 });
    }

    const body = await request.json();
    const topicId = String(body.topicId || '').trim();
    const action = body.action as GamificationAction;

    if (
      !topicId ||
      !['slides_done', 'practice_solved', 'homework_done'].includes(action)
    ) {
      return NextResponse.json(
        { error: 'Некорректные параметры прогресса' },
        { status: 400 }
      );
    }

    const admin = createAdminSupabase();
    const today = getAlmatyDateStr();
    const yesterday = getYesterdayAlmatyDateStr();

    const { data, error } = await admin.rpc('record_gamification_action', {
      p_user_id: user.id,
      p_topic_id: topicId,
      p_action: action,
      p_today: today,
      p_yesterday: yesterday,
    });

    if (error) {
      console.error('record_gamification_action RPC error:', error);
      return NextResponse.json(
        { error: 'Не удалось сохранить прогресс' },
        { status: 500 }
      );
    }

    const payload = (data || {}) as RpcGamificationPayload;

    if (payload.error === 'topic_not_found') {
      return NextResponse.json({ error: 'Тема не найдена' }, { status: 404 });
    }

    if (payload.error) {
      return NextResponse.json(
        { error: 'Не удалось обработать действие прогресса' },
        { status: 400 }
      );
    }

    const newBadgeIds = Array.isArray(payload.newBadgeIds)
      ? payload.newBadgeIds
      : [];
    const newBadges = BADGES.filter((b) => newBadgeIds.includes(b.id));

    return NextResponse.json({
      stats: payload.stats,
      topicStars: payload.topicStars,
      awardedXp: Number(payload.awardedXp || 0),
      newBadges,
    });
  } catch (err) {
    console.error('POST /api/student/gamification error:', err);
    return NextResponse.json(
      { error: 'Ошибка сохранения прогресса' },
      { status: 500 }
    );
  }
}
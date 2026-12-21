import { NextResponse } from 'next/server';
import { createServerSupabase } from '@/lib/supabase/server';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { getGeneratorTopicMeta } from '@/lib/math/generators';

interface SimProgressRpcRow {
  sim_correct_count?: number;
  sim_streak?: number;
  completed?: boolean;
}

export async function POST(request: Request) {
  try {
    const supabase = await createServerSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    // Гости могут тренироваться без сохранения в БД
    if (!user) {
      return NextResponse.json({ ok: true, guest: true });
    }

    const body = await request.json();
    const explicitTopicId = body.topicId ? String(body.topicId).trim() : '';
    const simId = String(body.simId || 'generator').trim();
    const generatorId = body.generatorId ? String(body.generatorId).trim() : '';
    const isCorrect = Boolean(body.isCorrect);

    const admin = createAdminSupabase();
    let resolvedTopicId: string | null = null;

    // 1. Если передан конкретный topicId (из урока) — проверяем его существование
    if (explicitTopicId) {
      const { data: foundTopic } = await admin
        .from('topics')
        .select('id')
        .eq('id', explicitTopicId)
        .maybeSingle();

      if (!foundTopic) {
        return NextResponse.json({ error: 'Тема не найдена' }, { status: 404 });
      }
      resolvedTopicId = String(foundTopic.id);
    } else {
      // 2. Из отдельной лаборатории /simulators определяем курс по метаданным генератора или классу ученика
      const generatorMeta =
        simId === 'generator' && generatorId
          ? getGeneratorTopicMeta(generatorId)
          : null;

      let targetGrade = generatorMeta?.gradeNumber ?? null;
      if (targetGrade === null) {
        const { data: prof } = await admin
          .from('profiles')
          .select('grade_number')
          .eq('id', user.id)
          .maybeSingle();
        targetGrade = Number(prof?.grade_number || 5);
      }

      let { data: course } = await admin
        .from('courses')
        .select('id')
        .eq('grade_number', targetGrade)
        .order('id', { ascending: true })
        .limit(1)
        .maybeSingle();

      if (!course) {
        const { data: firstCourse } = await admin
          .from('courses')
          .select('id')
          .order('grade_number', { ascending: true })
          .limit(1)
          .maybeSingle();
        course = firstCourse;
      }

      if (!course) {
        return NextResponse.json({ ok: true, skipped: true });
      }

      if (generatorMeta) {
        const { data: byOrderAndQuarter } = await admin
          .from('topics')
          .select('id')
          .eq('course_id', course.id)
          .eq('quarter', generatorMeta.quarter)
          .eq('order_index', generatorMeta.orderIndex)
          .limit(1)
          .maybeSingle();
        if (byOrderAndQuarter) {
          resolvedTopicId = String(byOrderAndQuarter.id);
        } else {
          const { data: byOrder } = await admin
            .from('topics')
            .select('id')
            .eq('course_id', course.id)
            .eq('order_index', generatorMeta.orderIndex)
            .order('quarter', { ascending: true })
            .limit(1)
            .maybeSingle();
          if (byOrder) resolvedTopicId = String(byOrder.id);
        }
      }

      if (!resolvedTopicId) {
        const targetSimType = simId === 'generator' ? 'arithmetic' : simId;
        const { data: bySim } = await admin
          .from('topics')
          .select('id')
          .eq('course_id', course.id)
          .eq('sim_type', targetSimType)
          .order('order_index', { ascending: true })
          .limit(1)
          .maybeSingle();
        if (bySim) resolvedTopicId = String(bySim.id);
      }

      // Если sim_type в БД ещё не синхронизирован (напр., 'percents' вместо 'percent_grid'/'diagrams'),
      // привязываем тренажёр к точной теме программы 5 класса вместо падения в тему №1
      if (!resolvedTopicId && targetGrade === 5) {
        const SIM_DEFAULT_ORDER_GRADE5: Record<string, number> = {
          coord_ray: 2,
          divisibility: 11,
          fractions_visual: 15,
          sets: 43,
          percent_grid: 47,
          angles: 50,
          diagrams: 53,
        };
        const fallbackOrder = SIM_DEFAULT_ORDER_GRADE5[simId];
        if (fallbackOrder) {
          const { data: byFallbackOrder } = await admin
            .from('topics')
            .select('id')
            .eq('course_id', course.id)
            .eq('order_index', fallbackOrder)
            .limit(1)
            .maybeSingle();
          if (byFallbackOrder) resolvedTopicId = String(byFallbackOrder.id);
        }
      }

      if (!resolvedTopicId) {
        const { data: fallback } = await admin
          .from('topics')
          .select('id')
          .eq('course_id', course.id)
          .order('order_index', { ascending: true })
          .limit(1)
          .maybeSingle();
        if (fallback) resolvedTopicId = String(fallback.id);
      }
    }

    if (!resolvedTopicId) {
      return NextResponse.json({ ok: true, skipped: true });
    }

    const { data: rpcData, error: rpcErr } = await admin.rpc(
      'increment_topic_sim_progress',
      {
        p_student_id: user.id,
        p_topic_id: resolvedTopicId,
        p_is_correct: isCorrect,
      }
    );

    if (rpcErr) {
      console.error('increment_topic_sim_progress RPC error:', rpcErr);
      return NextResponse.json({ error: rpcErr.message }, { status: 500 });
    }

    const row = (
      Array.isArray(rpcData) ? rpcData[0] : rpcData
    ) as SimProgressRpcRow | null;

    return NextResponse.json({
      ok: true,
      topicId: resolvedTopicId,
      nextCorrect: Number(row?.sim_correct_count ?? 0),
      nextStreak: Number(row?.sim_streak ?? 0),
      completed: Boolean(row?.completed),
    });
  } catch (err) {
    console.error('simulators/progress error:', err);
    return NextResponse.json(
      { error: 'Ошибка сохранения прогресса' },
      { status: 500 }
    );
  }
}
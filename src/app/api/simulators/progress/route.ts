import { NextResponse } from 'next/server';
import { createServerSupabase } from '@/lib/supabase/server';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { ALL_GENERATORS } from '@/lib/math/generators';

function parseOrderIndexFromGenerator(generatorId: string): number | null {
  const entry = ALL_GENERATORS[generatorId];
  if (!entry) return null;
  const match = entry.title.match(/^\s*(\d+)\./);
  return match ? Number(match[1]) : null;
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
    const simId = String(body.simId || 'generator').trim();
    const generatorId = body.generatorId ? String(body.generatorId).trim() : '';
    const isCorrect = Boolean(body.isCorrect);

    const admin = createAdminSupabase();

    // Определяем целевой курс по классу ученика (по умолчанию 5 класс)
    const { data: prof } = await admin
      .from('profiles')
      .select('grade_number')
      .eq('id', user.id)
      .maybeSingle();

    const targetGrade = Number(prof?.grade_number || 5);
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

    let topic: { id: string } | null = null;

    // 1. Для генератора задач привязываем прогресс точно к выбранной теме по order_index
    if (simId === 'generator' && generatorId) {
      const orderIdx = parseOrderIndexFromGenerator(generatorId);
      if (orderIdx !== null) {
        const { data: byOrder } = await admin
          .from('topics')
          .select('id')
          .eq('course_id', course.id)
          .eq('order_index', orderIdx)
          .limit(1)
          .maybeSingle();
        topic = byOrder;
      }
    }

    // 2. Для визуальных песочниц ищем профильную тему внутри курса ученика
    if (!topic) {
      const targetSimType = simId === 'generator' ? 'arithmetic' : simId;
      const { data: bySim } = await admin
        .from('topics')
        .select('id')
        .eq('course_id', course.id)
        .eq('sim_type', targetSimType)
        .order('order_index', { ascending: true })
        .limit(1)
        .maybeSingle();
      topic = bySim;
    }

    if (!topic) {
      const { data: fallback } = await admin
        .from('topics')
        .select('id')
        .eq('course_id', course.id)
        .order('order_index', { ascending: true })
        .limit(1)
        .maybeSingle();
      topic = fallback;
    }

    if (!topic) {
      return NextResponse.json({ ok: true, skipped: true });
    }

    const { data: existing } = await admin
      .from('topic_progress')
      .select('completed, sim_correct_count, sim_streak')
      .eq('student_id', user.id)
      .eq('topic_id', topic.id)
      .maybeSingle();

    const nextCorrect =
      Number(existing?.sim_correct_count || 0) + (isCorrect ? 1 : 0);
    const nextStreak = isCorrect ? Number(existing?.sim_streak || 0) + 1 : 0;

    const { error } = await admin.from('topic_progress').upsert(
      {
        student_id: user.id,
        topic_id: topic.id,
        completed: Boolean(existing?.completed),
        sim_correct_count: nextCorrect,
        sim_streak: nextStreak,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'student_id,topic_id' }
    );

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      ok: true,
      topicId: topic.id,
      nextCorrect,
      nextStreak,
    });
  } catch (err) {
    console.error('simulators/progress error:', err);
    return NextResponse.json(
      { error: 'Ошибка сохранения прогресса' },
      { status: 500 }
    );
  }
}
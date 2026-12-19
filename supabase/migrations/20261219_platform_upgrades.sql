-- MathHub Platform Upgrades Migration (2026-12-19)
-- Идемпотентная миграция: безопасно запускать повторно в Supabase SQL Editor.
-- Все новые функции работают и без применения этой миграции (через localStorage fallback),
-- но её применение включает кросс-девайсную синхронизацию банка ошибок и магазина XP.

-- 1. Банк ошибок ученика («Работа над ошибками»)
CREATE TABLE IF NOT EXISTS public.student_mistakes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  generator_id text NOT NULL,
  difficulty text NOT NULL DEFAULT 'standard',
  topic_title text NOT NULL DEFAULT '',
  prompt text NOT NULL,
  answer text NOT NULL,
  miss_count integer NOT NULL DEFAULT 1,
  resolved boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (student_id, generator_id, prompt)
);

CREATE INDEX IF NOT EXISTS idx_student_mistakes_student_open
  ON public.student_mistakes (student_id, resolved, updated_at DESC);

ALTER TABLE public.student_mistakes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "student_mistakes_own_all" ON public.student_mistakes;
CREATE POLICY "student_mistakes_own_all"
  ON public.student_mistakes
  FOR ALL
  USING (auth.uid() = student_id)
  WITH CHECK (auth.uid() = student_id);

-- 2. Магазин наград XP и заморозка стрика
CREATE TABLE IF NOT EXISTS public.student_cosmetics (
  student_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  owned_ids text[] NOT NULL DEFAULT '{}',
  equipped_avatar text,
  equipped_title text,
  spent_coins integer NOT NULL DEFAULT 0,
  freeze_charges integer NOT NULL DEFAULT 0,
  last_freeze_date text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.student_cosmetics ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "student_cosmetics_own_all" ON public.student_cosmetics;
CREATE POLICY "student_cosmetics_own_all"
  ON public.student_cosmetics
  FOR ALL
  USING (auth.uid() = student_id)
  WITH CHECK (auth.uid() = student_id);

-- 3. Опциональный архив рефлексий «Светофор» на живых уроках
CREATE TABLE IF NOT EXISTS public.lesson_reflections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  topic_id uuid REFERENCES public.topics(id) ON DELETE CASCADE,
  classroom_id uuid REFERENCES public.classrooms(id) ON DELETE SET NULL,
  student_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  signal text NOT NULL CHECK (signal IN ('green', 'yellow', 'red')),
  note text DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_lesson_reflections_topic
  ON public.lesson_reflections (topic_id, created_at DESC);

ALTER TABLE public.lesson_reflections ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "lesson_reflections_insert_auth" ON public.lesson_reflections;
CREATE POLICY "lesson_reflections_insert_auth"
  ON public.lesson_reflections
  FOR INSERT
  WITH CHECK (auth.uid() = student_id);

DROP POLICY IF EXISTS "lesson_reflections_teacher_read" ON public.lesson_reflections;
CREATE POLICY "lesson_reflections_teacher_read"
  ON public.lesson_reflections
  FOR SELECT
  USING (
    auth.uid() = student_id
    OR EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'teacher'
    )
  );

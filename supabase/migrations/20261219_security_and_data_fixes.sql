-- MathHub Security, RLS & Curriculum Data Fixes Migration (2026-12-19)
-- Идемпотентная миграция: безопасно запускать повторно в Supabase SQL Editor.
-- Закрывает уязвимости RLS (submissions, homework_tasks, profiles, exam_attempts,
-- rate_limits, student_cosmetics), синхронизирует sim_type в topics и удаляет
-- тестовую мусорную запись ("121" / "131").

-- ============================================================================
-- 1. RLS на public.submissions: запрет прямой записи/перезаписи оценок учеником
--    Все сохранения ответов идут через /api/homework/check и /api/exam/attempt
--    (service_role). Клиентский INSERT и студенческий UPDATE не используются.
-- ============================================================================
ALTER TABLE public.submissions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "submissions_insert_own" ON public.submissions;
DROP POLICY IF EXISTS "submissions_update" ON public.submissions;
DROP POLICY IF EXISTS "submissions_update_teacher_only" ON public.submissions;

CREATE POLICY "submissions_update_teacher_only"
  ON public.submissions
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'teacher'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'teacher'
    )
  );

-- ============================================================================
-- 2. RLS на public.exam_attempts и public.rate_limits
--    Включаем RLS и разрешаем ученику только чтение своей попытки exam_attempts
--    (необходимо для подзапроса в hw_tasks_read); любая запись — только service_role.
-- ============================================================================
DO $$
BEGIN
  IF to_regclass('public.exam_attempts') IS NOT NULL THEN
    ALTER TABLE public.exam_attempts ENABLE ROW LEVEL SECURITY;

    DROP POLICY IF EXISTS "exam_attempts_select_own" ON public.exam_attempts;
    DROP POLICY IF EXISTS "exam_attempts_insert_own" ON public.exam_attempts;
    DROP POLICY IF EXISTS "exam_attempts_update_own" ON public.exam_attempts;
    DROP POLICY IF EXISTS "exam_attempts_delete_own" ON public.exam_attempts;

    CREATE POLICY "exam_attempts_select_own"
      ON public.exam_attempts
      FOR SELECT
      USING (
        auth.uid() = student_id
        OR EXISTS (
          SELECT 1 FROM public.profiles p
          WHERE p.id = auth.uid() AND p.role = 'teacher'
        )
      );
  END IF;

  IF to_regclass('public.rate_limits') IS NOT NULL THEN
    ALTER TABLE public.rate_limits ENABLE ROW LEVEL SECURITY;

    DROP POLICY IF EXISTS "rate_limits_all" ON public.rate_limits;
    DROP POLICY IF EXISTS "rate_limits_public_read" ON public.rate_limits;
  END IF;
END $$;

-- ============================================================================
-- 3. RLS на public.homework_tasks: скрыть задания СОР/СОЧ до старта таймера
--    Обычные темы (is_assessment = false) доступны на чтение как прежде;
--    контрольные (is_assessment = true) — только учителю или ученику с
--    активной/созданной записью в exam_attempts.
-- ============================================================================
ALTER TABLE public.homework_tasks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "hw_tasks_read" ON public.homework_tasks;
DROP POLICY IF EXISTS "homework_tasks_read" ON public.homework_tasks;

CREATE POLICY "hw_tasks_read"
  ON public.homework_tasks
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.topics t
      WHERE t.id = homework_tasks.topic_id
        AND (
          t.is_assessment = false
          OR EXISTS (
            SELECT 1 FROM public.profiles p
            WHERE p.id = auth.uid() AND p.role = 'teacher'
          )
          OR EXISTS (
            SELECT 1 FROM public.exam_attempts ea
            WHERE ea.topic_id = t.id AND ea.student_id = auth.uid()
          )
        )
    )
  );

-- ============================================================================
-- 4. RLS на public.profiles и public.student_cosmetics
--    Клиент нигде не делает прямой UPDATE profiles или student_cosmetics:
--    XP, стрик, бейджи, класс и покупки магазина управляются серверными API/RPC.
-- ============================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;

DO $$
BEGIN
  IF to_regclass('public.student_cosmetics') IS NOT NULL THEN
    ALTER TABLE public.student_cosmetics ENABLE ROW LEVEL SECURITY;

    DROP POLICY IF EXISTS "student_cosmetics_own_all" ON public.student_cosmetics;
    DROP POLICY IF EXISTS "student_cosmetics_own_select" ON public.student_cosmetics;

    CREATE POLICY "student_cosmetics_own_select"
      ON public.student_cosmetics
      FOR SELECT
      USING (auth.uid() = student_id);
  END IF;
END $$;

-- ============================================================================
-- 5. Синхронизация sim_type в public.topics (курс 5 класса)
--    47 («Процент») -> percent_grid
--    53 («Диаграммы») -> diagrams
--    51, 52, 56 (многоугольник / окружность / разрезание) -> generator
-- ============================================================================
UPDATE public.topics t
SET sim_type = 'percent_grid'
FROM public.courses c
WHERE t.course_id = c.id
  AND c.grade_number = 5
  AND t.quarter = 4
  AND t.order_index = 47
  AND t.sim_type = 'percents';

UPDATE public.topics t
SET sim_type = 'diagrams'
FROM public.courses c
WHERE t.course_id = c.id
  AND c.grade_number = 5
  AND t.quarter = 4
  AND (t.order_index = 53 OR lower(t.title) LIKE '%диаграмм%')
  AND t.sim_type = 'percents';

UPDATE public.topics t
SET sim_type = 'generator'
FROM public.courses c
WHERE t.course_id = c.id
  AND c.grade_number = 5
  AND t.quarter = 4
  AND t.sim_type = 'angles'
  AND (
    t.order_index IN (51, 52, 56)
    OR lower(t.title) LIKE '%многоугольник%'
    OR lower(t.title) LIKE '%окружност%'
    OR lower(t.title) LIKE '%разрезан%'
  );

-- ============================================================================
-- 6. Удаление тестовой «мусорной» записи в public.topics
-- ============================================================================
DELETE FROM public.topics
WHERE quarter = 4
  AND order_index = 1
  AND section = '131'
  AND title = '121';

-- MathHub RLS Hardening, Teacher Isolation & Curriculum Data Migration (2026-12-21)
-- Идемпотентная миграция: безопасно запускать повторно в Supabase SQL Editor.
--
-- Что исправляет:
-- 1. Закрывает прямой обход серверной логики учениками через клиентский Supabase:
--    - submissions: запрет клиентского INSERT/DELETE; SELECT/UPDATE строго ограничены
--      (ученик только читает свои строки; учитель видит/обновляет только учеников СВОИХ классов).
--    - homework_tasks: скрывает задания СОР/СОЧ (is_assessment = true) до создания exam_attempts.
--    - profiles: запрет клиентского INSERT/UPDATE/DELETE (защита role, xp, streak_days,
--      best_streak, badges, classroom_id); SELECT только свой профиль или ученики СВОИХ классов.
--    - exam_attempts, rate_limits, student_cosmetics: закрыты от клиентской записи.
-- 2. Полная изоляция между учителями в RLS (по classrooms.teacher_id = auth.uid()):
--    - classrooms, student_access_cards (PIN-коды), class_schedule, submissions,
--      profiles, exam_attempts, topic_progress, lesson_fo_scores, lesson_reflections.
-- 3. Идемпотентная синхронизация sim_type (47, 51, 52, 53, 56) и удаление тестового
--    мусора (quarter=4, order_index=1, section='131', title='121').

-- ============================================================================
-- 0. SECURITY DEFINER хелперы (без рекурсии RLS между profiles и classrooms)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.is_current_user_teacher()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'teacher'
  );
$$;

CREATE OR REPLACE FUNCTION public.current_user_classroom_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT classroom_id
  FROM public.profiles
  WHERE id = auth.uid()
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.teacher_owns_classroom(p_classroom_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p_classroom_id IS NOT NULL
    AND public.is_current_user_teacher()
    AND EXISTS (
      SELECT 1
      FROM public.classrooms c
      WHERE c.id = p_classroom_id
        AND c.teacher_id = auth.uid()
    );
$$;

CREATE OR REPLACE FUNCTION public.teacher_owns_student(p_student_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p_student_id IS NOT NULL
    AND public.is_current_user_teacher()
    AND EXISTS (
      SELECT 1
      FROM public.profiles sp
      JOIN public.classrooms c ON c.id = sp.classroom_id
      WHERE sp.id = p_student_id
        AND sp.role = 'student'
        AND c.teacher_id = auth.uid()
    );
$$;

REVOKE ALL ON FUNCTION public.is_current_user_teacher() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.current_user_classroom_id() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.teacher_owns_classroom(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.teacher_owns_student(uuid) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.is_current_user_teacher() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.current_user_classroom_id() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.teacher_owns_classroom(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.teacher_owns_student(uuid) TO anon, authenticated;

-- ============================================================================
-- 1. public.profiles: запрет клиентской записи + изоляция чтения между учителями
--    Все изменения профилей (регистрация, join-class, XP/бейджи, классы) идут
--    через серверные API (service_role) и SECURITY DEFINER RPC/триггеры.
-- ============================================================================
DO $$
DECLARE
  pol record;
BEGIN
  IF to_regclass('public.profiles') IS NOT NULL THEN
    ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

    FOR pol IN
      SELECT policyname
      FROM pg_policies
      WHERE schemaname = 'public' AND tablename = 'profiles'
    LOOP
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.profiles', pol.policyname);
    END LOOP;

    CREATE POLICY "profiles_select_own_or_teacher_students"
      ON public.profiles
      FOR SELECT
      USING (
        auth.uid() = id
        OR public.teacher_owns_classroom(classroom_id)
      );
  END IF;
END $$;

-- ============================================================================
-- 2. public.classrooms: изоляция учителей по teacher_id = auth.uid()
--    Ученик видит только свой собственный класс (для /today).
-- ============================================================================
DO $$
DECLARE
  pol record;
BEGIN
  IF to_regclass('public.classrooms') IS NOT NULL THEN
    ALTER TABLE public.classrooms ENABLE ROW LEVEL SECURITY;

    FOR pol IN
      SELECT policyname
      FROM pg_policies
      WHERE schemaname = 'public' AND tablename = 'classrooms'
    LOOP
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.classrooms', pol.policyname);
    END LOOP;

    CREATE POLICY "classrooms_select_own_or_member"
      ON public.classrooms
      FOR SELECT
      USING (
        teacher_id = auth.uid()
        OR id = public.current_user_classroom_id()
      );

    CREATE POLICY "classrooms_insert_teacher_own"
      ON public.classrooms
      FOR INSERT
      WITH CHECK (
        public.is_current_user_teacher()
        AND teacher_id = auth.uid()
      );

    CREATE POLICY "classrooms_update_teacher_own"
      ON public.classrooms
      FOR UPDATE
      USING (
        public.is_current_user_teacher()
        AND teacher_id = auth.uid()
      )
      WITH CHECK (
        public.is_current_user_teacher()
        AND teacher_id = auth.uid()
      );

    CREATE POLICY "classrooms_delete_teacher_own"
      ON public.classrooms
      FOR DELETE
      USING (
        public.is_current_user_teacher()
        AND teacher_id = auth.uid()
      );
  END IF;
END $$;

-- ============================================================================
-- 3. public.student_access_cards: PIN-коды строго только владельцу класса
-- ============================================================================
DO $$
DECLARE
  pol record;
BEGIN
  IF to_regclass('public.student_access_cards') IS NOT NULL THEN
    ALTER TABLE public.student_access_cards ENABLE ROW LEVEL SECURITY;

    FOR pol IN
      SELECT policyname
      FROM pg_policies
      WHERE schemaname = 'public' AND tablename = 'student_access_cards'
    LOOP
      EXECUTE format(
        'DROP POLICY IF EXISTS %I ON public.student_access_cards',
        pol.policyname
      );
    END LOOP;

    CREATE POLICY "student_access_cards_teacher_own"
      ON public.student_access_cards
      FOR ALL
      USING (public.teacher_owns_classroom(classroom_id))
      WITH CHECK (public.teacher_owns_classroom(classroom_id));
  END IF;
END $$;

-- ============================================================================
-- 4. public.class_schedule: чтение классом или учителем-владельцем, запись —
--    только учителем-владельцем класса
-- ============================================================================
DO $$
DECLARE
  pol record;
BEGIN
  IF to_regclass('public.class_schedule') IS NOT NULL THEN
    ALTER TABLE public.class_schedule ENABLE ROW LEVEL SECURITY;

    FOR pol IN
      SELECT policyname
      FROM pg_policies
      WHERE schemaname = 'public' AND tablename = 'class_schedule'
    LOOP
      EXECUTE format(
        'DROP POLICY IF EXISTS %I ON public.class_schedule',
        pol.policyname
      );
    END LOOP;

    CREATE POLICY "class_schedule_select_member_or_teacher"
      ON public.class_schedule
      FOR SELECT
      USING (
        classroom_id = public.current_user_classroom_id()
        OR public.teacher_owns_classroom(classroom_id)
      );

    CREATE POLICY "class_schedule_insert_teacher_own"
      ON public.class_schedule
      FOR INSERT
      WITH CHECK (public.teacher_owns_classroom(classroom_id));

    CREATE POLICY "class_schedule_update_teacher_own"
      ON public.class_schedule
      FOR UPDATE
      USING (public.teacher_owns_classroom(classroom_id))
      WITH CHECK (public.teacher_owns_classroom(classroom_id));

    CREATE POLICY "class_schedule_delete_teacher_own"
      ON public.class_schedule
      FOR DELETE
      USING (public.teacher_owns_classroom(classroom_id));
  END IF;
END $$;

-- ============================================================================
-- 5. public.submissions: запрет клиентского INSERT/DELETE; ученик только читает
--    свои ответы; учитель видит и обновляет только работы учеников СВОИХ классов
-- ============================================================================
DO $$
DECLARE
  pol record;
BEGIN
  IF to_regclass('public.submissions') IS NOT NULL THEN
    ALTER TABLE public.submissions ENABLE ROW LEVEL SECURITY;

    FOR pol IN
      SELECT policyname
      FROM pg_policies
      WHERE schemaname = 'public' AND tablename = 'submissions'
    LOOP
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.submissions', pol.policyname);
    END LOOP;

    CREATE POLICY "submissions_select_own_or_teacher"
      ON public.submissions
      FOR SELECT
      USING (
        auth.uid() = student_id
        OR public.teacher_owns_student(student_id)
      );

    CREATE POLICY "submissions_update_teacher_own_students"
      ON public.submissions
      FOR UPDATE
      USING (public.teacher_owns_student(student_id))
      WITH CHECK (public.teacher_owns_student(student_id));
  END IF;
END $$;

-- ============================================================================
-- 6. public.exam_attempts и public.rate_limits
-- ============================================================================
DO $$
DECLARE
  pol record;
BEGIN
  IF to_regclass('public.exam_attempts') IS NOT NULL THEN
    ALTER TABLE public.exam_attempts ENABLE ROW LEVEL SECURITY;

    FOR pol IN
      SELECT policyname
      FROM pg_policies
      WHERE schemaname = 'public' AND tablename = 'exam_attempts'
    LOOP
      EXECUTE format(
        'DROP POLICY IF EXISTS %I ON public.exam_attempts',
        pol.policyname
      );
    END LOOP;

    CREATE POLICY "exam_attempts_select_own_or_teacher"
      ON public.exam_attempts
      FOR SELECT
      USING (
        auth.uid() = student_id
        OR public.teacher_owns_student(student_id)
      );
  END IF;

  IF to_regclass('public.rate_limits') IS NOT NULL THEN
    ALTER TABLE public.rate_limits ENABLE ROW LEVEL SECURITY;

    FOR pol IN
      SELECT policyname
      FROM pg_policies
      WHERE schemaname = 'public' AND tablename = 'rate_limits'
    LOOP
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.rate_limits', pol.policyname);
    END LOOP;
  END IF;
END $$;

-- ============================================================================
-- 7. public.homework_tasks: скрыть задания СОР/СОЧ до старта exam_attempts
--    Сохраняем учительские политики INSERT/UPDATE/DELETE, заменяем только SELECT.
-- ============================================================================
DO $$
DECLARE
  pol record;
BEGIN
  IF to_regclass('public.homework_tasks') IS NOT NULL THEN
    ALTER TABLE public.homework_tasks ENABLE ROW LEVEL SECURITY;

    FOR pol IN
      SELECT policyname
      FROM pg_policies
      WHERE schemaname = 'public'
        AND tablename = 'homework_tasks'
        AND cmd = 'SELECT'
    LOOP
      EXECUTE format(
        'DROP POLICY IF EXISTS %I ON public.homework_tasks',
        pol.policyname
      );
    END LOOP;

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
              OR public.is_current_user_teacher()
              OR EXISTS (
                SELECT 1
                FROM public.exam_attempts ea
                WHERE ea.topic_id = t.id
                  AND ea.student_id = auth.uid()
              )
            )
        )
      );
  END IF;
END $$;

-- ============================================================================
-- 8. public.student_cosmetics, public.topic_progress, public.lesson_fo_scores,
--    public.lesson_reflections (изоляция учителей + защита от прямой записи)
-- ============================================================================
DO $$
DECLARE
  pol record;
BEGIN
  IF to_regclass('public.student_cosmetics') IS NOT NULL THEN
    ALTER TABLE public.student_cosmetics ENABLE ROW LEVEL SECURITY;

    FOR pol IN
      SELECT policyname
      FROM pg_policies
      WHERE schemaname = 'public' AND tablename = 'student_cosmetics'
    LOOP
      EXECUTE format(
        'DROP POLICY IF EXISTS %I ON public.student_cosmetics',
        pol.policyname
      );
    END LOOP;

    CREATE POLICY "student_cosmetics_own_select"
      ON public.student_cosmetics
      FOR SELECT
      USING (auth.uid() = student_id);
  END IF;

  IF to_regclass('public.topic_progress') IS NOT NULL THEN
    ALTER TABLE public.topic_progress ENABLE ROW LEVEL SECURITY;

    FOR pol IN
      SELECT policyname
      FROM pg_policies
      WHERE schemaname = 'public' AND tablename = 'topic_progress'
    LOOP
      EXECUTE format(
        'DROP POLICY IF EXISTS %I ON public.topic_progress',
        pol.policyname
      );
    END LOOP;

    CREATE POLICY "topic_progress_select_own_or_teacher"
      ON public.topic_progress
      FOR SELECT
      USING (
        auth.uid() = student_id
        OR public.teacher_owns_student(student_id)
      );

    CREATE POLICY "topic_progress_insert_own"
      ON public.topic_progress
      FOR INSERT
      WITH CHECK (auth.uid() = student_id);

    CREATE POLICY "topic_progress_update_own"
      ON public.topic_progress
      FOR UPDATE
      USING (auth.uid() = student_id)
      WITH CHECK (auth.uid() = student_id);
  END IF;

  IF to_regclass('public.lesson_fo_scores') IS NOT NULL THEN
    ALTER TABLE public.lesson_fo_scores ENABLE ROW LEVEL SECURITY;

    FOR pol IN
      SELECT policyname
      FROM pg_policies
      WHERE schemaname = 'public' AND tablename = 'lesson_fo_scores'
    LOOP
      EXECUTE format(
        'DROP POLICY IF EXISTS %I ON public.lesson_fo_scores',
        pol.policyname
      );
    END LOOP;

    CREATE POLICY "lesson_fo_scores_select_own_or_teacher"
      ON public.lesson_fo_scores
      FOR SELECT
      USING (
        auth.uid() = student_id
        OR public.teacher_owns_classroom(classroom_id)
      );

    CREATE POLICY "lesson_fo_scores_insert_teacher_own"
      ON public.lesson_fo_scores
      FOR INSERT
      WITH CHECK (public.teacher_owns_classroom(classroom_id));

    CREATE POLICY "lesson_fo_scores_update_teacher_own"
      ON public.lesson_fo_scores
      FOR UPDATE
      USING (public.teacher_owns_classroom(classroom_id))
      WITH CHECK (public.teacher_owns_classroom(classroom_id));

    CREATE POLICY "lesson_fo_scores_delete_teacher_own"
      ON public.lesson_fo_scores
      FOR DELETE
      USING (public.teacher_owns_classroom(classroom_id));
  END IF;

  IF to_regclass('public.lesson_reflections') IS NOT NULL THEN
    ALTER TABLE public.lesson_reflections ENABLE ROW LEVEL SECURITY;

    FOR pol IN
      SELECT policyname
      FROM pg_policies
      WHERE schemaname = 'public' AND tablename = 'lesson_reflections'
    LOOP
      EXECUTE format(
        'DROP POLICY IF EXISTS %I ON public.lesson_reflections',
        pol.policyname
      );
    END LOOP;

    CREATE POLICY "lesson_reflections_insert_own"
      ON public.lesson_reflections
      FOR INSERT
      WITH CHECK (auth.uid() = student_id);

    CREATE POLICY "lesson_reflections_select_own_or_teacher"
      ON public.lesson_reflections
      FOR SELECT
      USING (
        auth.uid() = student_id
        OR public.teacher_owns_classroom(classroom_id)
      );
  END IF;
END $$;

-- ============================================================================
-- 9. Идемпотентная синхронизация sim_type и чистка тестовой мусорной записи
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

DELETE FROM public.topics
WHERE quarter = 4
  AND order_index = 1
  AND section = '131'
  AND title = '121';

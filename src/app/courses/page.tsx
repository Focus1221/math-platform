import { Suspense } from 'react';
import { connection } from 'next/server';
import { createServerSupabase } from '@/lib/supabase/server';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { getLocalDateISO } from '@/lib/format/cleanTopic';
import CourseListClient, {
  type MapTopicItem,
} from '@/components/courses/CourseListClient';
import type { Course, Profile } from '@/types/db';

interface RawTopicRow {
  id: string;
  course_id: string;
  order_index: number;
  quarter: number;
  section: string;
  title: string;
  value_example: string | null;
  is_assessment: boolean | null;
  sim_type: string | null;
}

interface RawTaskRow {
  id: string;
  topic_id: string;
}

interface RawProgressRow {
  topic_id: string;
  completed: boolean | null;
  sim_correct_count: number | null;
}

interface RawSubmissionRow {
  task_id: string;
  is_correct: boolean | null;
  status: string;
}

interface RawScheduleRow {
  topic_id: string;
  lesson_date: string;
}

interface RawStarRow {
  topic_id: string;
  slides_done: boolean | null;
  practice_done: boolean | null;
  practice_solved: number | null;
  homework_done: boolean | null;
}

const PAGE_SIZE = 1000;

async function fetchAllPages<T>(
  fetchPage: (from: number, to: number) => PromiseLike<{ data: T[] | null }>
): Promise<T[]> {
  const all: T[] = [];
  let from = 0;

  while (true) {
    const { data } = await fetchPage(from, from + PAGE_SIZE - 1);
    const batch = data || [];
    all.push(...batch);
    if (batch.length < PAGE_SIZE) break;
    from += PAGE_SIZE;
  }

  return all;
}

async function CoursesContent() {
  await connection();
  const supabase = await createServerSupabase();
  const todayIso = getLocalDateISO(0);
  const tomorrowIso = getLocalDateISO(1);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  let profile: Profile | null = null;
  if (user) {
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single();
    profile = data as Profile | null;
  }

  const admin = createAdminSupabase();

  const [{ data: coursesData }, rawTopics, tasksData] = await Promise.all([
    supabase
      .from('courses')
      .select('*')
      .order('grade_number', { ascending: true }),
    fetchAllPages<RawTopicRow>((from, to) =>
      supabase
        .from('topics')
        .select(
          'id, course_id, order_index, quarter, section, title, value_example, is_assessment, sim_type'
        )
        .order('order_index', { ascending: true })
        .order('id', { ascending: true })
        .range(from, to)
    ),
    fetchAllPages<RawTaskRow>((from, to) =>
      admin
        .from('homework_tasks')
        .select('id, topic_id')
        .order('id', { ascending: true })
        .range(from, to)
    ),
  ]);

  const courses = (coursesData as Course[]) || [];
  const visibleTopicIds = new Set(rawTopics.map((t) => t.id));
  const assessmentTopicIds = new Set(
    rawTopics.filter((t) => Boolean(t.is_assessment)).map((t) => t.id)
  );

  // Сколько заданий ДЗ прикреплено к каждой видимой теме (условия клиенту не передаются)
  const tasksByTopic = new Map<string, string[]>();
  const taskToTopic = new Map<string, string>();
  for (const t of tasksData) {
    if (!visibleTopicIds.has(t.topic_id)) continue;
    taskToTopic.set(t.id, t.topic_id);
    const list = tasksByTopic.get(t.topic_id) || [];
    list.push(t.id);
    tasksByTopic.set(t.topic_id, list);
  }

  // Прогресс, звёзды, сданные ДЗ и расписание пользователя
  const progressMap = new Map<
    string,
    { completed: boolean; simSolved: number }
  >();
  const starsMap = new Map<
    string,
    {
      slidesDone: boolean;
      practiceDone: boolean;
      practiceSolved: number;
      homeworkDone: boolean;
    }
  >();
  const doneTaskIds = new Set<string>();
  const scheduleBadgeMap = new Map<string, 'today' | 'tomorrow'>();

  if (user) {
    const isTeacher = profile?.role === 'teacher';

    const loadScheduleRows = async (): Promise<RawScheduleRow[]> => {
      if (isTeacher) {
        const { data: clsRows } = await supabase
          .from('classrooms')
          .select('id')
          .eq('teacher_id', user.id);

        const ownedClassIds = (clsRows || []).map((c) => c.id);
        if (ownedClassIds.length === 0) return [];

        return fetchAllPages<RawScheduleRow>((from, to) =>
          supabase
            .from('class_schedule')
            .select('topic_id, lesson_date')
            .in('classroom_id', ownedClassIds)
            .order('topic_id', { ascending: true })
            .order('lesson_date', { ascending: true })
            .range(from, to)
        );
      }

      if (profile?.classroom_id) {
        return fetchAllPages<RawScheduleRow>((from, to) =>
          supabase
            .from('class_schedule')
            .select('topic_id, lesson_date')
            .eq('classroom_id', profile.classroom_id)
            .order('topic_id', { ascending: true })
            .order('lesson_date', { ascending: true })
            .range(from, to)
        );
      }

      return [];
    };

    const [progRows, subRows, schRows, starRows] = await Promise.all([
      fetchAllPages<RawProgressRow>((from, to) =>
        supabase
          .from('topic_progress')
          .select('topic_id, completed, sim_correct_count')
          .eq('student_id', user.id)
          .order('topic_id', { ascending: true })
          .range(from, to)
      ),
      fetchAllPages<RawSubmissionRow>((from, to) =>
        supabase
          .from('submissions')
          .select('task_id, is_correct, status')
          .eq('student_id', user.id)
          .order('task_id', { ascending: true })
          .range(from, to)
      ),
      loadScheduleRows(),
      fetchAllPages<RawStarRow>((from, to) =>
        admin
          .from('lesson_stars')
          .select(
            'topic_id, slides_done, practice_done, practice_solved, homework_done'
          )
          .eq('user_id', user.id)
          .order('topic_id', { ascending: true })
          .range(from, to)
      ),
    ]);

    for (const p of progRows) {
      progressMap.set(p.topic_id, {
        completed: Boolean(p.completed),
        simSolved: Number(p.sim_correct_count || 0),
      });
    }

    for (const st of starRows) {
      starsMap.set(String(st.topic_id), {
        slidesDone: Boolean(st.slides_done),
        practiceDone: Boolean(st.practice_done),
        practiceSolved: Number(st.practice_solved || 0),
        homeworkDone: Boolean(st.homework_done),
      });
    }

    for (const s of subRows) {
      const topicId = taskToTopic.get(s.task_id);
      const isAssessmentTask = Boolean(
        topicId && assessmentTopicIds.has(topicId)
      );
      const isDone = isAssessmentTask
        ? s.status === 'checked' ||
          s.status === 'pending_review' ||
          s.status === 'graded'
        : s.is_correct === true ||
          s.status === 'pending_review' ||
          s.status === 'graded';

      if (isDone) {
        doneTaskIds.add(s.task_id);
      }
    }

    for (const sch of schRows) {
      if (sch.lesson_date === todayIso) {
        scheduleBadgeMap.set(sch.topic_id, 'today');
      } else if (
        sch.lesson_date === tomorrowIso &&
        scheduleBadgeMap.get(sch.topic_id) !== 'today'
      ) {
        scheduleBadgeMap.set(sch.topic_id, 'tomorrow');
      }
    }
  }

  const mapTopics: MapTopicItem[] = rawTopics.map((t) => {
    const prog = progressMap.get(t.id);
    const star = starsMap.get(t.id);
    const topicTaskIds = tasksByTopic.get(t.id) || [];
    const doneTasks = topicTaskIds.filter((id) => doneTaskIds.has(id)).length;

    return {
      id: t.id,
      course_id: t.course_id,
      order_index: t.order_index,
      quarter: t.quarter,
      section: t.section,
      title: t.title,
      value_example: t.value_example || '',
      is_assessment: Boolean(t.is_assessment),
      sim_type: t.sim_type || 'arithmetic',
      completed: Boolean(prog?.completed),
      simSolved: Math.max(prog?.simSolved || 0, star?.practiceSolved || 0),
      hwTotal: topicTaskIds.length,
      hwDone: doneTasks,
      slidesDone: Boolean(star?.slidesDone),
      practiceDone: Boolean(star?.practiceDone),
      homeworkDone: Boolean(star?.homeworkDone),
      scheduleBadge: scheduleBadgeMap.get(t.id) || null,
    };
  });

  return (
    <CourseListClient
      initialCourses={courses}
      initialTopics={mapTopics}
      profile={profile}
    />
  );
}

export default function CoursesPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-sm font-semibold text-slate-500">
          Открываем карту знаний...
        </div>
      }
    >
      <CoursesContent />
    </Suspense>
  );
}
import { Suspense } from 'react';
import { connection } from 'next/server';
import { createServerSupabase } from '@/lib/supabase/server';
import { getLocalDateISO } from '@/lib/format/cleanTopic';
import TodayClient, {
  type RecentGradedCard,
  type TodayScheduleCard,
  type WeakTopicCard,
} from '@/components/today/TodayClient';
import type { Course, Profile } from '@/types/db';

async function TodayContent() {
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

  const { data: coursesData } = await supabase
    .from('courses')
    .select('*')
    .order('grade_number', { ascending: true });
  const courses = (coursesData as Course[]) || [];

  const isTeacher = profile?.role === 'teacher';
  let studentClassroom: { id: string; name: string; join_code: string } | null = null;
  let teacherClassrooms: { id: string; name: string; join_code: string }[] = [];

  if (isTeacher && user) {
    const { data } = await supabase
      .from('classrooms')
      .select('id, name, join_code')
      .eq('teacher_id', user.id)
      .order('name');
    teacherClassrooms = data || [];
  } else if (profile?.classroom_id) {
    const { data } = await supabase
      .from('classrooms')
      .select('id, name, join_code')
      .eq('id', profile.classroom_id)
      .maybeSingle();
    studentClassroom = data || null;
  }

  // Загружаем прогресс пользователя
  let completedTopics = 0;
  let simSolved = 0;
  let bestStreak = 0;
  const completedSet = new Set<string>();

  if (user) {
    const { data: progRows } = await supabase
      .from('topic_progress')
      .select('topic_id, completed, sim_correct_count, sim_streak')
      .eq('student_id', user.id);

    for (const p of progRows || []) {
      if (p.completed) {
        completedTopics++;
        completedSet.add(p.topic_id);
      }
      simSolved += Number(p.sim_correct_count || 0);
      bestStreak = Math.max(bestStreak, Number(p.sim_streak || 0));
    }
  }

  // Загружаем расписание класса (или собственных классов учителя)
  let rawSchedules: {
    id: string;
    classroom_id: string;
    topic_id: string;
    lesson_date: string;
    hw_due_date: string | null;
    note: string;
  }[] = [];

  if (isTeacher) {
    const ownedClassIds = teacherClassrooms.map((c) => c.id);
    if (ownedClassIds.length > 0) {
      const { data } = await supabase
        .from('class_schedule')
        .select('id, classroom_id, topic_id, lesson_date, hw_due_date, note')
        .in('classroom_id', ownedClassIds)
        .order('lesson_date', { ascending: true });
      rawSchedules = data || [];
    }
  } else if (profile?.classroom_id) {
    const { data } = await supabase
      .from('class_schedule')
      .select('id, classroom_id, topic_id, lesson_date, hw_due_date, note')
      .eq('classroom_id', profile.classroom_id)
      .order('lesson_date', { ascending: true });
    rawSchedules = data || [];
  }

  const scheduleTopicIds = Array.from(new Set(rawSchedules.map((r) => r.topic_id)));
  const courseMap = new Map(courses.map((c) => [c.id, c]));
  const classNameMap = new Map<string, string>();
  if (studentClassroom) classNameMap.set(studentClassroom.id, studentClassroom.name);
  teacherClassrooms.forEach((c) => classNameMap.set(c.id, c.name));

  const topicMap = new Map<
    string,
    {
      id: string;
      course_id: string;
      order_index: number;
      title: string;
      section: string;
      value_example: string;
      is_assessment: boolean;
    }
  >();

  const topicTasksMap = new Map<
    string,
    { id: string; points: number; type: string }[]
  >();
  const userSubMap = new Map<
    string,
    { score: number; status: string; is_correct: boolean | null }
  >();

  if (scheduleTopicIds.length > 0) {
    const [{ data: topicRows }, { data: taskRows }] = await Promise.all([
      supabase
        .from('topics')
        .select('id, course_id, order_index, title, section, value_example, is_assessment')
        .in('id', scheduleTopicIds),
      supabase
        .from('homework_tasks')
        .select('id, topic_id, points, type')
        .in('topic_id', scheduleTopicIds),
    ]);

    for (const t of topicRows || []) {
      topicMap.set(t.id, t);
    }

    const allTaskIds: string[] = [];
    for (const task of taskRows || []) {
      allTaskIds.push(task.id);
      const list = topicTasksMap.get(task.topic_id) || [];
      list.push({
        id: task.id,
        points: Number(task.points || 0),
        type: String(task.type || 'input'),
      });
      topicTasksMap.set(task.topic_id, list);
    }

    if (user && allTaskIds.length > 0) {
      const { data: subRows } = await supabase
        .from('submissions')
        .select('task_id, score, status, is_correct')
        .eq('student_id', user.id)
        .in('task_id', allTaskIds);

      for (const s of subRows || []) {
        userSubMap.set(s.task_id, {
          score: Number(s.score || 0),
          status: s.status,
          is_correct: typeof s.is_correct === 'boolean' ? s.is_correct : null,
        });
      }
    }
  }

  const schedules: TodayScheduleCard[] = [];
  for (const row of rawSchedules) {
    const topic = topicMap.get(row.topic_id);
    if (!topic) continue;
    const course = courseMap.get(topic.course_id);
    if (!course) continue;

    const tasks = topicTasksMap.get(topic.id) || [];
    let doneTasks = 0;
    let earnedPoints = 0;
    let maxPoints = 0;

    for (const task of tasks) {
      maxPoints += task.points;
      const sub = userSubMap.get(task.id);
      if (!sub) continue;

      earnedPoints += sub.score;

      const isDone = topic.is_assessment
        ? sub.status === 'checked' ||
          sub.status === 'pending_review' ||
          sub.status === 'graded'
        : task.type === 'open'
          ? sub.status === 'pending_review' || sub.status === 'graded'
          : sub.is_correct === true;

      if (isDone) doneTasks++;
    }

    schedules.push({
      id: row.id,
      classroomId: row.classroom_id,
      classroomName: classNameMap.get(row.classroom_id) || '',
      topicId: topic.id,
      topicOrder: topic.order_index,
      topicTitle: topic.title,
      topicSection: topic.section,
      topicValueExample: topic.value_example || '',
      isAssessment: Boolean(topic.is_assessment),
      courseSlug: course.slug,
      courseTitle: course.title,
      lessonDate: row.lesson_date,
      hwDueDate: row.hw_due_date,
      note: row.note || '',
      totalTasks: tasks.length,
      doneTasks,
      earnedPoints,
      maxPoints,
      isCompleted: completedSet.has(topic.id),
    });
  }

  // Недавно проверенные учителем работы (для ученика)
  const recentGraded: RecentGradedCard[] = [];
  const weakTopics: WeakTopicCard[] = [];

  if (user && !isTeacher) {
    const [{ data: gradedRows }, { data: recentSubs }] = await Promise.all([
      supabase
        .from('submissions')
        .select('id, task_id, score, teacher_comment')
        .eq('student_id', user.id)
        .eq('status', 'graded')
        .order('updated_at', { ascending: false })
        .limit(4),
      supabase
        .from('submissions')
        .select('task_id, score, is_correct, status')
        .eq('student_id', user.id)
        .in('status', ['checked', 'graded'])
        .order('updated_at', { ascending: false })
        .limit(40),
    ]);

    const allSubTaskIds = Array.from(
      new Set([
        ...(gradedRows || []).map((g) => g.task_id),
        ...(recentSubs || []).map((s) => s.task_id),
      ])
    );

    if (allSubTaskIds.length > 0) {
      const { data: gTasks } = await supabase
        .from('homework_tasks')
        .select('id, topic_id, points')
        .in('id', allSubTaskIds);

      const gTopicIds = Array.from(new Set((gTasks || []).map((t) => t.topic_id)));
      const { data: gTopics } = gTopicIds.length
        ? await supabase
            .from('topics')
            .select('id, order_index, title, section, course_id, is_assessment')
            .in('id', gTopicIds)
        : { data: [] };

      const gTaskMap = new Map((gTasks || []).map((t) => [t.id, t]));
      const gTopicMap = new Map((gTopics || []).map((t) => [t.id, t]));

      for (const g of gradedRows || []) {
        const task = gTaskMap.get(g.task_id);
        const topic = task ? gTopicMap.get(task.topic_id) : null;
        const course = topic ? courseMap.get(topic.course_id) : null;
        if (!task || !topic || !course) continue;
        recentGraded.push({
          id: g.id,
          topicId: topic.id,
          topicTitle: topic.title,
          courseSlug: course.slug,
          score: Number(g.score || 0),
          maxPoints: Number(task.points || 2),
          teacherComment: g.teacher_comment || '',
        });
      }

      // Собираем темы с ошибками для блока «Работа над ошибками»
      const mistakeCountByTopic = new Map<string, number>();
      for (const s of recentSubs || []) {
        const task = gTaskMap.get(s.task_id);
        if (!task) continue;
        const maxPts = Number(task.points || 1);
        const isMistake =
          s.is_correct === false ||
          (s.status === 'graded' && Number(s.score || 0) < maxPts);
        if (!isMistake) continue;
        mistakeCountByTopic.set(
          task.topic_id,
          (mistakeCountByTopic.get(task.topic_id) || 0) + 1
        );
      }

      const sortedWeak = Array.from(mistakeCountByTopic.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3);

      for (const [tId, count] of sortedWeak) {
        const topic = gTopicMap.get(tId);
        const course = topic ? courseMap.get(topic.course_id) : null;
        if (!topic || !course) continue;
        weakTopics.push({
          topicId: topic.id,
          topicOrder: Number(topic.order_index || 1),
          topicTitle: topic.title,
          topicSection: topic.section || '',
          courseSlug: course.slug,
          mistakeCount: count,
          isAssessment: Boolean(topic.is_assessment),
        });
      }
    }
  }

  return (
    <TodayClient
      profile={profile}
      studentClassroom={studentClassroom}
      teacherClassrooms={teacherClassrooms}
      schedules={schedules}
      recentGraded={recentGraded}
      weakTopics={weakTopics}
      courses={courses}
      stats={{ completedTopics, simSolved, bestStreak }}
      todayIso={todayIso}
      tomorrowIso={tomorrowIso}
    />
  );
}

export default function TodayPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-sm font-semibold text-slate-500">
          Загружаем твой день...
        </div>
      }
    >
      <TodayContent />
    </Suspense>
  );
}
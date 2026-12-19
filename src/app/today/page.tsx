import { Suspense } from 'react';
import { connection } from 'next/server';
import { createServerSupabase } from '@/lib/supabase/server';
import { getLocalDateISO } from '@/lib/format/cleanTopic';
import TodayClient, {
  type ClassCommunityData,
  type RecentFoCard,
  type RecentGradedCard,
  type TodayScheduleCard,
} from '@/components/today/TodayClient';
import { getRubricMaxTotal, sanitizeKspRubric } from '@/lib/ksp/rubric';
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
  if (user && !isTeacher) {
    const { data: gradedRows } = await supabase
      .from('submissions')
      .select('id, task_id, score, teacher_comment')
      .eq('student_id', user.id)
      .eq('status', 'graded')
      .order('updated_at', { ascending: false })
      .limit(4);

    if (gradedRows && gradedRows.length > 0) {
      const gradedTaskIds = gradedRows.map((g) => g.task_id);
      const { data: gTasks } = await supabase
        .from('homework_tasks')
        .select('id, topic_id, points')
        .in('id', gradedTaskIds);

      const gTopicIds = Array.from(new Set((gTasks || []).map((t) => t.topic_id)));
      const { data: gTopics } = gTopicIds.length
        ? await supabase
            .from('topics')
            .select('id, title, course_id')
            .in('id', gTopicIds)
        : { data: [] };

      const gTaskMap = new Map((gTasks || []).map((t) => [t.id, t]));
      const gTopicMap = new Map((gTopics || []).map((t) => [t.id, t]));

      for (const g of gradedRows) {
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
    }
  }

  // Недавно выставленные баллы ФО на уроках (для ученика)
  const recentFoScores: RecentFoCard[] = [];
  if (user && !isTeacher) {
    try {
      const { createAdminSupabase } = await import('@/lib/supabase/admin');
      const admin = createAdminSupabase();
      const { data: foRows } = await admin
        .from('lesson_fo_scores')
        .select('id, topic_id, total_score, is_absent, comment, updated_at')
        .eq('student_id', user.id)
        .order('updated_at', { ascending: false })
        .limit(6);

      if (foRows && foRows.length > 0) {
        const foTopicIds = Array.from(new Set(foRows.map((r) => String(r.topic_id))));
        const { data: foTopics } = await admin
          .from('topics')
          .select('id, title, order_index, course_id, ksp_rubric')
          .in('id', foTopicIds);

        const foTopicMap = new Map(
          (foTopics || []).map((t) => [String(t.id), t])
        );

        for (const r of foRows) {
          const t = foTopicMap.get(String(r.topic_id));
          const c = t ? courseMap.get(String(t.course_id)) : null;
          if (!t || !c) continue;
          const rubric = sanitizeKspRubric(t.ksp_rubric);
          recentFoScores.push({
            id: String(r.id || `${r.topic_id}`),
            topicId: String(t.id),
            topicOrder: Number(t.order_index || 0),
            topicTitle: String(t.title || ''),
            courseSlug: c.slug,
            totalScore: Number(r.total_score || 0),
            maxTotal: rubric ? getRubricMaxTotal(rubric) : 10,
            isAbsent: Boolean(r.is_absent),
            comment: String(r.comment || ''),
            updatedAt: String(r.updated_at || ''),
          });
        }
      }
    } catch (err) {
      console.warn('TodayPage FO fetch skipped:', err);
    }
  }

  // Командная цель класса и мягкий Топ-5 (для ученика в классе)
  let classCommunity: ClassCommunityData | null = null;
  if (user && !isTeacher && profile?.classroom_id) {
    try {
      const { createAdminSupabase } = await import('@/lib/supabase/admin');
      const admin = createAdminSupabase();
      const { data: mates } = await admin
        .from('profiles')
        .select('id, full_name, xp, streak_days')
        .eq('classroom_id', profile.classroom_id)
        .eq('role', 'student');

      if (mates && mates.length > 0) {
        const mateIds = mates.map((m) => String(m.id));
        const { data: mateProgress } = await admin
          .from('topic_progress')
          .select('sim_correct_count')
          .in('student_id', mateIds);

        const totalSolved = (mateProgress || []).reduce(
          (acc, row) => acc + Number(row.sim_correct_count || 0),
          0
        );

        const baseGoal = Math.max(150, mates.length * 25);
        const goalTarget =
          totalSolved >= baseGoal
            ? Math.ceil((totalSolved + 50) / 100) * 100
            : baseGoal;

        const formatSoftName = (raw: string | null) => {
          const parts = String(raw || 'Ученик').trim().split(/\s+/);
          if (parts.length >= 2) {
            return `${parts[0]} ${parts[1][0]}.`;
          }
          return parts[0] || 'Ученик';
        };

        const top5 = [...mates]
          .sort((a, b) => Number(b.xp || 0) - Number(a.xp || 0))
          .slice(0, 5)
          .map((m) => ({
            displayName: formatSoftName(m.full_name),
            xp: Number(m.xp || 0),
            streakDays: Number(m.streak_days || 0),
            isMe: String(m.id) === user.id,
          }));

        classCommunity = {
          classroomName: studentClassroom?.name || 'Наш класс',
          studentCount: mates.length,
          totalSolved,
          goalTarget,
          top5,
        };
      }
    } catch (err) {
      console.warn('TodayPage classCommunity fetch skipped:', err);
    }
  }

  return (
    <TodayClient
      profile={profile}
      studentClassroom={studentClassroom}
      teacherClassrooms={teacherClassrooms}
      schedules={schedules}
      recentGraded={recentGraded}
      recentFoScores={recentFoScores}
      classCommunity={classCommunity}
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
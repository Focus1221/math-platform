import { Suspense } from 'react';
import { connection } from 'next/server';
import Link from 'next/link';
import { createServerSupabase } from '@/lib/supabase/server';
import { createAdminSupabase } from '@/lib/supabase/admin';
import JournalClient, {
  type ClassroomRow,
  type JournalCourse,
  type JournalTopic,
  type ProgressEntry,
  type StudentRow,
  type TopicScoreEntry,
} from '@/components/teacher/JournalClient';

type AdminClient = ReturnType<typeof createAdminSupabase>;
type EmailMap = Map<string, string>;

interface RawStudentProfile {
  id: string;
  full_name: string | null;
  classroom_id: string | null;
}

interface RawAccessCard {
  student_id: string;
  login_username: string;
  pin_code: string;
}

interface RawTaskRow {
  id: string;
  topic_id: string;
  points: number | null;
}

interface RawSubmissionRow {
  id: string;
  student_id: string;
  task_id: string;
  score: number | null;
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

async function fetchAllAuthEmails(admin: AdminClient): Promise<EmailMap> {
  const emailMap: EmailMap = new Map();
  let page = 1;

  while (true) {
    const { data } = await admin.auth.admin.listUsers({
      page,
      perPage: PAGE_SIZE,
    });
    const users = data?.users || [];
    for (const u of users) {
      if (u.email) emailMap.set(u.id, u.email);
    }
    if (users.length < PAGE_SIZE) break;
    page++;
  }

  return emailMap;
}

async function JournalContent({
  searchParams,
}: {
  searchParams: Promise<{ course?: string; quarter?: string }>;
}) {
  await connection();
  const { course: courseParam, quarter: quarterParam } = await searchParams;
  const supabase = await createServerSupabase();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="bg-white rounded-3xl border border-slate-200 p-8 text-center space-y-3">
          <h1 className="text-lg font-extrabold">Нужен вход в аккаунт</h1>
          <Link
            href="/login"
            className="inline-block px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-bold"
          >
            Войти
          </Link>
        </div>
      </div>
    );
  }

  const admin = createAdminSupabase();
  const { data: me } = await admin
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single();

  if (me?.role !== 'teacher') {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="bg-white rounded-3xl border border-rose-200 p-8 text-center space-y-3">
          <h1 className="text-lg font-extrabold">Доступ только для учителя</h1>
          <Link
            href="/courses"
            className="inline-block px-5 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold"
          >
            ← К курсам
          </Link>
        </div>
      </div>
    );
  }

  const [{ data: classRows }, { data: courseRows }] = await Promise.all([
    admin
      .from('classrooms')
      .select('id, name, join_code, grade_number')
      .eq('teacher_id', user.id)
      .order('name'),
    admin.from('courses').select('id, title, grade_number').order('grade_number'),
  ]);

  const classrooms = (classRows as ClassroomRow[] | null) || [];
  const ownedClassIds = classrooms.map((c) => c.id);
  const classroomOrFilter =
    ownedClassIds.length > 0
      ? `classroom_id.is.null,classroom_id.in.(${ownedClassIds.join(',')})`
      : null;

  const courses = (courseRows as JournalCourse[] | null) || [];
  const activeCourseId =
    courses.find((c) => c.id === courseParam)?.id || courses[0]?.id || '';
  const parsedQuarter = Number(quarterParam);
  const activeQuarter =
    parsedQuarter >= 1 && parsedQuarter <= 4 ? parsedQuarter : 1;

  const [studentProfiles, emailMap, cardRows, topicRes] = await Promise.all([
    fetchAllPages<RawStudentProfile>((from, to) => {
      const q = admin
        .from('profiles')
        .select('id, full_name, classroom_id')
        .eq('role', 'student');
      const filtered = classroomOrFilter
        ? q.or(classroomOrFilter)
        : q.is('classroom_id', null);
      return filtered.order('full_name').order('id').range(from, to);
    }),
    fetchAllAuthEmails(admin),
    fetchAllPages<RawAccessCard>((from, to) => {
      const q = admin
        .from('student_access_cards')
        .select('student_id, login_username, pin_code');
      const filtered = classroomOrFilter
        ? q.or(classroomOrFilter)
        : q.is('classroom_id', null);
      return filtered.order('student_id').range(from, to);
    }),
    activeCourseId
      ? admin
          .from('topics')
          .select('id, course_id, order_index, quarter, title, is_assessment')
          .eq('course_id', activeCourseId)
          .eq('quarter', activeQuarter)
          .order('order_index')
      : Promise.resolve({ data: [] }),
  ]);

  const quarterTopics = topicRes.data || [];
  const topicIds = quarterTopics.map((t) => t.id);
  const allowedStudentIds = new Set(studentProfiles.map((p) => p.id));

  const [taskRows, rawProgressRows] = await Promise.all([
    topicIds.length > 0
      ? fetchAllPages<RawTaskRow>((from, to) =>
          admin
            .from('homework_tasks')
            .select('id, topic_id, points')
            .in('topic_id', topicIds)
            .order('id')
            .range(from, to)
        )
      : Promise.resolve([]),
    topicIds.length > 0 && allowedStudentIds.size > 0
      ? fetchAllPages<ProgressEntry>((from, to) =>
          admin
            .from('topic_progress')
            .select('student_id, topic_id, completed, sim_correct_count')
            .in('topic_id', topicIds)
            .order('student_id')
            .order('topic_id')
            .range(from, to)
        )
      : Promise.resolve([]),
  ]);

  const taskIds = taskRows.map((t) => t.id);
  const rawSubmissionRows =
    taskIds.length > 0 && allowedStudentIds.size > 0
      ? await fetchAllPages<RawSubmissionRow>((from, to) =>
          admin
            .from('submissions')
            .select('id, student_id, task_id, score')
            .in('task_id', taskIds)
            .order('id')
            .range(from, to)
        )
      : [];

  const progressRows = rawProgressRows.filter((p) =>
    allowedStudentIds.has(p.student_id)
  );
  const submissionRows = rawSubmissionRows.filter((s) =>
    allowedStudentIds.has(s.student_id)
  );

  const cardMap = new Map<string, { login_username: string; pin_code: string }>();
  for (const c of cardRows) {
    cardMap.set(c.student_id, {
      login_username: c.login_username,
      pin_code: c.pin_code,
    });
  }

  const students: StudentRow[] = studentProfiles.map((p) => {
    const card = cardMap.get(p.id);
    return {
      id: p.id,
      full_name: p.full_name || 'Ученик',
      email: emailMap.get(p.id) || '',
      classroom_id: p.classroom_id || null,
      login_username: card?.login_username || null,
      pin_code: card?.pin_code || null,
    };
  });

  const taskTopicMap = new Map<string, string>();
  const topicMaxPoints = new Map<string, number>();
  for (const task of taskRows) {
    taskTopicMap.set(task.id, task.topic_id);
    topicMaxPoints.set(
      task.topic_id,
      (topicMaxPoints.get(task.topic_id) || 0) + Number(task.points || 0)
    );
  }

  const topics: JournalTopic[] = quarterTopics.map((t) => ({
    ...t,
    maxPoints: topicMaxPoints.get(t.id) || 0,
  }));

  const topicScores: TopicScoreEntry[] = [];
  for (const sub of submissionRows) {
    const topicId = taskTopicMap.get(sub.task_id);
    if (topicId) {
      topicScores.push({
        student_id: sub.student_id,
        topic_id: topicId,
        score: Number(sub.score || 0),
      });
    }
  }

  return (
    <JournalClient
      initialClassrooms={classrooms}
      initialStudents={students}
      courses={courses}
      activeCourseId={activeCourseId}
      activeQuarter={activeQuarter}
      topics={topics}
      progressList={progressRows}
      topicScores={topicScores}
    />
  );
}

export default function TeacherJournalPage({
  searchParams,
}: {
  searchParams: Promise<{ course?: string; quarter?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-sm font-semibold text-slate-500">
          Загрузка журнала...
        </div>
      }
    >
      <JournalContent searchParams={searchParams} />
    </Suspense>
  );
}
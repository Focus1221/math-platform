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
import { getRubricMaxTotal, sanitizeKspRubric } from '@/lib/ksp/rubric';
import type { FoQuarterEntry } from '@/lib/ksp/quarterGrade';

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
  status: string;
}

const PAGE_SIZE = 1000;
const IN_CHUNK_SIZE = 150;
const EMAIL_BATCH_SIZE = 10;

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

async function fetchEmailsByStudentIds(
  admin: AdminClient,
  studentIds: string[]
): Promise<EmailMap> {
  const emailMap: EmailMap = new Map();

  for (let i = 0; i < studentIds.length; i += EMAIL_BATCH_SIZE) {
    const batch = studentIds.slice(i, i + EMAIL_BATCH_SIZE);
    const settled = await Promise.allSettled(
      batch.map((id) => admin.auth.admin.getUserById(id))
    );

    settled.forEach((res, idx) => {
      if (res.status === 'fulfilled' && res.value.data?.user?.email) {
        emailMap.set(batch[idx], res.value.data.user.email);
      }
    });
  }

  return emailMap;
}

async function fetchProgressForStudents(
  admin: AdminClient,
  topicIds: string[],
  studentIds: string[]
): Promise<ProgressEntry[]> {
  if (topicIds.length === 0 || studentIds.length === 0) return [];
  const all: ProgressEntry[] = [];

  for (let i = 0; i < studentIds.length; i += IN_CHUNK_SIZE) {
    const studentChunk = studentIds.slice(i, i + IN_CHUNK_SIZE);
    const rows = await fetchAllPages<ProgressEntry>((from, to) =>
      admin
        .from('topic_progress')
        .select('student_id, topic_id, completed, sim_correct_count')
        .in('topic_id', topicIds)
        .in('student_id', studentChunk)
        .order('student_id')
        .order('topic_id')
        .range(from, to)
    );
    all.push(...rows);
  }

  return all;
}

async function fetchSubmissionsForStudents(
  admin: AdminClient,
  taskIds: string[],
  studentIds: string[]
): Promise<RawSubmissionRow[]> {
  if (taskIds.length === 0 || studentIds.length === 0) return [];
  const all: RawSubmissionRow[] = [];

  for (let t = 0; t < taskIds.length; t += IN_CHUNK_SIZE) {
    const taskChunk = taskIds.slice(t, t + IN_CHUNK_SIZE);
    for (let s = 0; s < studentIds.length; s += IN_CHUNK_SIZE) {
      const studentChunk = studentIds.slice(s, s + IN_CHUNK_SIZE);
      const rows = await fetchAllPages<RawSubmissionRow>((from, to) =>
        admin
          .from('submissions')
          .select('id, student_id, task_id, score, status')
          .in('task_id', taskChunk)
          .in('student_id', studentChunk)
          .order('id')
          .range(from, to)
      );
      all.push(...rows);
    }
  }

  return all;
}

async function fetchFoScoresForStudents(
  admin: AdminClient,
  topicIds: string[],
  studentIds: string[]
): Promise<FoQuarterEntry[]> {
  if (topicIds.length === 0 || studentIds.length === 0) return [];
  const all: FoQuarterEntry[] = [];
  try {
    for (let i = 0; i < studentIds.length; i += IN_CHUNK_SIZE) {
      const studentChunk = studentIds.slice(i, i + IN_CHUNK_SIZE);
      const rows = await fetchAllPages<FoQuarterEntry>((from, to) =>
        admin
          .from('lesson_fo_scores')
          .select('student_id, topic_id, total_score, is_absent, group_no, comment')
          .in('topic_id', topicIds)
          .in('student_id', studentChunk)
          .order('student_id')
          .order('topic_id')
          .range(from, to)
      );
      all.push(...rows);
    }
  } catch (err) {
    console.warn('fetchFoScoresForStudents skipped:', err);
  }
  return all;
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

  const courses = (courseRows as JournalCourse[] | null) || [];
  const activeCourseId =
    courses.find((c) => c.id === courseParam)?.id || courses[0]?.id || '';
  const parsedQuarter = Number(quarterParam);
  const activeQuarter =
    parsedQuarter >= 1 && parsedQuarter <= 4 ? parsedQuarter : 1;

  const [studentProfiles, cardRows, topicRes] = await Promise.all([
    ownedClassIds.length > 0
      ? fetchAllPages<RawStudentProfile>((from, to) =>
          admin
            .from('profiles')
            .select('id, full_name, classroom_id')
            .eq('role', 'student')
            .in('classroom_id', ownedClassIds)
            .order('full_name')
            .order('id')
            .range(from, to)
        )
      : Promise.resolve([]),
    ownedClassIds.length > 0
      ? fetchAllPages<RawAccessCard>((from, to) =>
          admin
            .from('student_access_cards')
            .select('student_id, login_username, pin_code')
            .in('classroom_id', ownedClassIds)
            .order('student_id')
            .range(from, to)
        )
      : Promise.resolve([]),
    activeCourseId
      ? admin
          .from('topics')
          .select('id, course_id, order_index, quarter, title, is_assessment, sim_type, ksp_rubric')
          .eq('course_id', activeCourseId)
          .eq('quarter', activeQuarter)
          .order('order_index')
      : Promise.resolve({ data: [] }),
  ]);

  const cardMap = new Map<string, { login_username: string; pin_code: string }>();
  for (const c of cardRows) {
    cardMap.set(c.student_id, {
      login_username: c.login_username,
      pin_code: c.pin_code,
    });
  }

  // Запрашиваем email точечно только для учеников без PIN-карточек (без скана auth.users)
  const emailStudentIds = studentProfiles
    .filter((p) => !cardMap.has(p.id))
    .map((p) => p.id);

  const quarterTopics = topicRes.data || [];
  const topicIds = quarterTopics.map((t) => t.id);
  const ownedStudentIds = studentProfiles.map((p) => p.id);

  const [emailMap, taskRows, progressRows, foScoreRows] = await Promise.all([
    emailStudentIds.length > 0
      ? fetchEmailsByStudentIds(admin, emailStudentIds)
      : Promise.resolve<EmailMap>(new Map()),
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
    fetchProgressForStudents(admin, topicIds, ownedStudentIds),
    fetchFoScoresForStudents(admin, topicIds, ownedStudentIds),
  ]);

  const taskIds = taskRows.map((t) => t.id);
  const submissionRows = await fetchSubmissionsForStudents(
    admin,
    taskIds,
    ownedStudentIds
  );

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

  const topics: JournalTopic[] = quarterTopics.map((t) => {
    const rubric = sanitizeKspRubric((t as { ksp_rubric?: unknown }).ksp_rubric);
    return {
      id: t.id,
      course_id: t.course_id,
      order_index: t.order_index,
      quarter: t.quarter,
      title: t.title,
      is_assessment: Boolean(t.is_assessment),
      sim_type: String((t as { sim_type?: string | null }).sim_type || 'arithmetic'),
      maxPoints: topicMaxPoints.get(t.id) || 0,
      foMaxPoints: rubric ? getRubricMaxTotal(rubric) : 10,
    };
  });

  const topicScores: TopicScoreEntry[] = [];
  for (const sub of submissionRows) {
    const topicId = taskTopicMap.get(sub.task_id);
    if (topicId) {
      topicScores.push({
        student_id: sub.student_id,
        topic_id: topicId,
        score: Number(sub.score || 0),
        status: sub.status,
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
      foScores={foScoreRows}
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
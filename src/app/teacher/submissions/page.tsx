import { Suspense } from 'react';
import { connection } from 'next/server';
import Link from 'next/link';
import { createServerSupabase } from '@/lib/supabase/server';
import { createAdminSupabase } from '@/lib/supabase/admin';
import SubmissionsReviewClient, {
  type ReviewClassroom,
  type ReviewSubmissionItem,
} from '@/components/teacher/SubmissionsReviewClient';

interface RawSubmissionRow {
  id: string;
  student_id: string;
  task_id: string;
  answer_text: string | null;
  photo_path: string | null;
  status: string;
  score: number | null;
  teacher_comment: string | null;
  updated_at: string | null;
}

interface RawProfileRow {
  id: string;
  full_name: string | null;
  classroom_id: string | null;
}

interface RawTaskRow {
  id: string;
  topic_id: string;
  question_md: string | null;
  points: number | null;
  type: string;
}

interface RawTopicRow {
  id: string;
  title: string | null;
  order_index: number | null;
}

type AdminClient = ReturnType<typeof createAdminSupabase>;
type SignedUrlMap = Map<string, string>;

const PAGE_SIZE = 1000;
const IN_CHUNK_SIZE = 150;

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

async function fetchAllPendingForStudents(
  admin: AdminClient,
  studentIds: string[]
): Promise<RawSubmissionRow[]> {
  const all: RawSubmissionRow[] = [];

  for (let i = 0; i < studentIds.length; i += IN_CHUNK_SIZE) {
    const chunk = studentIds.slice(i, i + IN_CHUNK_SIZE);
    const rows = await fetchAllPages<RawSubmissionRow>((from, to) =>
      admin
        .from('submissions')
        .select(
          'id, student_id, task_id, answer_text, photo_path, status, score, teacher_comment, updated_at'
        )
        .eq('status', 'pending_review')
        .in('student_id', chunk)
        .order('updated_at', { ascending: false })
        .order('id', { ascending: false })
        .range(from, to)
    );
    all.push(...rows);
  }

  all.sort((a, b) => (b.updated_at || '').localeCompare(a.updated_at || ''));
  return all;
}

async function fetchRecentGradedForStudents(
  admin: AdminClient,
  studentIds: string[],
  limit = 100
): Promise<RawSubmissionRow[]> {
  const all: RawSubmissionRow[] = [];

  for (let i = 0; i < studentIds.length; i += IN_CHUNK_SIZE) {
    const chunk = studentIds.slice(i, i + IN_CHUNK_SIZE);
    const { data } = await admin
      .from('submissions')
      .select(
        'id, student_id, task_id, answer_text, photo_path, status, score, teacher_comment, updated_at'
      )
      .eq('status', 'graded')
      .in('student_id', chunk)
      .order('updated_at', { ascending: false })
      .limit(limit);

    all.push(...((data as RawSubmissionRow[] | null) || []));
  }

  all.sort((a, b) => (b.updated_at || '').localeCompare(a.updated_at || ''));
  return all.slice(0, limit);
}

async function fetchTasksByIds(
  admin: AdminClient,
  taskIds: string[]
): Promise<RawTaskRow[]> {
  const all: RawTaskRow[] = [];
  for (let i = 0; i < taskIds.length; i += IN_CHUNK_SIZE) {
    const chunk = taskIds.slice(i, i + IN_CHUNK_SIZE);
    const { data } = await admin
      .from('homework_tasks')
      .select('id, topic_id, question_md, points, type')
      .in('id', chunk);
    all.push(...((data as RawTaskRow[] | null) || []));
  }
  return all;
}

async function fetchTopicsByIds(
  admin: AdminClient,
  topicIds: string[]
): Promise<RawTopicRow[]> {
  const all: RawTopicRow[] = [];
  for (let i = 0; i < topicIds.length; i += IN_CHUNK_SIZE) {
    const chunk = topicIds.slice(i, i + IN_CHUNK_SIZE);
    const { data } = await admin
      .from('topics')
      .select('id, title, order_index')
      .in('id', chunk);
    all.push(...((data as RawTopicRow[] | null) || []));
  }
  return all;
}

async function createSignedUrlMap(
  admin: AdminClient,
  paths: string[]
): Promise<SignedUrlMap> {
  const urlMap: SignedUrlMap = new Map();
  const chunkSize = 100;

  for (let i = 0; i < paths.length; i += chunkSize) {
    const chunk = paths.slice(i, i + chunkSize);
    const { data } = await admin.storage
      .from('student-submissions')
      .createSignedUrls(chunk, 3600);

    for (const row of data || []) {
      if (row.path && row.signedUrl) {
        urlMap.set(row.path, row.signedUrl);
      }
    }
  }

  return urlMap;
}

async function SubmissionsContent() {
  await connection();
  const supabase = await createServerSupabase();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <Link
          href="/login"
          className="px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-bold"
        >
          Войти в аккаунт учителя
        </Link>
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
        <div className="bg-white rounded-3xl border border-rose-200 p-8 text-center text-sm font-bold">
          Доступ только для учителя
        </div>
      </div>
    );
  }

  const { data: classroomsData } = await admin
    .from('classrooms')
    .select('id, name')
    .eq('teacher_id', user.id)
    .order('name');

  const classrooms = (classroomsData as ReviewClassroom[] | null) || [];
  const ownedClassIds = classrooms.map((c) => c.id);
  const classroomOrFilter =
    ownedClassIds.length > 0
      ? `classroom_id.is.null,classroom_id.in.(${ownedClassIds.join(',')})`
      : null;

  const profiles = await fetchAllPages<RawProfileRow>((from, to) => {
    const q = admin
      .from('profiles')
      .select('id, full_name, classroom_id')
      .eq('role', 'student');
    const filtered = classroomOrFilter
      ? q.or(classroomOrFilter)
      : q.is('classroom_id', null);
    return filtered.order('id').range(from, to);
  });

  const allowedStudentIds = profiles.map((p) => p.id);
  if (allowedStudentIds.length === 0) {
    return <SubmissionsReviewClient classrooms={classrooms} initialItems={[]} />;
  }

  const [pendingSubs, gradedSubs] = await Promise.all([
    fetchAllPendingForStudents(admin, allowedStudentIds),
    fetchRecentGradedForStudents(admin, allowedStudentIds, 100),
  ]);

  const subs: RawSubmissionRow[] = [...pendingSubs, ...gradedSubs];

  if (subs.length === 0) {
    return <SubmissionsReviewClient classrooms={classrooms} initialItems={[]} />;
  }

  const taskIds = Array.from(new Set(subs.map((s) => s.task_id)));
  const photoPaths = Array.from(
    new Set(subs.map((s) => s.photo_path).filter((p): p is string => Boolean(p)))
  );
  const emptySignedMap: SignedUrlMap = new Map();

  const [tasks, photoUrlMap] = await Promise.all([
    fetchTasksByIds(admin, taskIds),
    photoPaths.length > 0
      ? createSignedUrlMap(admin, photoPaths)
      : Promise.resolve(emptySignedMap),
  ]);

  const topicIds = Array.from(new Set(tasks.map((t) => t.topic_id)));
  const topics =
    topicIds.length > 0 ? await fetchTopicsByIds(admin, topicIds) : [];

  const classMap = new Map(classrooms.map((c) => [c.id, c.name]));
  const profileMap = new Map(profiles.map((p) => [p.id, p]));
  const topicMap = new Map(topics.map((t) => [t.id, t]));
  const taskMap = new Map(tasks.map((t) => [t.id, t]));

  const items: ReviewSubmissionItem[] = [];

  for (const sub of subs) {
    const task = taskMap.get(sub.task_id);
    if (!task) continue;
    const topic = topicMap.get(task.topic_id);
    const prof = profileMap.get(sub.student_id);

    items.push({
      id: sub.id,
      studentId: sub.student_id,
      studentName: prof?.full_name || 'Ученик',
      classroomId: prof?.classroom_id || null,
      classroomName: prof?.classroom_id
        ? classMap.get(prof.classroom_id) || null
        : null,
      topicTitle: topic?.title || 'Урок',
      topicOrder: Number(topic?.order_index || 0),
      questionMd: task.question_md || '',
      maxPoints: Number(task.points || 2),
      answerText: sub.answer_text || '',
      photoUrl: sub.photo_path ? photoUrlMap.get(sub.photo_path) || null : null,
      status: sub.status,
      score: Number(sub.score || 0),
      teacherComment: sub.teacher_comment || '',
      updatedAt: sub.updated_at || new Date().toISOString(),
    });
  }

  return (
    <SubmissionsReviewClient
      classrooms={classrooms}
      initialItems={items}
    />
  );
}

export default function TeacherSubmissionsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-sm font-semibold text-slate-500">
          Загрузка работ на проверку...
        </div>
      }
    >
      <SubmissionsContent />
    </Suspense>
  );
}
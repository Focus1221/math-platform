import { Suspense } from 'react';
import { connection } from 'next/server';
import Link from 'next/link';
import { createServerSupabase } from '@/lib/supabase/server';
import { createAdminSupabase } from '@/lib/supabase/admin';
import SubmissionsReviewClient, {
  type ReviewClassroom,
  type ReviewSubmissionItem,
} from '@/components/teacher/SubmissionsReviewClient';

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

  const [{ data: classroomsData }, { data: subsData }] = await Promise.all([
    admin.from('classrooms').select('id, name').order('name'),
    admin
      .from('submissions')
      .select(
        'id, student_id, task_id, answer_text, photo_path, status, score, teacher_comment, updated_at'
      )
      .in('status', ['pending_review', 'graded'])
      .order('updated_at', { ascending: false })
      .limit(150),
  ]);

  const subs = subsData || [];
  if (subs.length === 0) {
    return (
      <SubmissionsReviewClient
        classrooms={(classroomsData as ReviewClassroom[]) || []}
        initialItems={[]}
      />
    );
  }

  const studentIds = Array.from(new Set(subs.map((s) => s.student_id)));
  const taskIds = Array.from(new Set(subs.map((s) => s.task_id)));
  const photoPaths = Array.from(
    new Set(subs.map((s) => s.photo_path).filter((p): p is string => Boolean(p)))
  );

  const [{ data: profilesData }, { data: tasksData }, signedRes] =
    await Promise.all([
      admin
        .from('profiles')
        .select('id, full_name, classroom_id')
        .in('id', studentIds),
      admin
        .from('homework_tasks')
        .select('id, topic_id, question_md, points, type')
        .in('id', taskIds),
      photoPaths.length > 0
        ? admin.storage
            .from('student-submissions')
            .createSignedUrls(photoPaths, 3600)
        : Promise.resolve({ data: [] }),
    ]);

  const topicIds = Array.from(new Set((tasksData || []).map((t) => t.topic_id)));
  const { data: topicsData } = topicIds.length
    ? await admin
        .from('topics')
        .select('id, title, order_index')
        .in('id', topicIds)
    : { data: [] };

  const classMap = new Map((classroomsData || []).map((c) => [c.id, c.name]));
  const profileMap = new Map((profilesData || []).map((p) => [p.id, p]));
  const topicMap = new Map((topicsData || []).map((t) => [t.id, t]));
  const taskMap = new Map((tasksData || []).map((t) => [t.id, t]));
  const photoUrlMap = new Map<string, string>();

  for (const row of signedRes.data || []) {
    if (row.path && row.signedUrl) {
      photoUrlMap.set(row.path, row.signedUrl);
    }
  }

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
      topicOrder: topic?.order_index || 0,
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
      classrooms={(classroomsData as ReviewClassroom[]) || []}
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
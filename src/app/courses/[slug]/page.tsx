import { Suspense } from 'react';
import { connection } from 'next/server';
import { notFound } from 'next/navigation';
import { createServerSupabase } from '@/lib/supabase/server';
import { createAdminSupabase } from '@/lib/supabase/admin';
import CourseWorkspace from '@/components/lesson/CourseWorkspace';
import type { ClassScheduleItem, Course, Profile, Topic } from '@/types/db';

const PAGE_SIZE = 1000;

async function fetchHwTopicIds(topicIds: string[]): Promise<string[]> {
  if (topicIds.length === 0) return [];
  const admin = createAdminSupabase();
  const found = new Set<string>();
  let from = 0;

  while (true) {
    const { data } = await admin
      .from('homework_tasks')
      .select('topic_id')
      .in('topic_id', topicIds)
      .order('id', { ascending: true })
      .range(from, from + PAGE_SIZE - 1);

    const rows = (data as { topic_id: string }[] | null) || [];
    for (const r of rows) found.add(r.topic_id);
    if (rows.length < PAGE_SIZE) break;
    from += PAGE_SIZE;
  }

  return Array.from(found);
}

async function CourseDetailContent({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ topic?: string; tab?: string }>;
}) {
  await connection();
  const [{ slug }, { topic: initialTopicId, tab: initialTab }] = await Promise.all([
    params,
    searchParams,
  ]);

  const supabase = await createServerSupabase();

  const { data: course } = await supabase
    .from('courses')
    .select('*')
    .eq('slug', slug)
    .single();

  if (!course) notFound();

  const { data: topics } = await supabase
    .from('topics')
    .select('*')
    .eq('course_id', course.id)
    .order('order_index', { ascending: true });

  const topicList = (topics as Topic[]) || [];
  const topicIds = topicList.map((t) => t.id);

  const [topicIdsWithHw, { data: authData }] = await Promise.all([
    fetchHwTopicIds(topicIds),
    supabase.auth.getUser(),
  ]);

  const user = authData.user;
  let profile: Profile | null = null;
  let completedIds: string[] = [];
  let classrooms: { id: string; name: string; join_code: string }[] = [];
  let schedules: ClassScheduleItem[] = [];

  if (user) {
    const { data: prof } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single();
    profile = prof as Profile | null;

    const { data: prog } = await supabase
      .from('topic_progress')
      .select('topic_id')
      .eq('student_id', user.id)
      .eq('completed', true);

    completedIds = (prog || []).map((p: { topic_id: string }) => p.topic_id);

    if (profile?.role === 'teacher') {
      const { data: clsRows } = await supabase
        .from('classrooms')
        .select('id, name, join_code')
        .eq('teacher_id', user.id)
        .order('name');
      classrooms = clsRows || [];

      const ownedClassIds = classrooms.map((c) => c.id);
      if (ownedClassIds.length > 0) {
        const { data: schRows } = await supabase
          .from('class_schedule')
          .select('*')
          .in('classroom_id', ownedClassIds);
        schedules = (schRows as ClassScheduleItem[]) || [];
      }
    } else if (profile?.classroom_id) {
      const { data: schRows } = await supabase
        .from('class_schedule')
        .select('*')
        .eq('classroom_id', profile.classroom_id);
      schedules = (schRows as ClassScheduleItem[]) || [];
    }
  }

  const isTeacher = profile?.role === 'teacher';
  const safeTopics: Topic[] = isTeacher
    ? topicList
    : topicList.map((t) => ({
        ...t,
        teacher_notes: '',
      }));

  return (
    <CourseWorkspace
      key={course.id}
      course={course as Course}
      initialTopics={safeTopics}
      initialCompletedIds={completedIds}
      topicIdsWithHw={topicIdsWithHw}
      profile={profile}
      classrooms={classrooms}
      initialSchedules={schedules}
      initialTopicId={initialTopicId}
      initialTab={initialTab}
    />
  );
}

export default function CourseDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ topic?: string; tab?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-sm font-semibold text-slate-500">
          Загрузка программы курса...
        </div>
      }
    >
      <CourseDetailContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}
import { Suspense } from 'react';
import { connection } from 'next/server';
import { notFound } from 'next/navigation';
import { createServerSupabase } from '@/lib/supabase/server';
import CourseWorkspace from '@/components/lesson/CourseWorkspace';
import type { ClassScheduleItem, Course, Profile, Topic } from '@/types/db';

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

  const [{ data: hwTopicRows }, { data: authData }] = await Promise.all([
    topicIds.length > 0
      ? supabase.from('homework_tasks').select('topic_id').in('topic_id', topicIds)
      : Promise.resolve({ data: [] }),
    supabase.auth.getUser(),
  ]);

  const topicIdsWithHw = Array.from(
    new Set((hwTopicRows || []).map((r: { topic_id: string }) => r.topic_id))
  );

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

  return (
    <CourseWorkspace
      key={course.id}
      course={course as Course}
      initialTopics={topicList}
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
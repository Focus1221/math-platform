import { Suspense } from 'react';
import { connection } from 'next/server';
import Link from 'next/link';
import { createServerSupabase } from '@/lib/supabase/server';
import { createAdminSupabase } from '@/lib/supabase/admin';
import FoGradingClient, {
  type FoClassroomOption,
  type FoCourseOption,
  type FoTopicOption,
} from '@/components/teacher/FoGradingClient';

async function FoContent({
  searchParams,
}: {
  searchParams: Promise<{ classroom?: string; topic?: string }>;
}) {
  await connection();
  const { classroom: initialClassroomId, topic: initialTopicId } = await searchParams;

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

  const [{ data: classRows }, { data: courseRows }, { data: topicRows }] = await Promise.all([
    admin
      .from('classrooms')
      .select('id, name, grade_number, join_code')
      .eq('teacher_id', user.id)
      .order('name'),
    admin
      .from('courses')
      .select('id, title, grade_number, slug')
      .order('grade_number'),
    admin
      .from('topics')
      .select('id, course_id, order_index, quarter, title, ksp_rubric')
      .order('order_index'),
  ]);

  const classrooms = (classRows as FoClassroomOption[] | null) || [];
  const courses = (courseRows as FoCourseOption[] | null) || [];
  const topics: FoTopicOption[] = ((topicRows || []) as Array<{
    id: string;
    course_id: string;
    order_index: number;
    quarter: number;
    title: string;
    ksp_rubric: unknown;
  }>).map((t) => ({
    id: t.id,
    course_id: t.course_id,
    order_index: t.order_index,
    quarter: t.quarter,
    title: t.title,
    hasRubric: Boolean(t.ksp_rubric),
  }));

  return (
    <FoGradingClient
      classrooms={classrooms}
      courses={courses}
      topics={topics}
      initialClassroomId={initialClassroomId}
      initialTopicId={initialTopicId}
    />
  );
}

export default function TeacherFoPage({
  searchParams,
}: {
  searchParams: Promise<{ classroom?: string; topic?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-sm font-semibold text-slate-500">
          Открываем ведомость оценивания по КСП...
        </div>
      }
    >
      <FoContent searchParams={searchParams} />
    </Suspense>
  );
}
import { Suspense } from 'react';
import { connection } from 'next/server';
import Link from 'next/link';
import { createServerSupabase } from '@/lib/supabase/server';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { GENERATOR_LIST } from '@/lib/math/generators';
import WorksheetBuilderClient from '@/components/teacher/WorksheetBuilderClient';

async function WorksheetsContent({
  searchParams,
}: {
  searchParams: Promise<{ orders?: string; title?: string }>;
}) {
  await connection();
  const { orders, title } = await searchParams;

  const supabase = await createServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="bg-white rounded-3xl border border-slate-200 p-8 text-center space-y-3 max-w-md">
          <div className="text-4xl">🖨️</div>
          <h1 className="text-base font-extrabold text-slate-900">
            Нужен вход в аккаунт учителя
          </h1>
          <p className="text-xs text-slate-500">
            Конструктор печатных карточек и вариантов доступен в кабинете учителя.
          </p>
          <Link
            href="/login"
            className="inline-block px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold"
          >
            Войти в аккаунт учителя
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
        <div className="bg-white rounded-3xl border border-rose-200 p-8 text-center text-sm font-bold">
          Доступ только для учителя
        </div>
      </div>
    );
  }

  const { data: classRows } = await admin
    .from('classrooms')
    .select('id, name')
    .eq('teacher_id', user.id)
    .order('name');

  const orderSet = new Set(
    (orders || '')
      .split(',')
      .map((n) => Number(n.trim()))
      .filter((n) => Number.isInteger(n) && n > 0)
  );

  const initialGeneratorIds =
    orderSet.size > 0
      ? GENERATOR_LIST.filter(
          (g) => typeof g.orderIndex === 'number' && orderSet.has(g.orderIndex)
        ).map((g) => g.id)
      : [];

  return (
    <WorksheetBuilderClient
      classrooms={classRows || []}
      initialGeneratorIds={initialGeneratorIds}
      initialTitle={title?.trim() || undefined}
    />
  );
}

export default function TeacherWorksheetsPage({
  searchParams,
}: {
  searchParams: Promise<{ orders?: string; title?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-sm font-semibold text-slate-500">
          Открываем конструктор карточек...
        </div>
      }
    >
      <WorksheetsContent searchParams={searchParams} />
    </Suspense>
  );
}

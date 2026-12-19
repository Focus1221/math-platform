import { Suspense } from 'react';
import { connection } from 'next/server';
import Link from 'next/link';
import { createServerSupabase } from '@/lib/supabase/server';
import { createAdminSupabase } from '@/lib/supabase/admin';
import WorksheetGeneratorClient, {
  type WorksheetClassroom,
} from '@/components/teacher/WorksheetGeneratorClient';

async function WorksheetsContent() {
  await connection();
  const supabase = await createServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="bg-white rounded-3xl border border-slate-200 p-8 text-center space-y-3">
          <h1 className="text-lg font-extrabold">Нужен вход в аккаунт учителя</h1>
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
            href="/today"
            className="inline-block px-5 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold"
          >
            ← На главную
          </Link>
        </div>
      </div>
    );
  }

  const { data: classRows } = await admin
    .from('classrooms')
    .select('id, name, grade_number')
    .eq('teacher_id', user.id)
    .order('name');

  const classList = classRows || [];
  const classIds = classList.map((c) => c.id);

  const { data: studentRows } =
    classIds.length > 0
      ? await admin
          .from('profiles')
          .select('id, full_name, classroom_id')
          .eq('role', 'student')
          .in('classroom_id', classIds)
          .order('full_name')
      : { data: [] };

  const classrooms: WorksheetClassroom[] = classList.map((c) => ({
    id: String(c.id),
    name: String(c.name),
    grade_number: Number(c.grade_number || 5),
    students: (studentRows || [])
      .filter((s) => s.classroom_id === c.id)
      .map((s) => ({
        id: String(s.id),
        full_name: String(s.full_name || 'Ученик'),
      })),
  }));

  return <WorksheetGeneratorClient classrooms={classrooms} />;
}

export default function TeacherWorksheetsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-sm font-semibold text-slate-500">
          Открываем генератор печатных карточек и СОР...
        </div>
      }
    >
      <WorksheetsContent />
    </Suspense>
  );
}

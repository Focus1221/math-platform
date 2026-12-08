import { createServerSupabase } from '@/lib/supabase/server';
import { createAdminSupabase } from '@/lib/supabase/admin';

export type AdminClient = ReturnType<typeof createAdminSupabase>;

export interface TeacherContext {
  userId: string;
  admin: AdminClient;
}

export interface OwnedClassroom {
  id: string;
  name: string;
  grade_number: number;
}

export interface ManagedStudent {
  id: string;
  full_name: string | null;
  classroom_id: string | null;
}

export async function requireTeacher(): Promise<TeacherContext | null> {
  const supabase = await createServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const admin = createAdminSupabase();
  const { data: profile } = await admin
    .from('profiles')
    .select('id, role')
    .eq('id', user.id)
    .single();

  if (profile?.role !== 'teacher') return null;
  return { userId: user.id, admin };
}

export async function getTeacherClassroomIds(
  admin: AdminClient,
  teacherId: string
): Promise<string[]> {
  const { data } = await admin
    .from('classrooms')
    .select('id')
    .eq('teacher_id', teacherId);

  return (data || []).map((row) => String(row.id));
}

export async function assertTeacherOwnsClassroom(
  admin: AdminClient,
  teacherId: string,
  classroomId: string
): Promise<OwnedClassroom | null> {
  const { data } = await admin
    .from('classrooms')
    .select('id, name, grade_number')
    .eq('id', classroomId)
    .eq('teacher_id', teacherId)
    .maybeSingle();

  if (!data) return null;

  return {
    id: String(data.id),
    name: String(data.name),
    grade_number: Number(data.grade_number || 5),
  };
}

export async function canTeacherManageStudent(
  admin: AdminClient,
  teacherId: string,
  studentId: string,
  options: { allowUnassigned?: boolean } = {}
): Promise<ManagedStudent | null> {
  const { allowUnassigned = false } = options;

  const { data: target } = await admin
    .from('profiles')
    .select('id, role, full_name, classroom_id')
    .eq('id', studentId)
    .maybeSingle();

  if (!target || target.role !== 'student') return null;

  const currentClassroomId = target.classroom_id
    ? String(target.classroom_id)
    : null;

  if (currentClassroomId) {
    const owned = await assertTeacherOwnsClassroom(
      admin,
      teacherId,
      currentClassroomId
    );
    if (!owned) return null;
  } else if (!allowUnassigned) {
    return null;
  }

  return {
    id: String(target.id),
    full_name: target.full_name ? String(target.full_name) : null,
    classroom_id: currentClassroomId,
  };
}
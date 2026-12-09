import { NextResponse } from 'next/server';
import { requireTeacher, type AdminClient } from '@/lib/auth/teacherAccess';

const PAGE_SIZE = 1000;
const STORAGE_CHUNK = 100;

async function removeSubmissionPhotos(
  admin: AdminClient,
  paths: string[]
): Promise<void> {
  const unique = Array.from(new Set(paths.filter(Boolean)));
  for (let i = 0; i < unique.length; i += STORAGE_CHUNK) {
    const chunk = unique.slice(i, i + STORAGE_CHUNK);
    const { error } = await admin.storage
      .from('student-submissions')
      .remove(chunk);
    if (error) {
      console.error('student-submissions cleanup error:', error.message);
    }
  }
}

export async function DELETE(request: Request) {
  try {
    const ctx = await requireTeacher();
    if (!ctx) {
      return NextResponse.json(
        { error: 'Доступ только для учителя' },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const taskId = String(searchParams.get('id') || '').trim();
    if (!taskId) {
      return NextResponse.json(
        { error: 'Не указан ID задания' },
        { status: 400 }
      );
    }

    const { data: task } = await ctx.admin
      .from('homework_tasks')
      .select('id')
      .eq('id', taskId)
      .maybeSingle();

    if (!task) {
      return NextResponse.json(
        { error: 'Задание не найдено' },
        { status: 404 }
      );
    }

    // 1. Собираем все фото решений учеников по этому заданию
    const photoPaths: string[] = [];
    let from = 0;

    while (true) {
      const { data: subRows } = await ctx.admin
        .from('submissions')
        .select('photo_path')
        .eq('task_id', taskId)
        .not('photo_path', 'is', null)
        .order('id', { ascending: true })
        .range(from, from + PAGE_SIZE - 1);

      const batch = subRows || [];
      for (const row of batch) {
        if (row.photo_path) photoPaths.push(String(row.photo_path));
      }

      if (batch.length < PAGE_SIZE) break;
      from += PAGE_SIZE;
    }

    // 2. Удаляем само задание (ключи и сдачи удалятся каскадно)
    const { error: delErr } = await ctx.admin
      .from('homework_tasks')
      .delete()
      .eq('id', taskId);

    if (delErr) {
      return NextResponse.json({ error: delErr.message }, { status: 500 });
    }

    // 3. Удаляем фото тетрадей из Storage
    if (photoPaths.length > 0) {
      await removeSubmissionPhotos(ctx.admin, photoPaths);
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('DELETE /api/teacher/homework error:', err);
    return NextResponse.json(
      { error: 'Не удалось удалить задание' },
      { status: 500 }
    );
  }
}
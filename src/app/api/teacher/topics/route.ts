import { NextResponse } from 'next/server';
import { requireTeacher, type AdminClient } from '@/lib/auth/teacherAccess';

const IN_CHUNK = 150;
const STORAGE_CHUNK = 100;

async function removeStoragePaths(
  admin: AdminClient,
  bucket: string,
  paths: string[]
): Promise<void> {
  const unique = Array.from(new Set(paths.filter(Boolean)));
  for (let i = 0; i < unique.length; i += STORAGE_CHUNK) {
    const chunk = unique.slice(i, i + STORAGE_CHUNK);
    const { error } = await admin.storage.from(bucket).remove(chunk);
    if (error) {
      console.error(`Storage cleanup error (${bucket}):`, error.message);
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
    const topicId = String(searchParams.get('id') || '').trim();
    if (!topicId) {
      return NextResponse.json(
        { error: 'Не указан ID темы' },
        { status: 400 }
      );
    }

    const { data: topic } = await ctx.admin
      .from('topics')
      .select('id')
      .eq('id', topicId)
      .maybeSingle();

    if (!topic) {
      return NextResponse.json({ error: 'Тема не найдена' }, { status: 404 });
    }

    // 1. Собираем файлы материалов и задания ДЗ удаляемой темы
    const [{ data: matRows }, { data: taskRows }] = await Promise.all([
      ctx.admin
        .from('materials')
        .select('storage_path')
        .eq('topic_id', topicId)
        .not('storage_path', 'is', null),
      ctx.admin
        .from('homework_tasks')
        .select('id')
        .eq('topic_id', topicId),
    ]);

    const materialPaths = (matRows || [])
      .map((m) => (m.storage_path ? String(m.storage_path) : ''))
      .filter(Boolean);

    const taskIds = (taskRows || []).map((t) => String(t.id));
    const submissionPaths: string[] = [];

    // 2. Собираем фото решений учеников по всем заданиям этой темы
    for (let i = 0; i < taskIds.length; i += IN_CHUNK) {
      const chunk = taskIds.slice(i, i + IN_CHUNK);
      const { data: subRows } = await ctx.admin
        .from('submissions')
        .select('photo_path')
        .in('task_id', chunk)
        .not('photo_path', 'is', null);

      for (const s of subRows || []) {
        if (s.photo_path) submissionPaths.push(String(s.photo_path));
      }
    }

    // 3. Сначала удаляем саму тему в БД (каскадно удалятся материалы, ДЗ, ключи, сдачи и прогресс)
    const { error: delErr } = await ctx.admin
      .from('topics')
      .delete()
      .eq('id', topicId);

    if (delErr) {
      return NextResponse.json({ error: delErr.message }, { status: 500 });
    }

    // 4. После успешного удаления из БД очищаем оба бакета Storage
    await Promise.all([
      removeStoragePaths(ctx.admin, 'lesson-materials', materialPaths),
      removeStoragePaths(ctx.admin, 'student-submissions', submissionPaths),
    ]);

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('DELETE /api/teacher/topics error:', err);
    return NextResponse.json(
      { error: 'Не удалось удалить тему' },
      { status: 500 }
    );
  }
}
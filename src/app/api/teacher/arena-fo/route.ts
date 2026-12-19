import { NextResponse } from 'next/server';
import {
  assertTeacherOwnsClassroom,
  requireTeacher,
} from '@/lib/auth/teacherAccess';
import {
  flattenDescriptors,
  sanitizeKspRubric,
  sanitizeStudentScores,
} from '@/lib/ksp/rubric';

export async function GET() {
  try {
    const ctx = await requireTeacher();
    if (!ctx) {
      return NextResponse.json({ error: 'Доступ только для учителя' }, { status: 403 });
    }

    const [{ data: classrooms }, { data: topics }] = await Promise.all([
      ctx.admin
        .from('classrooms')
        .select('id, name, grade_number')
        .eq('teacher_id', ctx.userId)
        .order('name'),
      ctx.admin
        .from('topics')
        .select('id, order_index, quarter, title, ksp_rubric')
        .not('ksp_rubric', 'is', null)
        .order('order_index'),
    ]);

    const parsedTopics = (topics || [])
      .map((t) => {
        const rubric = sanitizeKspRubric(t.ksp_rubric);
        if (!rubric) return null;
        return {
          id: String(t.id),
          order_index: Number(t.order_index || 0),
          quarter: Number(t.quarter || 1),
          title: String(t.title || ''),
          descriptors: flattenDescriptors(rubric).map((d) => ({
            id: d.id,
            short: d.short,
            label: d.label,
            max: d.max,
          })),
        };
      })
      .filter(Boolean);

    return NextResponse.json({
      classrooms: classrooms || [],
      topics: parsedTopics,
    });
  } catch (err) {
    console.error('GET /api/teacher/arena-fo error:', err);
    return NextResponse.json({ error: 'Не удалось загрузить данные ФО' }, { status: 500 });
  }
}

interface IncomingArenaPlayer {
  id: string;
  name: string;
  solved: number;
  wrong: number;
  teamId?: number;
}

function normalizeName(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[^a-zа-я0-9әіңғүұқөһ\s]/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function POST(request: Request) {
  try {
    const ctx = await requireTeacher();
    if (!ctx) {
      return NextResponse.json({ error: 'Доступ только для учителя' }, { status: 403 });
    }

    const body = await request.json();
    const classroomId = String(body.classroomId || '').trim();
    const topicId = String(body.topicId || '').trim();
    const descriptorId = String(body.descriptorId || '').trim();
    const minSolved = Math.max(1, Math.min(30, Number(body.minSolved || 3)));
    const minAccuracy = Math.max(0, Math.min(100, Number(body.minAccuracy || 60)));
    const players: IncomingArenaPlayer[] = Array.isArray(body.players)
      ? body.players
      : [];

    if (!classroomId || !topicId || !descriptorId) {
      return NextResponse.json(
        { error: 'Выберите класс, тему и дескриптор КСП' },
        { status: 400 }
      );
    }

    const classroom = await assertTeacherOwnsClassroom(ctx.admin, ctx.userId, classroomId);
    if (!classroom) {
      return NextResponse.json({ error: 'Класс не найден' }, { status: 403 });
    }

    const [{ data: topic }, { data: students }, { data: existingRows }] =
      await Promise.all([
        ctx.admin
          .from('topics')
          .select('id, ksp_rubric')
          .eq('id', topicId)
          .maybeSingle(),
        ctx.admin
          .from('profiles')
          .select('id, full_name')
          .eq('classroom_id', classroomId)
          .eq('role', 'student'),
        ctx.admin
          .from('lesson_fo_scores')
          .select('student_id, scores, is_absent, group_no, comment')
          .eq('classroom_id', classroomId)
          .eq('topic_id', topicId),
      ]);

    const rubric = sanitizeKspRubric(topic?.ksp_rubric);
    const descriptor = flattenDescriptors(rubric).find((d) => d.id === descriptorId);
    if (!rubric || !descriptor) {
      return NextResponse.json(
        { error: 'Дескриптор не найден в рубрике темы' },
        { status: 400 }
      );
    }

    const existingMap = new Map(
      (existingRows || []).map((r) => [String(r.student_id), r])
    );

    const byId = new Map<string, IncomingArenaPlayer>();
    const byNormName = new Map<string, IncomingArenaPlayer>();
    for (const p of players) {
      if (p.id && !p.id.startsWith('guest-')) {
        byId.set(p.id, p);
      }
      const norm = normalizeName(p.name || '');
      if (norm) byNormName.set(norm, p);
    }

    const nowIso = new Date().toISOString();
    const rowsToUpsert: {
      classroom_id: string;
      topic_id: string;
      student_id: string;
      scores: Record<string, number>;
      total_score: number;
      is_absent: boolean;
      group_no: number | null;
      comment: string;
      updated_at: string;
    }[] = [];

    for (const st of students || []) {
      const sid = String(st.id);
      const stNorm = normalizeName(String(st.full_name || ''));
      const firstToken = stNorm.split(' ')[0] || '';
      const lastToken = stNorm.split(' ').slice(-1)[0] || '';

      let matched = byId.get(sid) || byNormName.get(stNorm);
      if (!matched && stNorm) {
        matched = players.find((p) => {
          const pn = normalizeName(p.name || '');
          return (
            pn.length >= 3 &&
            (stNorm.includes(pn) ||
              pn === firstToken ||
              (lastToken.length >= 3 && pn === lastToken))
          );
        });
      }
      if (!matched) continue;

      const totalAns = matched.solved + matched.wrong;
      const acc = totalAns > 0 ? Math.round((matched.solved / totalAns) * 100) : 0;

      // Полный балл за дескриптор при достижении порога; частичный — при макс > 1 и >= половины порога
      let earned = 0;
      if (matched.solved >= minSolved && acc >= minAccuracy) {
        earned = descriptor.max;
      } else if (
        descriptor.max > 1 &&
        matched.solved >= Math.max(1, Math.floor(minSolved / 2))
      ) {
        earned = Math.max(1, Math.floor(descriptor.max / 2));
      }

      const prev = existingMap.get(sid);
      const prevScores =
        prev && prev.scores && typeof prev.scores === 'object'
          ? { ...(prev.scores as Record<string, number>) }
          : {};
      prevScores[descriptor.id] = earned;

      const { scores, total } = sanitizeStudentScores(rubric, prevScores, false);
      rowsToUpsert.push({
        classroom_id: classroomId,
        topic_id: topicId,
        student_id: sid,
        scores,
        total_score: total,
        is_absent: false,
        group_no:
          matched.teamId && matched.teamId >= 1 && matched.teamId <= 6
            ? matched.teamId
            : (prev?.group_no ?? null),
        comment: prev?.comment ? String(prev.comment) : `Арена: ${matched.solved} зад. (${acc}%)`,
        updated_at: nowIso,
      });
    }

    if (rowsToUpsert.length === 0) {
      return NextResponse.json(
        {
          error:
            'Не удалось сопоставить участников Арены с учениками выбранного класса. Попросите детей входить под аккаунтом или своим именем из журнала.',
        },
        { status: 400 }
      );
    }

    const { error } = await ctx.admin
      .from('lesson_fo_scores')
      .upsert(rowsToUpsert, { onConflict: 'classroom_id,topic_id,student_id' });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      ok: true,
      updatedCount: rowsToUpsert.length,
    });
  } catch (err) {
    console.error('POST /api/teacher/arena-fo error:', err);
    return NextResponse.json({ error: 'Ошибка переноса в ФО' }, { status: 500 });
  }
}

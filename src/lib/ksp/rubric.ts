import type { KspDescriptor, KspRubric, KspStage } from '@/types/db';

export const LESSON_74_RUBRIC: KspRubric = {
  maxTotal: 10,
  stages: [
    {
      id: 's1',
      title: '1. Экспресс-практика (в парах)',
      descriptors: [
        { id: 'd1', short: '1А (×)', label: 'Верно умножает смешанное число на дробь', max: 1 },
        { id: 'd2', short: '1Б (:)', label: 'Верно делит смешанное число на дробь', max: 1 },
      ],
    },
    {
      id: 's2',
      title: '2. «Детектив ошибок» (ИИ-тьютор)',
      descriptors: [
        { id: 'd3', short: '2 Ош.', label: 'Находит и объясняет обе ошибки', max: 1 },
        { id: 'd4', short: '2 Отв.', label: 'Верно находит итог (2/3)', max: 1 },
      ],
    },
    {
      id: 's3',
      title: '3. Эко-проект «Таза Қазақстан»',
      isGroup: true,
      groupNames: ['💧 Мөлдір бұлақ', '🌿 Жасыл аймақ', '♻️ Таза өлке'],
      descriptors: [
        { id: 'd5', short: '3 Дейст.', label: 'Верно выбирает действия', max: 1 },
        { id: 'd6', short: '3 Дел.', label: 'Верно выполняет деление', max: 1 },
        { id: 'd7', short: '3 Умн.', label: 'Верно выполняет умножение и ответ', max: 1 },
      ],
    },
    {
      id: 's4',
      title: '4. «Честный финиш» (A / B / C)',
      descriptors: [
        { id: 'd8', short: '4A', label: 'Уровень A: деление дробей', max: 1 },
        { id: 'd9', short: '4B', label: 'Уровень B: уравнение', max: 1 },
        { id: 'd10', short: '4C', label: 'Уровень C: выражение', max: 1 },
      ],
    },
  ],
};

export function createEmptyRubric(): KspRubric {
  return {
    maxTotal: 10,
    stages: [
      {
        id: `s-${Date.now()}-1`,
        title: '1. Практика на уроке',
        descriptors: [
          { id: `d-${Date.now()}-1`, short: 'Зад. 1', label: 'Выполняет задание 1', max: 2 },
          { id: `d-${Date.now()}-2`, short: 'Зад. 2', label: 'Выполняет задание 2', max: 3 },
        ],
      },
      {
        id: `s-${Date.now()}-2`,
        title: '2. Самостоятельная работа',
        descriptors: [
          { id: `d-${Date.now()}-3`, short: 'Ур. A', label: 'Базовый уровень', max: 2 },
          { id: `d-${Date.now()}-4`, short: 'Ур. B', label: 'Повышенный уровень', max: 3 },
        ],
      },
    ],
  };
}

export function flattenDescriptors(rubric: KspRubric | null | undefined): KspDescriptor[] {
  if (!rubric || !Array.isArray(rubric.stages)) return [];
  return rubric.stages.flatMap((s) => (Array.isArray(s.descriptors) ? s.descriptors : []));
}

export function getRubricMaxTotal(rubric: KspRubric | null | undefined): number {
  return flattenDescriptors(rubric).reduce((sum, d) => sum + Math.max(1, Number(d.max || 1)), 0);
}

export function sanitizeKspRubric(raw: unknown): KspRubric | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.stages)) return null;

  const usedDescIds = new Set<string>();
  const stages: KspStage[] = [];

  for (let sIdx = 0; sIdx < obj.stages.length && stages.length < 10; sIdx++) {
    const rawStage = obj.stages[sIdx];
    if (!rawStage || typeof rawStage !== 'object') continue;
    const st = rawStage as Record<string, unknown>;
    const title = String(st.title || `Этап ${sIdx + 1}`).trim().slice(0, 120);
    if (!title || !Array.isArray(st.descriptors)) continue;

    const descriptors: KspDescriptor[] = [];
    for (let dIdx = 0; dIdx < st.descriptors.length && descriptors.length < 12; dIdx++) {
      const rawDesc = st.descriptors[dIdx];
      if (!rawDesc || typeof rawDesc !== 'object') continue;
      const d = rawDesc as Record<string, unknown>;

      const label = String(d.label || '').trim().slice(0, 200);
      const short = String(d.short || label.slice(0, 14) || `Д${dIdx + 1}`)
        .trim()
        .slice(0, 24);
      if (!label && !short) continue;

      let id = String(d.id || `d_${sIdx + 1}_${dIdx + 1}`)
        .trim()
        .replace(/[^a-zA-Z0-9_-]/g, '')
        .slice(0, 32);
      if (!id || usedDescIds.has(id)) {
        id = `d_${sIdx + 1}_${dIdx + 1}_${usedDescIds.size + 1}`;
      }
      usedDescIds.add(id);

      const rawMax = Number(d.max);
      const max = Number.isFinite(rawMax) ? Math.max(1, Math.min(10, Math.round(rawMax))) : 1;

      descriptors.push({ id, short, label: label || short, max });
    }

    if (descriptors.length === 0) continue;

    const groupNames = Array.isArray(st.groupNames)
      ? st.groupNames.map((g) => String(g).trim().slice(0, 40)).filter(Boolean).slice(0, 6)
      : undefined;

    stages.push({
      id: String(st.id || `s_${sIdx + 1}`)
        .trim()
        .replace(/[^a-zA-Z0-9_-]/g, '')
        .slice(0, 32) || `s_${sIdx + 1}`,
      title,
      isGroup: Boolean(st.isGroup),
      ...(groupNames && groupNames.length > 0 ? { groupNames } : {}),
      descriptors,
    });
  }

  if (stages.length === 0) return null;

  const maxTotal = stages.reduce(
    (sum, s) => sum + s.descriptors.reduce((dSum, d) => dSum + d.max, 0),
    0
  );

  return { maxTotal, stages };
}

export function sanitizeStudentScores(
  rubric: KspRubric | null,
  rawScores: unknown,
  isAbsent: boolean
): { scores: Record<string, number>; total: number } {
  const result: Record<string, number> = {};
  if (isAbsent || !rawScores || typeof rawScores !== 'object' || Array.isArray(rawScores)) {
    return { scores: {}, total: 0 };
  }

  const input = rawScores as Record<string, unknown>;
  const descriptors = flattenDescriptors(rubric);

  if (descriptors.length > 0) {
    let total = 0;
    for (const d of descriptors) {
      const val = Number(input[d.id]);
      if (Number.isFinite(val) && val > 0) {
        const clamped = Math.max(0, Math.min(d.max, Math.round(val)));
        if (clamped > 0) {
          result[d.id] = clamped;
          total += clamped;
        }
      }
    }
    return { scores: result, total: Math.min(100, total) };
  }

  // Запасной вариант, если рубрика ещё не сохранена
  let total = 0;
  for (const [k, v] of Object.entries(input)) {
    const val = Number(v);
    if (Number.isFinite(val) && val > 0) {
      const clamped = Math.max(0, Math.min(10, Math.round(val)));
      result[k.slice(0, 32)] = clamped;
      total += clamped;
    }
  }
  return { scores: result, total: Math.min(100, total) };
}

export function getFoTier(score: number, maxTotal: number, isAbsent: boolean) {
  if (isAbsent) {
    return { icon: '—', label: 'Н', cls: 'bg-slate-100 text-slate-400 border-slate-200' };
  }
  const pct = maxTotal > 0 ? (score / maxTotal) * 100 : 0;
  if (pct >= 80) {
    return { icon: '🍃', label: 'Высокий', cls: 'bg-emerald-100 text-emerald-800 border-emerald-300' };
  }
  if (pct >= 50) {
    return { icon: '💛', label: 'Хороший', cls: 'bg-amber-100 text-amber-800 border-amber-300' };
  }
  return { icon: '💧', label: 'Тренировка', cls: 'bg-sky-100 text-sky-800 border-sky-300' };
}
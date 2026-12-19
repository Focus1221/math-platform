export interface FoQuarterEntry {
  student_id: string;
  topic_id: string;
  total_score: number;
  is_absent: boolean;
  group_no: number | null;
  comment: string;
}

export interface QuarterTopicMeta {
  id: string;
  order_index: number;
  title: string;
  is_assessment: boolean;
  maxPoints: number;
  foMaxPoints: number;
}

export interface QuarterCalcResult {
  foLessonsCount: number;
  foAbsentCount: number;
  foAvgOutOf10: number | null;
  foPct: number | null;
  sorEarned: number;
  sorMax: number;
  sorPct: number | null;
  sochEarned: number;
  sochMax: number;
  sochPct: number | null;
  /** Итоговый процент по формуле РК: 25% ФО + 25% СОР + 50% СОЧ (или масштабированный, если СОЧ ещё нет) */
  finalPct: number | null;
  hasSoch: boolean;
  grade: 2 | 3 | 4 | 5 | null;
  /** Минимальный % на СОЧ, нужный для оценки «5» (≥85%) и «4» (≥65%) */
  needSochFor5: number | null;
  needSochFor4: number | null;
}

export function isSochTitle(title: string): boolean {
  return /(^|[\s(«"№.-])соч([\s)»".,!?:;-]|$)/i.test(title);
}

export function percentToRkGrade(pct: number): 2 | 3 | 4 | 5 {
  if (pct >= 85) return 5;
  if (pct >= 65) return 4;
  if (pct >= 40) return 3;
  return 2;
}

export function getGradeBadgeStyle(grade: 2 | 3 | 4 | 5 | null): string {
  switch (grade) {
    case 5:
      return 'bg-emerald-100 text-emerald-800 border-emerald-300';
    case 4:
      return 'bg-sky-100 text-sky-800 border-sky-300';
    case 3:
      return 'bg-amber-100 text-amber-800 border-amber-300';
    case 2:
      return 'bg-rose-100 text-rose-800 border-rose-300';
    default:
      return 'bg-slate-100 text-slate-500 border-slate-200';
  }
}

export function calculateQuarterGrade(params: {
  studentId: string;
  topics: QuarterTopicMeta[];
  foMap: Map<string, FoQuarterEntry>;
  scoreMap: Map<string, number>;
  gradedSet: Set<string>;
}): QuarterCalcResult {
  const { studentId, topics, foMap, scoreMap, gradedSet } = params;

  let foPctSum = 0;
  let foLessonsCount = 0;
  let foAbsentCount = 0;

  let sorEarned = 0;
  let sorMax = 0;
  let sochEarned = 0;
  let sochMax = 0;

  for (const t of topics) {
    const key = `${studentId}:${t.id}`;

    // 1. ФО (формативное оценивание 1–10 б.)
    const fo = foMap.get(key);
    if (fo) {
      if (fo.is_absent) {
        foAbsentCount++;
      } else {
        const maxFo = Math.max(1, t.foMaxPoints || 10);
        const pct = Math.min(100, Math.max(0, (fo.total_score / maxFo) * 100));
        foPctSum += pct;
        foLessonsCount++;
      }
    }

    // 2. СОР / СОЧ (из проверенных суммативных работ)
    if (t.is_assessment && t.maxPoints > 0 && gradedSet.has(key)) {
      const earned = Math.min(t.maxPoints, Math.max(0, scoreMap.get(key) || 0));
      if (isSochTitle(t.title)) {
        sochEarned += earned;
        sochMax += t.maxPoints;
      } else {
        sorEarned += earned;
        sorMax += t.maxPoints;
      }
    }
  }

  const foPct = foLessonsCount > 0 ? Math.round(foPctSum / foLessonsCount) : null;
  const foAvgOutOf10 =
    foLessonsCount > 0 ? Math.round((foPctSum / foLessonsCount) / 10 * 10) / 10 : null;
  const sorPct = sorMax > 0 ? Math.round((sorEarned / sorMax) * 100) : null;
  const sochPct = sochMax > 0 ? Math.round((sochEarned / sochMax) * 100) : null;

  const hasSoch = sochPct !== null;

  // Взвешенная сумма по правилам МП РК: ФО 25% + СОР 25% + СОЧ 50%
  let weightedSum = 0;
  let totalWeight = 0;
  if (foPct !== null) {
    weightedSum += foPct * 0.25;
    totalWeight += 0.25;
  }
  if (sorPct !== null) {
    weightedSum += sorPct * 0.25;
    totalWeight += 0.25;
  }
  if (sochPct !== null) {
    weightedSum += sochPct * 0.5;
    totalWeight += 0.5;
  }

  const finalPct =
    totalWeight > 0 ? Math.round((weightedSum / totalWeight) * 10) / 10 : null;
  const grade = finalPct !== null ? percentToRkGrade(Math.round(finalPct)) : null;

  // Если СОЧ ещё не написан, но есть ФО или СОР, считаем прогноз на СОЧ
  let needSochFor5: number | null = null;
  let needSochFor4: number | null = null;
  if (!hasSoch && (foPct !== null || sorPct !== null)) {
    // Предполагаем недостающий (ФО или СОР) на уровне имеющегося для ориентира
    const estFo = foPct ?? sorPct ?? 0;
    const estSor = sorPct ?? foPct ?? 0;
    const prePoints = estFo * 0.25 + estSor * 0.25;
    needSochFor5 = Math.ceil((85 - prePoints) / 0.5);
    needSochFor4 = Math.ceil((65 - prePoints) / 0.5);
  }

  return {
    foLessonsCount,
    foAbsentCount,
    foAvgOutOf10,
    foPct,
    sorEarned,
    sorMax,
    sorPct,
    sochEarned,
    sochMax,
    sochPct,
    finalPct,
    hasSoch,
    grade,
    needSochFor5,
    needSochFor4,
  };
}

export function buildParentWhatsAppReport(params: {
  studentName: string;
  className: string;
  quarter: number;
  doneTopics: number;
  totalTopics: number;
  hwTotalScore: number;
  simSolved: number;
  calc: QuarterCalcResult;
  weakTopics: string[];
}): string {
  const {
    studentName,
    className,
    quarter,
    doneTopics,
    totalTopics,
    hwTotalScore,
    simSolved,
    calc,
    weakTopics,
  } = params;

  const lines: string[] = [
    `📊 *Сводка по математике (MathHub)*`,
    `Ученик: *${studentName}*${className ? ` (${className})` : ''}`,
    `Период: *${quarter} четверть*`,
    '',
    `• Пройдено тем: ${doneTopics} из ${totalTopics}`,
    `• Решено в тренажёрах: ${simSolved} задач`,
    `• Баллы за ДЗ: ${hwTotalScore}`,
  ];

  if (calc.foAvgOutOf10 !== null) {
    lines.push(
      `• Средний балл ФО (уроки): *${calc.foAvgOutOf10} / 10* (оценок: ${calc.foLessonsCount}${
        calc.foAbsentCount > 0 ? `, пропусков: ${calc.foAbsentCount}` : ''
      })`
    );
  } else if (calc.foAbsentCount > 0) {
    lines.push(`• Пропуски на уроках (ФО): ${calc.foAbsentCount}`);
  }

  if (calc.sorPct !== null) {
    lines.push(`• СОР: *${calc.sorEarned}/${calc.sorMax}* (${calc.sorPct}%)`);
  }
  if (calc.sochPct !== null) {
    lines.push(`• СОЧ: *${calc.sochEarned}/${calc.sochMax}* (${calc.sochPct}%)`);
  }

  if (calc.finalPct !== null && calc.grade !== null) {
    lines.push(
      `• ${calc.hasSoch ? 'Итог четверти' : 'Текущий прогноз'}: *${Math.round(calc.finalPct)}% → оценка «${calc.grade}»*`
    );
  }

  if (!calc.hasSoch && calc.needSochFor5 !== null && calc.needSochFor5 <= 100) {
    lines.push(
      `💡 Для пятёрки за четверть на СОЧ нужно набрать не менее *${Math.max(0, calc.needSochFor5)}%*.`
    );
  }

  if (weakTopics.length > 0) {
    lines.push('', `🎯 *Рекомендуется повторить дома:*`);
    weakTopics.slice(0, 3).forEach((title, idx) => {
      lines.push(`${idx + 1}. ${title}`);
    });
  } else {
    lines.push('', `✅ Критических пробелов сейчас нет — так держать!`);
  }

  return lines.join('\n');
}

import { QUARTER1_GENERATORS } from './quarter1';
import { QUARTER2_GENERATORS } from './quarter2';
import { QUARTER3_GENERATORS } from './quarter3';
import { QUARTER4_GENERATORS } from './quarter4';
import { GRADE6_GENERATORS } from './grade6';
import {
  createRng,
  extractArchetype,
  getTaskArchetype,
  type GeneratedTask,
  type GeneratorEntry,
  type TaskDifficulty,
} from './types';
import type { Topic } from '@/types/db';

export * from './types';

const Q1_ORDER_MAP: Record<number, string> = {
  1: 'q1_natural',
  2: 'q1_coord_ray',
  3: 'q1_properties',
  4: 'q1_expressions',
  5: 'q1_equations',
  6: 'q1_formulas',
  7: 'q1_sequences',
  8: 'q1_divisors',
  9: 'q1_primes',
  10: 'q1_div_props',
  11: 'q1_div_rules',
  12: 'q1_powers',
  13: 'q1_factorization',
  14: 'q1_gcd_lcm',
  15: 'q1_frac_intro',
  16: 'q1_frac_prop',
  17: 'q1_frac_proper',
  18: 'q1_mixed',
  19: 'q1_frac_ray',
  20: 'q1_soch',
};

const Q2_ORDER_MAP: Record<number, string> = {
  21: 'q2_common_compare',
  22: 'q2_add_sub_frac',
  23: 'q2_add_sub_frac',
  24: 'q2_sub_mixed',
  25: 'q2_mixed_add_sub',
  26: 'q2_mul_and_recip',
  27: 'q2_div_frac',
  28: 'q2_soch',
};

const Q3_ORDER_MAP: Record<number, string> = {
  29: 'q3_frac_parts',
  30: 'q3_joint_work',
  31: 'q3_dec_intro',
  32: 'q3_dec_to_frac',
  33: 'q3_dec_ray_cmp',
  34: 'q3_dec_add_sub',
  35: 'q3_dec_mul_nat',
  36: 'q3_dec_mul_dec',
  37: 'q3_dec_div_nat',
  38: 'q3_dec_div_dec',
  39: 'q3_dec_mul_pow10',
  40: 'q3_dec_div_pow10',
  41: 'q3_dec_round',
  42: 'q3_dec_word_seq',
  43: 'q3_sets_intro',
  44: 'q3_sets_ops',
  45: 'q3_sets_venn_word',
  46: 'q3_soch',
};

const Q4_ORDER_MAP: Record<number, string> = {
  47: 'q4_percent_intro',
  48: 'q4_percent_calc',
  49: 'q4_percent_word',
  50: 'q4_angles',
  51: 'q4_polygons',
  52: 'q4_circle_sector',
  53: 'q4_diagrams',
  54: 'q4_statistics',
  55: 'q4_solid_net',
  56: 'q4_cut_fold',
  57: 'q4_soch',
  58: 'q4_final_review',
};

const GRADE5_ORDER_BY_ID: Record<string, number> = {};
for (const orderMap of [Q1_ORDER_MAP, Q2_ORDER_MAP, Q3_ORDER_MAP, Q4_ORDER_MAP]) {
  for (const [orderStr, genId] of Object.entries(orderMap)) {
    GRADE5_ORDER_BY_ID[genId] = Number(orderStr);
  }
}

const RAW_GENERATORS: Record<string, GeneratorEntry> = {
  ...QUARTER1_GENERATORS,
  ...QUARTER2_GENERATORS,
  ...QUARTER3_GENERATORS,
  ...QUARTER4_GENERATORS,
  ...GRADE6_GENERATORS,
};

export const ALL_GENERATORS: Record<string, GeneratorEntry> = Object.fromEntries(
  Object.entries(RAW_GENERATORS).map(([id, entry]) => [
    id,
    {
      ...entry,
      gradeNumber: entry.gradeNumber ?? 5,
      orderIndex: entry.orderIndex ?? GRADE5_ORDER_BY_ID[id],
    },
  ])
);

export const GENERATOR_LIST: GeneratorEntry[] = Object.values(ALL_GENERATORS);

export function getGeneratorTopicMeta(
  generatorId: string
): { orderIndex: number; gradeNumber: number; quarter: number } | null {
  const entry = ALL_GENERATORS[generatorId];
  if (!entry || typeof entry.orderIndex !== 'number') return null;
  return {
    orderIndex: entry.orderIndex,
    gradeNumber: entry.gradeNumber ?? 5,
    quarter: entry.quarter,
  };
}

function resolveQ2ByTitle(title: string): string | null {
  if (title.includes('соч')) return 'q2_soch';
  if (title.includes('делен') && (title.includes('дроб') || title.includes('смешан'))) {
    return 'q2_div_frac';
  }
  // Урок 26 объединяет умножение дробей/смешанных и взаимно обратные числа
  if (title.includes('умножен') && title.includes('взаимно обратн')) {
    return 'q2_mul_and_recip';
  }
  if (title.includes('взаимно обратн')) return 'q2_reciprocal';
  if (title.includes('умножен') && (title.includes('дроб') || title.includes('смешан'))) {
    return 'q2_mul_frac';
  }
  // Урок 25 объединяет и сложение, и вычитание смешанных чисел
  if (
    title.includes('сложен') &&
    title.includes('вычитан') &&
    title.includes('смешан')
  ) {
    return 'q2_mixed_add_sub';
  }
  if (title.includes('вычитан') && (title.includes('смешан') || title.includes('натуральн'))) {
    return 'q2_sub_mixed';
  }
  if (title.includes('сложен') && title.includes('смешан')) {
    return 'q2_add_mixed';
  }
  if (
    (title.includes('общ') && title.includes('знаменател')) ||
    (title.includes('сравнен') && (title.includes('дроб') || title.includes('смешан')))
  ) {
    return 'q2_common_compare';
  }
  if ((title.includes('сложен') || title.includes('вычитан')) && title.includes('дроб')) {
    return 'q2_add_sub_frac';
  }
  return null;
}

export function resolveGeneratorIdForTopic(
  topic?: Pick<Topic, 'order_index' | 'quarter' | 'title' | 'sim_type'> | null,
  fallbackSimType?: string
): string {
  if (topic) {
    // 0. Если в sim_type указан прямой id генератора (например, g6_ratios)
    if (topic.sim_type && ALL_GENERATORS[topic.sim_type]) {
      return topic.sim_type;
    }

    const title = topic.title.toLowerCase();

    // 0.5. Темы 6 класса по ключевым словам
    if (title.includes('пропорц')) return 'g6_ratios';
    if (title.includes('масштаб')) return 'g6_scale_circle';
    if (title.includes('модуль')) return 'g6_rational_intro';
    if (title.includes('рациональн')) {
      if (title.includes('умножен') || title.includes('делен')) return 'g6_rational_mul_div';
      if (title.includes('сложен') || title.includes('вычитан')) return 'g6_rational_add_sub';
      return 'g6_rational_intro';
    }
    if (title.includes('подобн') && title.includes('слагаем')) return 'g6_algebra_expr';
    if (title.includes('неравенств')) return 'g6_inequalities';
    if (title.includes('координатн') && title.includes('плоскост')) return 'g6_coord_plane';
    if (title.includes('линейн') && title.includes('функц')) return 'g6_linear_func';
    if (title.includes('систем') && title.includes('уравнен')) return 'g6_systems';
    if (title.includes('линейн') && title.includes('уравнен')) return 'g6_linear_eq';
    if (title.includes('медиан') || title.includes('размах')) return 'g6_statistics';

    // 1. Для 2-й четверти сначала матчим название (чтобы q2_reciprocal и смешанные всегда попадали точно)
    if (topic.quarter === 2) {
      const byTitle = resolveQ2ByTitle(title);
      if (byTitle) return byTitle;
      if (Q2_ORDER_MAP[topic.order_index]) {
        return Q2_ORDER_MAP[topic.order_index];
      }
    }

    // 2. Точное попадание по четверти и порядковому номеру программы 5 класса
    if (topic.quarter === 1 && Q1_ORDER_MAP[topic.order_index]) {
      return Q1_ORDER_MAP[topic.order_index];
    }
    if (topic.quarter === 3 && Q3_ORDER_MAP[topic.order_index]) {
      return Q3_ORDER_MAP[topic.order_index];
    }
    if (topic.quarter === 4 && Q4_ORDER_MAP[topic.order_index]) {
      return Q4_ORDER_MAP[topic.order_index];
    }

    // 3. Резервное распознавание по названию темы
    if (title.includes('итоговое повторение')) return 'q4_final_review';
    if (title.includes('эйлер') || (title.includes('текстов') && title.includes('множеств'))) {
      return 'q3_sets_venn_word';
    }
    if (title.includes('объединен') || title.includes('пересечен')) return 'q3_sets_ops';
    if (title.includes('множеств')) return 'q3_sets_intro';

    if (title.includes('разрезан') || title.includes('складыван')) return 'q4_cut_fold';
    if (title.includes('параллелепипед') || title.includes('развёртк') || title.includes('развертк')) {
      return 'q4_solid_net';
    }
    if (title.includes('статистическ')) return 'q4_statistics';
    if (title.includes('диаграмм')) return 'q4_diagrams';
    if (title.includes('окружност') || title.includes('сектор')) return 'q4_circle_sector';
    if (title.includes('многоугольник')) return 'q4_polygons';
    if (title.includes('угол') || title.includes('углов') || title.includes('транспортир')) {
      return 'q4_angles';
    }
    if (title.includes('процент')) {
      if (title.includes('текстов')) return 'q4_percent_word';
      if (title.includes('нахожден') || title.includes('отношен')) return 'q4_percent_calc';
      return 'q4_percent_intro';
    }

    if (title.includes('совместн') && title.includes('работ')) return 'q3_joint_work';
    if (title.includes('дроби от числа') || title.includes('числа по его дроби')) {
      return 'q3_frac_parts';
    }

    if (title.includes('десятичн')) {
      if (title.includes('округлен')) return 'q3_dec_round';
      if (title.includes('10, 100') && title.includes('умножен')) return 'q3_dec_mul_pow10';
      if (title.includes('10, 100') && title.includes('делен')) return 'q3_dec_div_pow10';
      if (title.includes('делен') && title.includes('натуральн')) return 'q3_dec_div_nat';
      if (title.includes('делен')) return 'q3_dec_div_dec';
      if (title.includes('умножен') && title.includes('натуральн')) return 'q3_dec_mul_nat';
      if (title.includes('умножен')) return 'q3_dec_mul_dec';
      if (title.includes('сложен') || title.includes('вычитан')) return 'q3_dec_add_sub';
      if (title.includes('координатн') || title.includes('сравнен')) return 'q3_dec_ray_cmp';
      if (title.includes('перевод')) return 'q3_dec_to_frac';
      return 'q3_dec_intro';
    }

    const q2Fallback = resolveQ2ByTitle(title);
    if (q2Fallback) return q2Fallback;

    if (title.includes('дроб')) return 'q2_add_sub_frac';
    if (title.includes('уравнен')) return 'q1_equations';
    if (title.includes('выражен')) return 'q1_expressions';
    if (title.includes('степен')) return 'q1_powers';
    if (title.includes('нод') || title.includes('нок')) return 'q1_gcd_lcm';
    if (title.includes('разложен')) return 'q1_factorization';
    if (title.includes('признак')) return 'q1_div_rules';
    if (title.includes('простые')) return 'q1_primes';
    if (title.includes('делител')) return 'q1_divisors';
    if (title.includes('последоват')) return 'q1_sequences';
    if (title.includes('формул')) return 'q1_formulas';
    if (title.includes('свойства арифметич')) return 'q1_properties';
    if (title.includes('координатн')) return 'q1_coord_ray';
  }

  const sim = topic?.sim_type || fallbackSimType || 'arithmetic';
  const simMap: Record<string, string> = {
    natural: 'q1_natural',
    coord_ray: 'q1_coord_ray',
    arithmetic: 'q1_properties',
    expressions: 'q1_expressions',
    equations: 'q1_equations',
    divisibility: 'q1_div_rules',
    powers: 'q1_powers',
    fractions_visual: 'q1_frac_intro',
    fractions_calc: 'q2_add_sub_frac',
    decimals: 'q3_dec_add_sub',
    sets: 'q3_sets_ops',
    percents: 'q4_percent_calc',
    percent_grid: 'q4_percent_intro',
    angles: 'q4_angles',
    diagrams: 'q4_diagrams',
  };

  return simMap[sim] || 'q1_properties';
}

export function generateFreshTask(
  generatorId: string,
  difficulty: TaskDifficulty,
  recentSignatures: readonly string[] = [],
  seed?: number
): GeneratedTask {
  const entry = ALL_GENERATORS[generatorId] || ALL_GENERATORS.q1_properties;
  const rng = createRng(seed);

  let task = entry.generate(difficulty, rng);
  if (seed !== undefined || recentSignatures.length === 0) {
    return task;
  }

  const recentSet = new Set(recentSignatures);
  const lastArchetype = extractArchetype(
    recentSignatures[recentSignatures.length - 1]
  );
  const recentArchetypes = new Set(
    recentSignatures.slice(-2).map(extractArchetype)
  );

  let bestFresh: GeneratedTask | null = null;
  let bestDiffLast: GeneratedTask | null = null;

  // До 24 попыток подобрать задачу новой механики (не совпадающую с 2 последними) и с новыми числами
  for (let attempt = 0; attempt < 24; attempt++) {
    const isFresh = !recentSet.has(task.signature);
    const arch = getTaskArchetype(task);

    if (isFresh && !recentArchetypes.has(arch)) {
      return task;
    }
    if (isFresh && arch !== lastArchetype && !bestDiffLast) {
      bestDiffLast = task;
    }
    if (isFresh && !bestFresh) {
      bestFresh = task;
    }

    task = entry.generate(difficulty, rng);
  }

  return bestDiffLast || bestFresh || task;
}
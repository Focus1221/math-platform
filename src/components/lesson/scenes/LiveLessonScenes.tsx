'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';
import { playSound } from '@/lib/audio/sound';
import type { Topic } from '@/types/db';

interface Props {
  topic: Topic;
  onCompleted?: () => void;
  onGoToPractice?: () => void;
}

type ScenePackId =
  | 'q1_natural'
  | 'q1_coord_ray'
  | 'q1_properties'
  | 'q1_expressions'
  | 'q1_equations'
  | 'q1_formulas'
  | 'q1_sequences'
  | 'q1_divisors'
  | 'q1_primes'
  | 'q1_div_props'
  | 'q1_div_rules'
  | 'q1_powers'
  | 'q1_factorization'
  | 'q1_gcd_lcm'
  | 'q1_frac_intro'
  | 'q1_frac_prop'
  | 'q1_frac_proper'
  | 'q1_mixed'
  | 'q1_frac_ray'
  | 'q2_common_compare'
  | 'q2_add_sub_frac'
  | 'q2_sub_nat'
  | 'q2_mixed_both'
  | 'q2_mul_recip'
  | 'q2_div_frac'
  | 'q3_frac_parts'
  | 'q3_joint_work'
  | 'q3_dec_intro'
  | 'q3_dec_to_frac'
  | 'q3_dec_ray_cmp'
  | 'q3_dec_add_sub'
  | 'q3_dec_mul_nat'
  | 'q3_dec_mul_dec'
  | 'q3_dec_div_nat'
  | 'q3_dec_div_dec'
  | 'q3_dec_pow10_mul'
  | 'q3_dec_pow10_div'
  | 'q3_dec_round'
  | 'q3_dec_word_seq'
  | 'q3_sets_intro'
  | 'q3_sets_ops'
  | 'q3_sets_venn_word'
  | 'q4_percent_intro'
  | 'q4_percent_calc'
  | 'q4_percent_word'
  | 'q4_angles'
  | 'q4_polygons'
  | 'q4_circle_sector'
  | 'q4_diagrams'
  | 'q4_statistics'
  | 'q4_solid_net'
  | 'q4_cut_fold';

interface PackStepDef {
  id: string;
  title: string;
}

interface DynamicSceneProps {
  pack: ScenePackId;
  stepId: string;
  onSolved: () => void;
}

function SceneLoaderBox() {
  return (
    <div className="min-h-[180px] rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-center text-xs font-bold text-slate-400 animate-pulse">
      Загружаем интерактивную сцену...
    </div>
  );
}

const LiveQuickCheck = dynamic(() => import('./LiveQuickCheck'), {
  loading: () => <SceneLoaderBox />,
});

const Q1ArithmeticPack = dynamic<DynamicSceneProps>(
  async () => {
    const m = await import('./Q1ArithmeticScenes');
    function Q1ArithmeticRenderer({ pack, stepId, onSolved }: DynamicSceneProps) {
      switch (pack) {
        case 'q1_natural':
          if (stepId === 'counter') return <m.SceneNaturalCounter />;
          if (stepId === 'even') return <m.SceneEvenSplit />;
          return <m.ScenePlaceValue />;
        case 'q1_coord_ray':
          if (stepId === 'point') return <m.SceneCoordRayPoint />;
          if (stepId === 'compare') return <m.SceneCoordCompare />;
          return <m.SceneDoubleInequality onSolved={onSolved} />;
        case 'q1_properties':
          return stepId === 'group' ? (
            <m.SceneSmartGrouping />
          ) : (
            <m.SceneDistributiveGrid />
          );
        case 'q1_expressions':
          return stepId === 'machine' ? (
            <m.SceneExpressionMachine />
          ) : (
            <m.SceneCombineTerms />
          );
        case 'q1_equations':
          return <m.SceneEquationBalance onSolved={onSolved} />;
        case 'q1_formulas':
          return stepId === 'motion' ? (
            <m.SceneMotionFormula />
          ) : (
            <m.ScenePerimeterArea />
          );
        case 'q1_sequences':
          return <m.SceneSequenceExplorer />;
        default:
          return null;
      }
    }
    return { default: Q1ArithmeticRenderer };
  },
  { loading: () => <SceneLoaderBox /> }
);

const Q1DivisibilityPack = dynamic<DynamicSceneProps>(
  async () => {
    const m = await import('./Q1DivisibilityScenes');
    function Q1DivisibilityRenderer({ pack }: DynamicSceneProps) {
      switch (pack) {
        case 'q1_divisors':
          return <m.SceneDivisorRectangles />;
        case 'q1_primes':
          return <m.ScenePrimeSieve />;
        case 'q1_div_props':
          return <m.SceneDivisibilityProperties />;
        case 'q1_div_rules':
          return <m.SceneDivisibilityScanner />;
        case 'q1_powers':
          return <m.ScenePowerVisualizer />;
        case 'q1_factorization':
          return <m.SceneFactorTree />;
        case 'q1_gcd_lcm':
          return <m.SceneGcdLcmVisualizer />;
        default:
          return null;
      }
    }
    return { default: Q1DivisibilityRenderer };
  },
  { loading: () => <SceneLoaderBox /> }
);

const Q1FractionsPack = dynamic<DynamicSceneProps>(
  async () => {
    const m = await import('./Q1FractionsScenes');
    function Q1FractionsRenderer({ pack }: DynamicSceneProps) {
      switch (pack) {
        case 'q1_frac_intro':
          return <m.SceneFractionBar />;
        case 'q1_frac_prop':
          return <m.SceneEquivalentFractions />;
        case 'q1_frac_proper':
          return <m.SceneProperImproper />;
        case 'q1_mixed':
          return <m.SceneMixedConverter />;
        case 'q1_frac_ray':
          return <m.SceneFractionRay />;
        default:
          return null;
      }
    }
    return { default: Q1FractionsRenderer };
  },
  { loading: () => <SceneLoaderBox /> }
);

const Q2FractionsCalcPack = dynamic<DynamicSceneProps>(
  async () => {
    const m = await import('./Q2FractionsCalcScenes');
    function Q2FractionsCalcRenderer({ pack, stepId }: DynamicSceneProps) {
      switch (pack) {
        case 'q2_common_compare':
          return <m.SceneCommonDenominator />;
        case 'q2_add_sub_frac':
          return <m.SceneFracAddSub />;
        case 'q2_sub_nat':
          return <m.SceneMixedSubBorrow />;
        case 'q2_mixed_both':
          return stepId === 'addmix' ? (
            <m.SceneMixedAddCarry />
          ) : (
            <m.SceneMixedSubBorrow />
          );
        case 'q2_mul_recip':
          return stepId === 'mulgrid' ? (
            <m.SceneFracMultiplyGrid />
          ) : (
            <m.SceneReciprocalFlip />
          );
        case 'q2_div_frac':
          return <m.SceneFracDivision />;
        default:
          return null;
      }
    }
    return { default: Q2FractionsCalcRenderer };
  },
  { loading: () => <SceneLoaderBox /> }
);

const Q3DecimalsSetsPack = dynamic<DynamicSceneProps>(
  async () => {
    const m = await import('./Q3DecimalsSetsScenes');
    function Q3DecimalsSetsRenderer({ pack }: DynamicSceneProps) {
      switch (pack) {
        case 'q3_frac_parts':
          return <m.SceneFractionPartsBar />;
        case 'q3_joint_work':
          return <m.SceneJointWorkPipes />;
        case 'q3_dec_intro':
          return <m.SceneDecimalPlaceValue />;
        case 'q3_dec_to_frac':
          return <m.SceneDecimalFracBridge />;
        case 'q3_dec_ray_cmp':
          return <m.SceneDecimalRayCompare />;
        case 'q3_dec_add_sub':
          return <m.SceneDecimalColumnAddSub />;
        case 'q3_dec_mul_nat':
          return <m.SceneDecimalMultiplyCounter initialMode="nat" />;
        case 'q3_dec_mul_dec':
          return <m.SceneDecimalMultiplyCounter initialMode="dec" />;
        case 'q3_dec_div_nat':
          return <m.SceneDecimalDivideShift initialMode="nat" />;
        case 'q3_dec_div_dec':
          return <m.SceneDecimalDivideShift initialMode="dec" />;
        case 'q3_dec_pow10_mul':
          return <m.SceneRunningComma initialMode="mul" />;
        case 'q3_dec_pow10_div':
          return <m.SceneRunningComma initialMode="div" />;
        case 'q3_dec_round':
          return <m.SceneDecimalRoundingHill />;
        case 'q3_dec_word_seq':
          return <m.SceneDecimalSequenceShop />;
        case 'q3_sets_intro':
          return <m.SceneSetMembership />;
        case 'q3_sets_ops':
          return <m.SceneSetsOperationsInteractive />;
        case 'q3_sets_venn_word':
          return <m.SceneVennWordBuilder />;
        default:
          return null;
      }
    }
    return { default: Q3DecimalsSetsRenderer };
  },
  { loading: () => <SceneLoaderBox /> }
);

const Q4GeometryPercentPack = dynamic<DynamicSceneProps>(
  async () => {
    const m = await import('./Q4GeometryPercentScenes');
    function Q4GeometryPercentRenderer({ pack }: DynamicSceneProps) {
      switch (pack) {
        case 'q4_percent_intro':
          return <m.ScenePercentSquare />;
        case 'q4_percent_calc':
          return <m.ScenePercentThreeTypes />;
        case 'q4_percent_word':
          return <m.SceneDiscountTag />;
        case 'q4_angles':
          return <m.SceneAngleClassifier />;
        case 'q4_polygons':
          return <m.ScenePolygonBuilder />;
        case 'q4_circle_sector':
          return <m.SceneCircleSectorBuilder />;
        case 'q4_diagrams':
          return <m.SceneDiagramsSwitch />;
        case 'q4_statistics':
          return <m.SceneStatisticsLab />;
        case 'q4_solid_net':
          return <m.SceneCubeNetExplorer />;
        case 'q4_cut_fold':
          return <m.SceneCutFoldShapes />;
        default:
          return null;
      }
    }
    return { default: Q4GeometryPercentRenderer };
  },
  { loading: () => <SceneLoaderBox /> }
);

const PACK_STEPS: Record<ScenePackId, PackStepDef[]> = {
  // 1 четверть
  q1_natural: [
    { id: 'counter', title: '1. Что такое натуральные' },
    { id: 'even', title: '2. 128 саженцев · Чётность' },
    { id: 'place', title: '3. Зачем нужен 0' },
    { id: 'check', title: '4. Проверь себя' },
  ],
  q1_coord_ray: [
    { id: 'point', title: '1. Точка на луче' },
    { id: 'compare', title: '2. Кто правее — тот больше' },
    { id: 'ineq', title: '3. Двойное неравенство' },
    { id: 'check', title: '4. Проверь себя' },
  ],
  q1_properties: [
    { id: 'group', title: '1. Удобная группировка' },
    { id: 'dist', title: '2. Распределительный закон' },
    { id: 'check', title: '3. Проверь себя' },
  ],
  q1_expressions: [
    { id: 'machine', title: '1. Машина выражений' },
    { id: 'terms', title: '2. Упрощение (подобные)' },
    { id: 'check', title: '3. Проверь себя' },
  ],
  q1_equations: [
    { id: 'balance', title: '1. Уравнение как весы' },
    { id: 'check', title: '2. Проверь себя' },
  ],
  q1_formulas: [
    { id: 'motion', title: '1. Формула пути S = v · t' },
    { id: 'area', title: '2. Периметр и площадь' },
    { id: 'check', title: '3. Проверь себя' },
  ],
  q1_sequences: [
    { id: 'explorer', title: '1. Правила последовательностей' },
    { id: 'check', title: '2. Проверь себя' },
  ],
  q1_divisors: [
    { id: 'rects', title: '1. Делители и кратные' },
    { id: 'check', title: '2. Проверь себя' },
  ],
  q1_primes: [
    { id: 'sieve', title: '1. Решето Эратосфена' },
    { id: 'check', title: '2. Проверь себя' },
  ],
  q1_div_props: [
    { id: 'props', title: '1. Делимость суммы и произведения' },
    { id: 'check', title: '2. Проверь себя' },
  ],
  q1_div_rules: [
    { id: 'scanner', title: '1. Сканер на 2, 3, 5, 9, 10' },
    { id: 'check', title: '2. Проверь себя' },
  ],
  q1_powers: [
    { id: 'cubes', title: '1. Квадрат и куб числа' },
    { id: 'check', title: '2. Проверь себя' },
  ],
  q1_factorization: [
    { id: 'tree', title: '1. Разложение столбиком' },
    { id: 'check', title: '2. Проверь себя' },
  ],
  q1_gcd_lcm: [
    { id: 'circles', title: '1. Секрет НОД и НОК' },
    { id: 'check', title: '2. Проверь себя' },
  ],
  q1_frac_intro: [
    { id: 'bar', title: '1. Части дроби' },
    { id: 'check', title: '2. Проверь себя' },
  ],
  q1_frac_prop: [
    { id: 'equiv', title: '1. Равные дроби на полосках' },
    { id: 'check', title: '2. Проверь себя' },
  ],
  q1_frac_proper: [
    { id: 'proper', title: '1. Сравнение с 1 целой' },
    { id: 'check', title: '2. Проверь себя' },
  ],
  q1_mixed: [
    { id: 'mixed', title: '1. Целые части и остаток' },
    { id: 'check', title: '2. Проверь себя' },
  ],
  q1_frac_ray: [
    { id: 'ray', title: '1. Дроби на координатном луче' },
    { id: 'check', title: '2. Проверь себя' },
  ],

  // 2 четверть
  q2_common_compare: [
    { id: 'common', title: '1. Общий знаменатель на полосках' },
    { id: 'check', title: '2. Проверь себя' },
  ],
  q2_add_sub_frac: [
    { id: 'addsub', title: '1. Сложение и вычитание дробей' },
    { id: 'check', title: '2. Проверь себя' },
  ],
  q2_sub_nat: [
    { id: 'submix', title: '1. Разламываем 1 целую на доли' },
    { id: 'check', title: '2. Проверь себя' },
  ],
  q2_mixed_both: [
    { id: 'addmix', title: '1. Сложение и переполнение целых' },
    { id: 'submix', title: '2. Вычитание с займом 1 целой' },
    { id: 'check', title: '3. Проверь себя' },
  ],
  q2_mul_recip: [
    { id: 'mulgrid', title: '1. Умножение дробей на сетке' },
    { id: 'recip', title: '2. Взаимно обратные числа' },
    { id: 'check', title: '3. Проверь себя' },
  ],
  q2_div_frac: [
    { id: 'divfrac', title: '1. Смысл и правило деления дробей' },
    { id: 'check', title: '2. Проверь себя' },
  ],

  // 3 четверть
  q3_frac_parts: [
    { id: 'parts', title: '1. Дробь от числа и число по дроби' },
    { id: 'check', title: '2. Проверь себя' },
  ],
  q3_joint_work: [
    { id: 'pipes', title: '1. Бассейн и две трубы' },
    { id: 'check', title: '2. Проверь себя' },
  ],
  q3_dec_intro: [
    { id: 'decplace', title: '1. Разряды после запятой' },
    { id: 'check', title: '2. Проверь себя' },
  ],
  q3_dec_to_frac: [
    { id: 'bridge', title: '1. Мост десятичных и обыкновенных' },
    { id: 'check', title: '2. Проверь себя' },
  ],
  q3_dec_ray_cmp: [
    { id: 'decray', title: '1. Луч и ловушки сравнения' },
    { id: 'check', title: '2. Проверь себя' },
  ],
  q3_dec_add_sub: [
    { id: 'deccol', title: '1. Запятая под запятой' },
    { id: 'check', title: '2. Проверь себя' },
  ],
  q3_dec_mul_nat: [
    { id: 'decmulnat', title: '1. Умножение на натуральное' },
    { id: 'check', title: '2. Проверь себя' },
  ],
  q3_dec_mul_dec: [
    { id: 'decmuldec', title: '1. Счётчик знаков после запятой' },
    { id: 'check', title: '2. Проверь себя' },
  ],
  q3_dec_div_nat: [
    { id: 'decdivnat', title: '1. Деление на натуральное' },
    { id: 'check', title: '2. Проверь себя' },
  ],
  q3_dec_div_dec: [
    { id: 'decdivdec', title: '1. Перенос запятой при делении' },
    { id: 'check', title: '2. Проверь себя' },
  ],
  q3_dec_pow10_mul: [
    { id: 'commamul', title: '1. Бегущая запятая (× 10 и 0,1)' },
    { id: 'check', title: '2. Проверь себя' },
  ],
  q3_dec_pow10_div: [
    { id: 'commadiv', title: '1. Бегущая запятая (÷ 10 и 0,1)' },
    { id: 'check', title: '2. Проверь себя' },
  ],
  q3_dec_round: [
    { id: 'roundhill', title: '1. Горка округления' },
    { id: 'check', title: '2. Проверь себя' },
  ],
  q3_dec_word_seq: [
    { id: 'decseq', title: '1. Последовательности из дробей' },
    { id: 'check', title: '2. Проверь себя' },
  ],
  q3_sets_intro: [
    { id: 'setin', title: '1. Элементы и знаки ∈ / ∉' },
    { id: 'check', title: '2. Проверь себя' },
  ],
  q3_sets_ops: [
    { id: 'setops', title: '1. Пересечение (∩) и объединение (∪)' },
    { id: 'check', title: '2. Проверь себя' },
  ],
  q3_sets_venn_word: [
    { id: 'vennword', title: '1. Задачи на круги Эйлера–Венна' },
    { id: 'check', title: '2. Проверь себя' },
  ],

  // 4 четверть
  q4_percent_intro: [
    { id: 'pctsq', title: '1. Сетка 10×10 и перевод в дроби' },
    { id: 'check', title: '2. Проверь себя' },
  ],
  q4_percent_calc: [
    { id: 'pct3', title: '1. Три главные задачи на %' },
    { id: 'check', title: '2. Проверь себя' },
  ],
  q4_percent_word: [
    { id: 'pcttag', title: '1. Ценник скидки и наценки в тенге' },
    { id: 'check', title: '2. Проверь себя' },
  ],
  q4_angles: [
    { id: 'ang', title: '1. Живой классификатор углов' },
    { id: 'check', title: '2. Проверь себя' },
  ],
  q4_polygons: [
    { id: 'poly', title: '1. Конструктор многоугольников' },
    { id: 'check', title: '2. Проверь себя' },
  ],
  q4_circle_sector: [
    { id: 'circ', title: '1. Радиус, диаметр и сектор' },
    { id: 'check', title: '2. Проверь себя' },
  ],
  q4_diagrams: [
    { id: 'diag', title: '1. Круговая, столбчатая и линейная' },
    { id: 'check', title: '2. Проверь себя' },
  ],
  q4_statistics: [
    { id: 'stat', title: '1. Среднее, размах и мода' },
    { id: 'check', title: '2. Проверь себя' },
  ],
  q4_solid_net: [
    { id: 'cube', title: '1. Интерактивная развёртка куба' },
    { id: 'check', title: '2. Проверь себя' },
  ],
  q4_cut_fold: [
    { id: 'cut', title: '1. Секрет разрезания и складывания' },
    { id: 'check', title: '2. Проверь себя' },
  ],
};

const Q1_ARITHMETIC_SET = new Set<ScenePackId>([
  'q1_natural',
  'q1_coord_ray',
  'q1_properties',
  'q1_expressions',
  'q1_equations',
  'q1_formulas',
  'q1_sequences',
]);

const Q1_DIVISIBILITY_SET = new Set<ScenePackId>([
  'q1_divisors',
  'q1_primes',
  'q1_div_props',
  'q1_div_rules',
  'q1_powers',
  'q1_factorization',
  'q1_gcd_lcm',
]);

const Q1_FRACTIONS_SET = new Set<ScenePackId>([
  'q1_frac_intro',
  'q1_frac_prop',
  'q1_frac_proper',
  'q1_mixed',
  'q1_frac_ray',
]);

export function detectScenePack(topic: Topic): ScenePackId | null {
  const title = topic.title.toLowerCase();

  // На темах СОЧ и итоговом повторении оставляем конспект/слайды
  if (title.includes('соч') || title.includes('итоговое повторение')) {
    return null;
  }

  // 3 четверть — Множества проверяем РАНЬШЕ диаграмм, т.к. тема 45 содержит слово «диаграмма»
  if (title.includes('эйлер') || (title.includes('текстов') && title.includes('множеств'))) {
    return 'q3_sets_venn_word';
  }
  if (title.includes('объединен') || title.includes('пересечен')) {
    return 'q3_sets_ops';
  }
  if (title.includes('множеств')) {
    return 'q3_sets_intro';
  }

  // 4 четверть — Проценты, геометрия, диаграммы, развёртки (№47–56)
  if (title.includes('разрезан') || title.includes('складыван')) {
    return 'q4_cut_fold';
  }
  if (title.includes('параллелепипед') || title.includes('развёртк') || title.includes('развертк')) {
    return 'q4_solid_net';
  }
  if (title.includes('статистическ')) return 'q4_statistics';
  if (title.includes('диаграмм')) return 'q4_diagrams';
  if (title.includes('окружност') || title.includes('сектор')) {
    return 'q4_circle_sector';
  }
  if (title.includes('многоугольник')) return 'q4_polygons';
  if (title.includes('угол') || title.includes('углов') || title.includes('транспортир')) {
    return 'q4_angles';
  }
  if (title.includes('процент')) {
    if (title.includes('текстов')) return 'q4_percent_word';
    if (title.includes('нахожден') || title.includes('отношен')) return 'q4_percent_calc';
    return 'q4_percent_intro';
  }

  // 3 четверть — Текстовые задачи на дроби (№29–30)
  if (title.includes('совместн') && title.includes('работ')) {
    return 'q3_joint_work';
  }
  if (title.includes('дроби от числа') || title.includes('числа по его дроби')) {
    return 'q3_frac_parts';
  }

  // 3 четверть — Десятичные дроби (№31–42)
  if (title.includes('последовательност') && title.includes('дроб')) {
    return 'q3_dec_word_seq';
  }
  if (title.includes('десятичн')) {
    if (title.includes('округлен')) return 'q3_dec_round';
    if (title.includes('10, 100') && title.includes('умножен')) return 'q3_dec_pow10_mul';
    if (title.includes('10, 100') && title.includes('делен')) return 'q3_dec_pow10_div';
    if (title.includes('делен') && title.includes('натуральн')) return 'q3_dec_div_nat';
    if (title.includes('делен')) return 'q3_dec_div_dec';
    if (title.includes('умножен') && title.includes('натуральн')) return 'q3_dec_mul_nat';
    if (title.includes('умножен')) return 'q3_dec_mul_dec';
    if (title.includes('сложен') || title.includes('вычитан')) return 'q3_dec_add_sub';
    if (title.includes('координатн') || title.includes('сравнен')) return 'q3_dec_ray_cmp';
    if (title.includes('перевод')) return 'q3_dec_to_frac';
    return 'q3_dec_intro';
  }

  // 2 четверть — Действия над обыкновенными дробями (№21–27)
  if (title.includes('делен') && (title.includes('дроб') || title.includes('смешан'))) {
    return 'q2_div_frac';
  }
  if (
    title.includes('взаимно обратн') ||
    (title.includes('умножен') && (title.includes('дроб') || title.includes('смешан')))
  ) {
    return 'q2_mul_recip';
  }
  if (title.includes('вычитан') && title.includes('натуральн') && title.includes('дроб')) {
    return 'q2_sub_nat';
  }
  if (title.includes('смешан') && (title.includes('сложен') || title.includes('вычитан'))) {
    return 'q2_mixed_both';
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

  // 1 четверть — Глава 5.1С Обыкновенные дроби (№15–19)
  if (title.includes('координатн') && title.includes('дроб')) return 'q1_frac_ray';
  if (title.includes('основное свойство') && title.includes('дроб')) return 'q1_frac_prop';
  if (title.includes('правильн') && title.includes('неправильн')) return 'q1_frac_proper';
  if (title.includes('смешанн')) return 'q1_mixed';
  if (title.includes('обыкновенн') && title.includes('чтение')) return 'q1_frac_intro';

  // 1 четверть — Глава 5.1В Делимость (№8–14)
  if (title.includes('нод') || title.includes('нок')) return 'q1_gcd_lcm';
  if (title.includes('разложен') && title.includes('множител')) return 'q1_factorization';
  if (title.includes('степень') && title.includes('натуральн')) return 'q1_powers';
  if (title.includes('признаки делимости')) return 'q1_div_rules';
  if (title.includes('свойства делимости')) return 'q1_div_props';
  if (title.includes('простые и составные')) return 'q1_primes';
  if (title.includes('делители и кратные')) return 'q1_divisors';

  // 1 четверть — Глава 5.1А Натуральные числа и нуль (№1–7)
  if (title.includes('последовательност') && title.includes('натуральн')) return 'q1_sequences';
  if (title.includes('формул')) return 'q1_formulas';
  if (title.includes('уравнен') && !title.includes('квадратн') && !title.includes('систем')) {
    return 'q1_equations';
  }
  if (title.includes('буквенн') || title.includes('упрощение выражен')) return 'q1_expressions';
  if (title.includes('свойства арифметических')) return 'q1_properties';
  if (topic.sim_type === 'coord_ray' || title.includes('координатн')) return 'q1_coord_ray';
  if (
    title.includes('нуль') ||
    (topic.quarter === 1 && topic.order_index === 1 && title.includes('натуральн'))
  ) {
    return 'q1_natural';
  }

  return null;
}

export default function LiveLessonScenes({
  topic,
  onCompleted,
  onGoToPractice,
}: Props) {
  const pack = detectScenePack(topic);
  const [step, setStep] = useState(0);
  const [completed, setCompleted] = useState(false);

  if (!pack) return null;

  const activePack: ScenePackId = pack;
  const steps = PACK_STEPS[activePack];
  const totalSteps = steps.length;
  const safeStep = Math.min(step, totalSteps - 1);
  const currentStepId = steps[safeStep].id;

  function markComplete() {
    if (!completed) {
      setCompleted(true);
      onCompleted?.();
    }
  }

  function renderStepContent() {
    if (currentStepId === 'check') {
      return <LiveQuickCheck topic={topic} onAllCorrect={markComplete} />;
    }

    if (Q1_ARITHMETIC_SET.has(activePack)) {
      return (
        <Q1ArithmeticPack
          pack={activePack}
          stepId={currentStepId}
          onSolved={markComplete}
        />
      );
    }
    if (Q1_DIVISIBILITY_SET.has(activePack)) {
      return (
        <Q1DivisibilityPack
          pack={activePack}
          stepId={currentStepId}
          onSolved={markComplete}
        />
      );
    }
    if (Q1_FRACTIONS_SET.has(activePack)) {
      return (
        <Q1FractionsPack
          pack={activePack}
          stepId={currentStepId}
          onSolved={markComplete}
        />
      );
    }
    if (activePack.startsWith('q2_')) {
      return (
        <Q2FractionsCalcPack
          pack={activePack}
          stepId={currentStepId}
          onSolved={markComplete}
        />
      );
    }
    if (activePack.startsWith('q3_')) {
      return (
        <Q3DecimalsSetsPack
          pack={activePack}
          stepId={currentStepId}
          onSolved={markComplete}
        />
      );
    }
    return (
      <Q4GeometryPercentPack
        pack={activePack}
        stepId={currentStepId}
        onSolved={markComplete}
      />
    );
  }

  return (
    <div className="bg-white rounded-3xl border-2 border-indigo-100 shadow-xs p-4 sm:p-5 space-y-4">
      {/* Прогресс-сегменты шагов */}
      {totalSteps > 1 && (
        <div className="flex items-center gap-1.5">
          {steps.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                playSound('click');
                setStep(idx);
              }}
              className={`flex-1 h-2.5 rounded-full transition-all ${
                idx === safeStep
                  ? s.id === 'check'
                    ? 'bg-violet-600'
                    : 'bg-indigo-600'
                  : idx < safeStep
                    ? 'bg-emerald-400'
                    : 'bg-slate-200 hover:bg-slate-300'
              }`}
              title={s.title}
            />
          ))}
        </div>
      )}

      {/* Содержимое активной сцены */}
      <div key={`${activePack}-${currentStepId}`} className="animate-pop">
        {renderStepContent()}
      </div>

      {/* Нижняя навигация */}
      <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
        <button
          type="button"
          disabled={safeStep === 0}
          onClick={() => {
            playSound('click');
            setStep((s) => Math.max(0, s - 1));
          }}
          className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-extrabold whitespace-nowrap shrink-0 disabled:opacity-45 transition"
        >
          ← Назад
        </button>

        <span className="text-[11px] font-bold text-slate-500 truncate">
          {steps[safeStep].title}
        </span>

        {safeStep < totalSteps - 1 ? (
          <button
            type="button"
            onClick={() => {
              playSound('click');
              setStep((s) => Math.min(totalSteps - 1, s + 1));
            }}
            className="btn-tactile px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 border-indigo-800 text-white text-xs font-extrabold"
          >
            Дальше →
          </button>
        ) : (
          <div className="flex items-center gap-2">
            {!completed && (
              <span className="hidden sm:inline text-[11px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg">
                ⭐ Реши мини-проверку выше для звезды
              </span>
            )}
            <button
              type="button"
              onClick={() => {
                playSound('click');
                onGoToPractice?.();
              }}
              className="btn-tactile px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 border-emerald-800 text-white text-xs font-extrabold"
            >
              🎮 В тренажёр →
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
import { gcd, lcm } from '@/lib/math/utils';
import type {
  GeneratedTask,
  GeneratorEntry,
  MathRng,
  TaskDifficulty,
} from './types';

function reduceFrac(n: number, d: number): [number, number] {
  const g = gcd(n, d);
  return [n / g, d / g];
}

function formatImproperPlain(n: number, d: number): string {
  const [rn, rd] = reduceFrac(n, d);
  return rd === 1 ? String(rn) : `${rn}/${rd}`;
}

function formatMixedPlain(n: number, d: number): string {
  const [rn, rd] = reduceFrac(n, d);
  if (rd === 1) return String(rn);
  if (rn < rd) return `${rn}/${rd}`;
  const w = Math.floor(rn / rd);
  const r = rn % rd;
  return `${w} ${r}/${rd}`;
}

function formatMixedLatex(n: number, d: number): string {
  const [rn, rd] = reduceFrac(n, d);
  if (rd === 1) return String(rn);
  if (rn < rd) return `\\frac{${rn}}{${rd}}`;
  const w = Math.floor(rn / rd);
  const r = rn % rd;
  return `${w}\\frac{${r}}{${rd}}`;
}

function buildAcceptedFracForms(n: number, d: number): string[] {
  const set = new Set<string>();
  const [rn, rd] = reduceFrac(n, d);

  if (rd === 1) {
    set.add(String(rn));
  } else {
    set.add(`${rn}/${rd}`);
    if (rn > rd) {
      const w = Math.floor(rn / rd);
      const r = rn % rd;
      set.add(`${w} ${r}/${rd}`);
    }
  }

  // Также засчитываем несокращённый вариант при совпадении
  if (d !== rd) {
    set.add(`${n}/${d}`);
    if (n > d && n % d !== 0) {
      set.add(`${Math.floor(n / d)} ${n % d}/${d}`);
    }
  }

  return Array.from(set);
}

/* ============================================================================
   21. Приведение к общему знаменателю. Сравнение дробей и смешанных чисел
   ============================================================================ */
function genCommonCompare(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    const dens = [2, 3, 4, 5, 6, 8, 9, 10];
    const d1 = rng.pick(dens);
    const d2 = rng.pick(dens.filter((x) => x !== d1));
    const n1 = rng.int(1, d1 - 1);
    const n2 = rng.int(1, d2 - 1);
    const L = lcm(d1, d2);
    const m1 = n1 * (L / d1);
    const m2 = n2 * (L / d2);
    const sign = m1 < m2 ? '<' : m1 > m2 ? '>' : '=';

    return {
      signature: `q2-cmp-${n1}-${d1}-${n2}-${d2}`,
      kind: 'choice',
      prompt: `Сравни обыкновенные дроби (выбери верный знак): $$\\frac{${n1}}{${d1}} \\;\\square\\; \\frac{${n2}}{${d2}}$$`,
      options: ['<', '=', '>'],
      answer: sign,
      hint: `Приведи обе дроби к общему знаменателю $\\text{НОК}(${d1}; ${d2}) = ${L}$ и сравни числители.`,
      steps: [
        `Общий знаменатель: $\\text{НОК}(${d1}; ${d2}) = ${L}$.`,
        `Дополнительные множители: $${L / d1}$ и $${L / d2}$ → $\\frac{${m1}}{${L}}$ и $\\frac{${m2}}{${L}}$.`,
        `Сравниваем числители: $${m1} ${sign} ${m2}$, значит ответ **$${sign}$**.`,
      ],
      visual: {
        kind: 'fraction_bar',
        numerator: n1,
        denominator: d1,
        compareNumerator: n2,
        compareDenominator: d2,
        label: `Сравнение ${n1}/${d1} и ${n2}/${d2}`,
      },
      skillLabel: 'Сравнение дробей',
    };
  }

  if (diff === 'standard') {
    const pairs: [number, number][] = [
      [4, 6],
      [6, 9],
      [6, 8],
      [8, 12],
      [9, 12],
      [10, 15],
      [12, 18],
      [4, 10],
      [6, 15],
      [14, 21],
    ];
    const [d1, d2] = rng.pick(pairs);
    const n1 = rng.int(1, d1 - 1);
    const n2 = rng.int(1, d2 - 1);
    const L = lcm(d1, d2);

    if (rng.int(0, 1) === 0) {
      return {
        signature: `q2-lcd-${d1}-${d2}`,
        kind: 'input',
        prompt: `Найди **наименьший общий знаменатель** (НОЗ) для дробей $\\frac{${n1}}{${d1}}$ и $\\frac{${n2}}{${d2}}$:`,
        answer: String(L),
        placeholder: 'НОЗ = ...',
        hint: `Наименьший общий знаменатель равен $\\text{НОК}(${d1}; ${d2})$.`,
        steps: [
          `Ищем наименьшее число, которое делится и на $${d1}$, и на $${d2}$.`,
          `$\\text{НОК}(${d1}; ${d2}) = ${L}$.`,
        ],
        skillLabel: 'Наименьший общий знаменатель',
      };
    }

    const k = L / d1;
    const newNum = n1 * k;
    return {
      signature: `q2-conv-${n1}-${d1}-${L}`,
      kind: 'input',
      prompt: `Приведи дробь $\\frac{${n1}}{${d1}}$ к знаменателю **$${L}$**. Запиши новый **числитель**:`,
      answer: String(newNum),
      placeholder: 'Числитель...',
      hint: `Найди дополнительный множитель ($${L} : ${d1} = ${k}$) и умножь на него числитель $${n1}$.`,
      steps: [
        `Дополнительный множитель: $${L} : ${d1} = ${k}$.`,
        `Новый числитель: $${n1} \\cdot ${k} = ${newNum}$ (получим $\\frac{${newNum}}{${L}}$).`,
      ],
      skillLabel: 'Приведение к знаменателю',
    };
  }

  // pro: сравнение смешанных чисел с одинаковой целой частью
  const w = rng.int(2, 9);
  const dens = [3, 4, 5, 6, 7, 8, 9, 12];
  const d1 = rng.pick(dens);
  const d2 = rng.pick(dens.filter((x) => x !== d1));
  const n1 = rng.int(1, d1 - 1);
  let n2 = rng.int(1, d2 - 1);
  if (n1 * d2 === n2 * d1) {
    n2 = n2 < d2 - 1 ? n2 + 1 : 1;
  }
  const L = lcm(d1, d2);
  const m1 = n1 * (L / d1);
  const m2 = n2 * (L / d2);
  const sign = m1 < m2 ? '<' : m1 > m2 ? '>' : '=';

  return {
    signature: `q2-cmp-mix-${w}-${n1}-${d1}-${n2}-${d2}`,
    kind: 'choice',
    prompt: `Сравни смешанные числа: $$${w}\\frac{${n1}}{${d1}} \\;\\square\\; ${w}\\frac{${n2}}{${d2}}$$`,
    options: ['<', '=', '>'],
    answer: sign,
    hint: `Целые части равны ($${w} = ${w}$), поэтому сравни дробные части $\\frac{${n1}}{${d1}}$ и $\\frac{${n2}}{${d2}}$, приведя их к знаменателю $${L}$.`,
    steps: [
      `Целые части одинаковые ($${w}$), сравниваем дробные части.`,
      `Общий знаменатель: $${L}$ → $\\frac{${m1}}{${L}}$ и $\\frac{${m2}}{${L}}$.`,
      `Так как $${m1} ${sign} ${m2}$, то $${w}\\frac{${n1}}{${d1}} ${sign} ${w}\\frac{${n2}}{${d2}}$.`,
    ],
    skillLabel: 'Сравнение смешанных чисел',
  };
}

/* ============================================================================
   22. Сложение и вычитание обыкновенных дробей
   ============================================================================ */
function genAddSubFrac(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    const d = rng.pick([5, 6, 7, 8, 9, 10, 12]);
    if (rng.int(0, 1) === 0) {
      const a = rng.int(1, d - 1);
      const bChoices = Array.from({ length: d - 1 }, (_, i) => i + 1).filter(
        (v) => v !== a
      );
      const b = rng.pick(bChoices);
      const sum = a + b;
      const ans = formatMixedPlain(sum, d);
      return {
        signature: `q2-as-same-add-${a}-${b}-${d}`,
        kind: 'input',
        prompt: `Вычисли сумму дробей с одинаковыми знаменателями: $$\\frac{${a}}{${d}} + \\frac{${b}}{${d}}$$`,
        answer: ans,
        acceptedAnswers: buildAcceptedFracForms(sum, d),
        placeholder: 'Например: 3/4 или 1 1/2',
        hint: `Сложи числители ($${a} + ${b}$), знаменатель $${d}$ оставь прежним. Если можно — сократи и выдели целую часть.`,
        steps: [
          `Складываем числители: $\\frac{${a} + ${b}}{${d}} = \\frac{${sum}}{${d}}$.`,
          `Упрощаем ответ: **$${formatMixedLatex(sum, d)}$**.`,
        ],
        skillLabel: 'Сложение дробей',
      };
    }

    const a = rng.int(3, d - 1);
    const b = rng.int(1, a - 1);
    const res = a - b;
    const ans = formatImproperPlain(res, d);
    return {
      signature: `q2-as-same-sub-${a}-${b}-${d}`,
      kind: 'input',
      prompt: `Вычисли разность дробей: $$\\frac{${a}}{${d}} - \\frac{${b}}{${d}}$$`,
      answer: ans,
      acceptedAnswers: buildAcceptedFracForms(res, d),
      placeholder: 'a/b',
      hint: `Вычти числители ($${a} - ${b}$), а знаменатель оставь $${d}$.`,
      steps: [
        `Вычитаем числители: $\\frac{${a} - ${b}}{${d}} = \\frac{${res}}{${d}}$.`,
        gcd(res, d) > 1
          ? `Сокращаем на $${gcd(res, d)}$ → **$${formatMixedLatex(res, d)}$**.`
          : `Ответ: **$${formatMixedLatex(res, d)}$**.`,
      ],
      skillLabel: 'Вычитание дробей',
    };
  }

  if (diff === 'standard') {
    const pairs: [number, number][] = [
      [2, 3],
      [2, 5],
      [3, 4],
      [3, 5],
      [4, 5],
      [4, 6],
      [3, 6],
      [4, 8],
      [6, 9],
      [5, 10],
      [6, 8],
    ];
    const [d1, d2] = rng.pick(pairs);
    const L = lcm(d1, d2);
    const isAdd = rng.int(0, 1) === 0;

    if (isAdd) {
      const a = rng.int(1, d1 - 1);
      const b = rng.int(1, d2 - 1);
      const m1 = a * (L / d1);
      const m2 = b * (L / d2);
      const top = m1 + m2;
      const ans = formatMixedPlain(top, L);
      return {
        signature: `q2-as-diff-add-${a}-${d1}-${b}-${d2}`,
        kind: 'input',
        prompt: `Сложи дроби с разными знаменателями: $$\\frac{${a}}{${d1}} + \\frac{${b}}{${d2}}$$`,
        answer: ans,
        acceptedAnswers: buildAcceptedFracForms(top, L),
        placeholder: 'a/b или c a/b',
        hint: `Приведи дроби к общему знаменателю $\\text{НОК}(${d1}; ${d2}) = ${L}$.`,
        steps: [
          `Общий знаменатель: $${L}$.`,
          `$\\frac{${m1}}{${L}} + \\frac{${m2}}{${L}} = \\frac{${top}}{${L}}$.`,
          `После упрощения: **$${formatMixedLatex(top, L)}$**.`,
        ],
        skillLabel: 'Разные знаменатели (+)',
      };
    }

    // Вычитание с гарантированно положительным результатом
    let a = rng.int(1, d1 - 1);
    let b = rng.int(1, d2 - 1);
    let m1 = a * (L / d1);
    let m2 = b * (L / d2);
    if (m1 === m2) {
      a = d1 - 1;
      b = 1;
      m1 = a * (L / d1);
      m2 = b * (L / d2);
    }
    const [fn1, fd1, fn2, fd2, fm1, fm2] =
      m1 > m2 ? [a, d1, b, d2, m1, m2] : [b, d2, a, d1, m2, m1];
    const top = fm1 - fm2;
    const ans = formatImproperPlain(top, L);

    return {
      signature: `q2-as-diff-sub-${fn1}-${fd1}-${fn2}-${fd2}`,
      kind: 'input',
      prompt: `Найди разность дробей: $$\\frac{${fn1}}{${fd1}} - \\frac{${fn2}}{${fd2}}$$`,
      answer: ans,
      acceptedAnswers: buildAcceptedFracForms(top, L),
      placeholder: 'a/b',
      hint: `Приведи дроби к общему знаменателю $${L}$, затем вычти числители.`,
      steps: [
        `Общий знаменатель: $${L}$.`,
        `$\\frac{${fm1}}{${L}} - \\frac{${fm2}}{${L}} = \\frac{${top}}{${L}}$.`,
        `Упрощаем: **$${formatMixedLatex(top, L)}$**.`,
      ],
      skillLabel: 'Разные знаменатели (−)',
    };
  }

  // pro: уравнение с дробями
  const pairs: [number, number][] = [
    [3, 4],
    [4, 6],
    [3, 5],
    [5, 6],
    [4, 8],
    [6, 9],
  ];
  const [d1, d2] = rng.pick(pairs);
  const L = lcm(d1, d2);
  const a = rng.int(1, d1 - 1);
  const b = rng.int(1, d2 - 1);
  const m1 = a * (L / d1);
  const m2 = b * (L / d2);
  const [smallN, smallD, bigM, smallM] =
    m1 >= m2 ? [b, d2, m1, m2] : [a, d1, m2, m1];

  const top = bigM === smallM ? bigM + 1 : bigM - smallM;
  const rhsNum = smallM + top;
  const [rn, rd] = reduceFrac(rhsNum, L);
  const ans = formatMixedPlain(top, L);

  return {
    signature: `q2-as-eq-${smallN}-${smallD}-${rn}-${rd}`,
    kind: 'input',
    prompt: `Реши уравнение с дробями: $$x + \\frac{${smallN}}{${smallD}} = ${formatMixedLatex(rn, rd)}$$`,
    answer: ans,
    acceptedAnswers: buildAcceptedFracForms(top, L),
    placeholder: 'x = ...',
    hint: `Чтобы найти неизвестное слагаемое $x$, из правой части вычти $\\frac{${smallN}}{${smallD}}$.`,
    steps: [
      `$x = ${formatMixedLatex(rn, rd)} - \\frac{${smallN}}{${smallD}}$.`,
      `Приводим к знаменателю $${L}$: $x = \\frac{${rhsNum}}{${L}} - \\frac{${smallM}}{${L}} = \\frac{${top}}{${L}}$.`,
      `Ответ: $x = ${formatMixedLatex(top, L)}$.`,
    ],
    skillLabel: 'Уравнение с дробями',
  };
}

/* ============================================================================
   23. Сложение смешанных чисел
   ============================================================================ */
function genAddMixed(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    const d = rng.pick([5, 6, 7, 8, 9, 10]);
    const w1 = rng.int(1, 6);
    const w2 = rng.int(1, 5);
    const r1 = rng.int(1, Math.floor(d / 2));
    const r2 = rng.int(1, d - 1 - r1);
    const totalN = (w1 + w2) * d + r1 + r2;
    const ans = formatMixedPlain(totalN, d);

    return {
      signature: `q2-addm-base-${w1}-${r1}-${w2}-${r2}-${d}`,
      kind: 'input',
      prompt: `Сложи смешанные числа *(ответ запиши через пробел, напр. \`5 3/7\`)*: $$${w1}\\frac{${r1}}{${d}} + ${w2}\\frac{${r2}}{${d}}$$`,
      answer: ans,
      acceptedAnswers: buildAcceptedFracForms(totalN, d),
      placeholder: 'Например: 5 3/7',
      hint: `Сложи отдельно целые части ($${w1} + ${w2}$) и отдельно дробные ($\\frac{${r1}}{${d}} + \\frac{${r2}}{${d}}$).`,
      steps: [
        `Целые части: $${w1} + ${w2} = ${w1 + w2}$.`,
        `Дробные части: $\\frac{${r1}}{${d}} + \\frac{${r2}}{${d}} = \\frac{${r1 + r2}}{${d}}$.`,
        `Итого: **$${formatMixedLatex(totalN, d)}$**.`,
      ],
      skillLabel: 'Сложение смешанных чисел',
    };
  }

  if (diff === 'standard') {
    // С переходом через единицу (r1 + r2 >= d)
    const d = rng.pick([4, 5, 6, 7, 8, 9]);
    const w1 = rng.int(1, 6);
    const w2 = rng.int(1, 5);
    const r1 = rng.int(Math.ceil(d / 2), d - 1);
    const r2 = rng.int(d - r1, d - 1);
    const sumR = r1 + r2;
    const extraW = Math.floor(sumR / d);
    const remR = sumR % d;
    const totalN = (w1 + w2) * d + sumR;
    const ans = formatMixedPlain(totalN, d);

    return {
      signature: `q2-addm-carry-${w1}-${r1}-${w2}-${r2}-${d}`,
      kind: 'input',
      prompt: `Вычисли сумму (не забудь выделить целую часть из неправильной дроби!): $$${w1}\\frac{${r1}}{${d}} + ${w2}\\frac{${r2}}{${d}}$$`,
      answer: ans,
      acceptedAnswers: buildAcceptedFracForms(totalN, d),
      placeholder: 'Например: 6 1/5',
      hint: `После сложения получишь $${w1 + w2}\\frac{${sumR}}{${d}}$. Дробь $\\frac{${sumR}}{${d}}$ неправильная — выдели из неё целую часть и прибавь к $${w1 + w2}$!`,
      steps: [
        `Складываем целые и дробные части: $${w1 + w2} + \\frac{${r1} + ${r2}}{${d}} = ${w1 + w2}\\frac{${sumR}}{${d}}$.`,
        remR === 0
          ? `$\\frac{${sumR}}{${d}} = ${extraW}$ → $${w1 + w2} + ${extraW} = ${w1 + w2 + extraW}$.`
          : `$\\frac{${sumR}}{${d}} = ${extraW}\\frac{${remR}}{${d}}$ → $${w1 + w2} + ${extraW}\\frac{${remR}}{${d}} = ${formatMixedLatex(totalN, d)}$.`,
      ],
      skillLabel: 'Сложение с переполнением',
    };
  }

  // pro: разные знаменатели
  const pairs: [number, number][] = [
    [2, 3],
    [3, 4],
    [2, 5],
    [4, 6],
    [3, 5],
    [4, 5],
  ];
  const [d1, d2] = rng.pick(pairs);
  const L = lcm(d1, d2);
  const w1 = rng.int(1, 5);
  const w2 = rng.int(1, 5);
  const r1 = rng.int(1, d1 - 1);
  const r2 = rng.int(1, d2 - 1);
  const m1 = r1 * (L / d1);
  const m2 = r2 * (L / d2);
  const totalN = (w1 + w2) * L + m1 + m2;
  const ans = formatMixedPlain(totalN, L);

  return {
    signature: `q2-addm-diff-${w1}-${r1}-${d1}-${w2}-${r2}-${d2}`,
    kind: 'input',
    prompt: `Сложи смешанные числа с разными знаменателями: $$${w1}\\frac{${r1}}{${d1}} + ${w2}\\frac{${r2}}{${d2}}$$`,
    answer: ans,
    acceptedAnswers: buildAcceptedFracForms(totalN, L),
    placeholder: 'c a/b',
    hint: `Приведи дробные части к общему знаменателю $${L}$, сложи целые и дробные части отдельно.`,
    steps: [
      `Общий знаменатель: $${L}$ → $${w1}\\frac{${m1}}{${L}} + ${w2}\\frac{${m2}}{${L}}$.`,
      `Складываем: $${w1 + w2}\\frac{${m1 + m2}}{${L}}$.`,
      `Упрощаем и выделяем целую часть: **$${formatMixedLatex(totalN, L)}$**.`,
    ],
    skillLabel: 'Смешанные числа (разные знам.)',
  };
}

/* ============================================================================
   24. Вычитание смешанных чисел (и вычитание из натурального)
   ============================================================================ */
function genSubMixed(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    if (rng.int(0, 1) === 0) {
      // Вычитание дроби из натурального числа
      const w = rng.int(2, 9);
      const d = rng.pick([4, 5, 6, 7, 8, 9, 10]);
      const r = rng.int(1, d - 1);
      const totalN = w * d - r;
      const ans = formatMixedPlain(totalN, d);
      return {
        signature: `q2-subm-nat-${w}-${r}-${d}`,
        kind: 'input',
        prompt: `Вычти дробь из натурального числа: $$${w} - \\frac{${r}}{${d}}$$`,
        answer: ans,
        acceptedAnswers: buildAcceptedFracForms(totalN, d),
        placeholder: 'Например: 4 3/7',
        hint: `Займи одну единицу у $${w}$: представь $${w} = ${w - 1}\\frac{${d}}{${d}}$.`,
        steps: [
          `Представляем натуральное число: $${w} = ${w - 1}\\frac{${d}}{${d}}$.`,
          `Вычитаем: $${w - 1}\\frac{${d}}{${d}} - \\frac{${r}}{${d}} = ${formatMixedLatex(totalN, d)}$.`,
        ],
        skillLabel: 'Вычитание из натурального',
      };
    }

    // Без займа
    const d = rng.pick([5, 6, 7, 8, 9, 10]);
    const w1 = rng.int(4, 9);
    const w2 = rng.int(1, w1 - 1);
    const r1 = rng.int(3, d - 1);
    const r2 = rng.int(1, r1 - 1);
    const totalN = (w1 - w2) * d + (r1 - r2);
    const ans = formatMixedPlain(totalN, d);

    return {
      signature: `q2-subm-easy-${w1}-${r1}-${w2}-${r2}-${d}`,
      kind: 'input',
      prompt: `Вычисли разность смешанных чисел: $$${w1}\\frac{${r1}}{${d}} - ${w2}\\frac{${r2}}{${d}}$$`,
      answer: ans,
      acceptedAnswers: buildAcceptedFracForms(totalN, d),
      placeholder: 'c a/b',
      hint: `Вычти целые части ($${w1} - ${w2}$) и отдельно дробные ($\\frac{${r1}}{${d}} - \\frac{${r2}}{${d}}$).`,
      steps: [
        `Целые части: $${w1} - ${w2} = ${w1 - w2}$.`,
        `Дробные части: $\\frac{${r1} - ${r2}}{${d}} = \\frac{${r1 - r2}}{${d}}$.`,
        `Ответ: **$${formatMixedLatex(totalN, d)}$**.`,
      ],
      skillLabel: 'Вычитание смешанных чисел',
    };
  }

  if (diff === 'standard') {
    // Вычитание с займом единицы (r1 < r2)
    const d = rng.pick([5, 6, 7, 8, 9, 10]);
    const w1 = rng.int(4, 9);
    const w2 = rng.int(1, w1 - 2);
    const r1 = rng.int(1, Math.floor(d / 2));
    const r2 = rng.int(r1 + 1, d - 1);
    const totalN = (w1 - w2) * d + (r1 - r2);
    const ans = formatMixedPlain(totalN, d);

    return {
      signature: `q2-subm-borrow-${w1}-${r1}-${w2}-${r2}-${d}`,
      kind: 'input',
      prompt: `Вычисли разность (понадобится занять $1$ целую!): $$${w1}\\frac{${r1}}{${d}} - ${w2}\\frac{${r2}}{${d}}$$`,
      answer: ans,
      acceptedAnswers: buildAcceptedFracForms(totalN, d),
      placeholder: 'c a/b',
      hint: `Так как $${r1} < ${r2}$, займи $1$ у $${w1}$: получится $${w1 - 1}\\frac{${d + r1}}{${d}}$.`,
      steps: [
        `Занимаем единицу у $${w1}$: $${w1}\\frac{${r1}}{${d}} = ${w1 - 1}\\frac{${d} + ${r1}}{${d}} = ${w1 - 1}\\frac{${d + r1}}{${d}}$.`,
        `Вычитаем целые и дробные части: $(${w1 - 1} - ${w2}) + \\frac{${d + r1} - ${r2}}{${d}} = ${w1 - 1 - w2}\\frac{${d + r1 - r2}}{${d}}$.`,
        `Упрощаем: **$${formatMixedLatex(totalN, d)}$**.`,
      ],
      skillLabel: 'Вычитание с займом единицы',
    };
  }

  // pro: разные знаменатели + заём единицы
  const pairs: [number, number][] = [
    [3, 4],
    [4, 6],
    [3, 6],
    [2, 5],
    [4, 8],
    [3, 5],
  ];
  const [d1, d2] = rng.pick(pairs);
  const L = lcm(d1, d2);
  const w1 = rng.int(5, 9);
  const w2 = rng.int(1, w1 - 2);

  // Подбираем разнообразные пары r1/d1 < r2/d2 для практики займа
  const validPairs: [number, number][] = [];
  for (let cand1 = 1; cand1 < d1; cand1++) {
    for (let cand2 = 1; cand2 < d2; cand2++) {
      if (cand1 * d2 < cand2 * d1) {
        validPairs.push([cand1, cand2]);
      }
    }
  }
  const [r1, r2] = rng.pick(validPairs);
  const m1 = r1 * (L / d1);
  const m2 = r2 * (L / d2);
  const totalN = w1 * L + m1 - (w2 * L + m2);
  const ans = formatMixedPlain(totalN, L);

  return {
    signature: `q2-subm-pro-${w1}-${r1}-${d1}-${w2}-${r2}-${d2}`,
    kind: 'input',
    prompt: `Вычисли разность смешанных чисел с разными знаменателями: $$${w1}\\frac{${r1}}{${d1}} - ${w2}\\frac{${r2}}{${d2}}$$`,
    answer: ans,
    acceptedAnswers: buildAcceptedFracForms(totalN, L),
    placeholder: 'c a/b',
    hint: `Сначала приведи дробные части к знаменателю $${L}$. Если первый числитель меньше второго — займи $1$ у целой части.`,
    steps: [
      `Общий знаменатель $${L}$: $${w1}\\frac{${m1}}{${L}} - ${w2}\\frac{${m2}}{${L}}$.`,
      m1 < m2
        ? `Занимаем $1$: $${w1 - 1}\\frac{${m1 + L}}{${L}} - ${w2}\\frac{${m2}}{${L}} = ${w1 - 1 - w2}\\frac{${m1 + L - m2}}{${L}}$.`
        : `Вычитаем: $${w1 - w2}\\frac{${m1 - m2}}{${L}}$.`,
      `После сокращения: **$${formatMixedLatex(totalN, L)}$**.`,
    ],
    skillLabel: 'Сложное вычитание смешанных',
  };
}

/* ============================================================================
   25. Умножение обыкновенных дробей и смешанных чисел
   ============================================================================ */
function genMulFrac(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    if (rng.int(0, 1) === 0) {
      // Две правильные дроби с удобным сокращением
      const d1 = rng.pick([3, 4, 5, 6, 7, 8, 9]);
      const n1 = rng.int(1, d1 - 1);
      const d2 = rng.pick([3, 4, 5, 6, 8, 9, 10]);
      const n2 = rng.int(1, d2 - 1);
      const top = n1 * n2;
      const bot = d1 * d2;
      const ans = formatImproperPlain(top, bot);

      return {
        signature: `q2-mul-ff-${n1}-${d1}-${n2}-${d2}`,
        kind: 'input',
        prompt: `Умножь обыкновенные дроби (сократи ответ, если возможно): $$\\frac{${n1}}{${d1}} \\cdot \\frac{${n2}}{${d2}}$$`,
        answer: ans,
        acceptedAnswers: buildAcceptedFracForms(top, bot),
        placeholder: 'a/b',
        hint: 'Умножь числитель на числитель, а знаменатель на знаменатель. Перед умножением удобно сократить числа накрест!',
        steps: [
          `Перемножаем числители и знаменатели: $\\frac{${n1} \\cdot ${n2}}{${d1} \\cdot ${d2}} = \\frac{${top}}{${bot}}$.`,
          gcd(top, bot) > 1
            ? `Сокращаем на $${gcd(top, bot)}$ → **$${formatMixedLatex(top, bot)}$**.`
            : `Ответ: **$${formatMixedLatex(top, bot)}$**.`,
        ],
        skillLabel: 'Умножение дробей',
      };
    }

    // Дробь на натуральное число
    const d = rng.pick([3, 4, 5, 6, 8, 9, 10]);
    const n = rng.int(1, d - 1);
    const k = rng.int(2, 9);
    const top = n * k;
    const ans = formatMixedPlain(top, d);

    return {
      signature: `q2-mul-fn-${n}-${d}-${k}`,
      kind: 'input',
      prompt: `Умножь дробь на натуральное число: $$\\frac{${n}}{${d}} \\cdot ${k}$$`,
      answer: ans,
      acceptedAnswers: buildAcceptedFracForms(top, d),
      placeholder: 'Ответ...',
      hint: `Умножь числитель $${n}$ на $${k}$, а знаменатель $${d}$ оставь прежним (если можно — сократи $${k}$ и $${d}$).`,
      steps: [
        `$\\frac{${n} \\cdot ${k}}{${d}} = \\frac{${top}}{${d}}$.`,
        `Упрощаем: **$${formatMixedLatex(top, d)}$**.`,
      ],
      skillLabel: 'Дробь на натуральное',
    };
  }

  if (diff === 'standard') {
    const d = rng.pick([3, 4, 5, 6, 7, 8]);
    const w = rng.int(1, 4);
    const r = rng.int(1, d - 1);
    const k = rng.pick([2, 3, 4, d]);
    const imp = w * d + r;
    const top = imp * k;
    const ans = formatMixedPlain(top, d);

    return {
      signature: `q2-mul-mn-${w}-${r}-${d}-${k}`,
      kind: 'input',
      prompt: `Умножь смешанное число на натуральное: $$${w}\\frac{${r}}{${d}} \\cdot ${k}$$`,
      answer: ans,
      acceptedAnswers: buildAcceptedFracForms(top, d),
      placeholder: 'Ответ...',
      hint: `Переведи $${w}\\frac{${r}}{${d}}$ в неправильную дробь ($\\frac{${imp}}{${d}}$), а затем умножь на $${k}$.`,
      steps: [
        `Переводим в неправильную дробь: $${w}\\frac{${r}}{${d}} = \\frac{${imp}}{${d}}$.`,
        `Умножаем: $\\frac{${imp} \\cdot ${k}}{${d}} = \\frac{${top}}{${d}} = ${formatMixedLatex(top, d)}$.`,
      ],
      skillLabel: 'Умножение смешанного числа',
    };
  }

  // pro: умножение двух смешанных чисел
  const d1 = rng.pick([2, 3, 4, 5]);
  const d2 = rng.pick([3, 4, 5, 6]);
  const w1 = rng.int(1, 3);
  const w2 = rng.int(1, 3);
  const r1 = rng.int(1, d1 - 1);
  const r2 = rng.int(1, d2 - 1);
  const imp1 = w1 * d1 + r1;
  const imp2 = w2 * d2 + r2;
  const top = imp1 * imp2;
  const bot = d1 * d2;
  const ans = formatMixedPlain(top, bot);

  return {
    signature: `q2-mul-mm-${w1}-${r1}-${d1}-${w2}-${r2}-${d2}`,
    kind: 'input',
    prompt: `Вычисли произведение двух смешанных чисел: $$${w1}\\frac{${r1}}{${d1}} \\cdot ${w2}\\frac{${r2}}{${d2}}$$`,
    answer: ans,
    acceptedAnswers: buildAcceptedFracForms(top, bot),
    placeholder: 'c a/b или a/b',
    hint: 'Переведи ОБА смешанных числа в неправильные дроби, сократи накрест и перемножь.',
    steps: [
      `Переводим в неправильные дроби: $\\frac{${imp1}}{${d1}} \\cdot \\frac{${imp2}}{${d2}}$.`,
      `Перемножаем: $\\frac{${top}}{${bot}}$.`,
      `Сокращаем и выделяем целую часть: **$${formatMixedLatex(top, bot)}$**.`,
    ],
    skillLabel: 'Произведение смешанных чисел',
  };
}

/* ============================================================================
   26. Взаимно обратные числа
   ============================================================================ */
function genReciprocal(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    if (rng.int(0, 1) === 0) {
      const pairs = [
        [2, 3],
        [3, 4],
        [2, 5],
        [3, 5],
        [4, 5],
        [3, 7],
        [5, 6],
        [4, 9],
        [5, 8],
        [7, 10],
      ];
      const [a, b] = rng.pick(pairs);
      const ans = formatImproperPlain(b, a);
      return {
        signature: `q2-rec-frac-${a}-${b}`,
        kind: 'input',
        prompt: `Запиши число, **обратное** дроби $$\\frac{${a}}{${b}}$$`,
        answer: ans,
        acceptedAnswers: buildAcceptedFracForms(b, a),
        placeholder: 'a/b',
        hint: 'Чтобы получить обратную дробь, поменяй местами числитель и знаменатель!',
        steps: [
          `Переворачиваем дробь $\\frac{${a}}{${b}}$ → **$\\frac{${b}}{${a}}$**.`,
          `Проверка: $\\frac{${a}}{${b}} \\cdot \\frac{${b}}{${a}} = 1$.`,
        ],
        skillLabel: 'Обратная дробь',
      };
    }

    const n = rng.int(2, 15);
    return {
      signature: `q2-rec-nat-${n}`,
      kind: 'input',
      prompt: `Запиши число, **обратное** натуральному числу **$${n}$**:`,
      answer: `1/${n}`,
      placeholder: '1/...',
      hint: `Представь число $${n}$ как дробь $\\frac{${n}}{1}$ и переверни её.`,
      steps: [
        `$${n} = \\frac{${n}}{1}$.`,
        `Обратное число: **$\\frac{1}{${n}}$** (так как $${n} \\cdot \\frac{1}{${n}} = 1$).`,
      ],
      skillLabel: 'Обратное к натуральному',
    };
  }

  if (diff === 'standard') {
    const d = rng.pick([2, 3, 4, 5, 6, 7]);
    const w = rng.int(1, 5);
    const r = rng.int(1, d - 1);
    const imp = w * d + r;
    const ans = formatImproperPlain(d, imp);
    return {
      signature: `q2-rec-mix-${w}-${r}-${d}`,
      kind: 'input',
      prompt: `Найди число, **обратное** смешанному числу $$${w}\\frac{${r}}{${d}}$$`,
      answer: ans,
      acceptedAnswers: buildAcceptedFracForms(d, imp),
      placeholder: 'a/b',
      hint: `Сначала переведи $${w}\\frac{${r}}{${d}}$ в неправильную дробь ($\\frac{${imp}}{${d}}$), и только потом переверни её!`,
      steps: [
        `Переводим в неправильную дробь: $${w}\\frac{${r}}{${d}} = \\frac{${w} \\cdot ${d} + ${r}}{${d}} = \\frac{${imp}}{${d}}$.`,
        `Переворачиваем: **$${formatMixedLatex(d, imp)}$**.`,
      ],
      skillLabel: 'Обратное к смешанному',
    };
  }

  // pro: найти взаимно обратную пару или решить уравнение a/b * x = 1
  if (rng.int(0, 1) === 0) {
    const d = rng.pick([3, 4, 5, 6]);
    const w = rng.int(1, 4);
    const r = rng.int(1, d - 1);
    const imp = w * d + r;
    const ans = formatImproperPlain(d, imp);
    return {
      signature: `q2-rec-eq-${w}-${r}-${d}`,
      kind: 'input',
      prompt: `Реши уравнение устно, используя правило взаимно обратных чисел: $$${w}\\frac{${r}}{${d}} \\cdot x = 1$$`,
      answer: ans,
      acceptedAnswers: buildAcceptedFracForms(d, imp),
      placeholder: 'x = ...',
      hint: 'Произведение двух чисел равно $1$, если они взаимно обратные!',
      steps: [
        `Переводим множитель в неправильную дробь: $${w}\\frac{${r}}{${d}} = \\frac{${imp}}{${d}}$.`,
        `Значит $x$ — обратное число: **$${formatMixedLatex(d, imp)}$**.`,
      ],
      skillLabel: 'Уравнение на обратные числа',
    };
  }

  const rightPair = rng.pick([
    '$\\frac{3}{5}$ и $1\\frac{2}{3}$',
    '$\\frac{2}{7}$ и $3\\frac{1}{2}$',
    '$\\frac{4}{9}$ и $2\\frac{1}{4}$',
    '$\\frac{3}{8}$ и $2\\frac{2}{3}$',
  ]);
  const wrongPool = [
    '$\\frac{2}{3}$ и $1\\frac{2}{3}$',
    '$\\frac{3}{4}$ и $1\\frac{3}{4}$',
    '$\\frac{2}{5}$ и $2\\frac{2}{5}$',
    '$\\frac{1}{4}$ и $\\frac{4}{5}$',
    '$\\frac{5}{6}$ и $1\\frac{5}{6}$',
  ];
  const distractors = rng.shuffle(wrongPool).slice(0, 3);
  return {
    signature: `q2-rec-pair-${rightPair}`,
    kind: 'choice',
    prompt: `Какая пара чисел является **взаимно обратной** (произведение равно $1$)?`,
    options: rng.shuffle([rightPair, ...distractors]),
    answer: rightPair,
    hint: 'Переведи смешанное число в неправильную дробь и проверь, перевёрнута ли она относительно первой дроби.',
    steps: [
      `В паре ${rightPair} второе число в виде неправильной дроби в точности обратно первому.`,
      'Их произведение равно $1$.',
    ],
    skillLabel: 'Проверка взаимно обратных',
  };
}

/* ============================================================================
   27. Деление обыкновенных дробей и смешанных чисел
   ============================================================================ */
function genDivFrac(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    const d1 = rng.pick([3, 4, 5, 6, 8, 9]);
    const n1 = rng.int(1, d1 - 1);
    const d2 = rng.pick([3, 4, 5, 6, 8, 9]);
    const n2 = rng.int(1, d2 - 1);
    const top = n1 * d2;
    const bot = d1 * n2;
    const ans = formatMixedPlain(top, bot);

    return {
      signature: `q2-div-ff-${n1}-${d1}-${n2}-${d2}`,
      kind: 'input',
      prompt: `Выполни деление дробей: $$\\frac{${n1}}{${d1}} : \\frac{${n2}}{${d2}}$$`,
      answer: ans,
      acceptedAnswers: buildAcceptedFracForms(top, bot),
      placeholder: 'a/b или c a/b',
      hint: `Замени деление на умножение, а вторую дробь переверни: $\\frac{${n1}}{${d1}} \\cdot \\frac{${d2}}{${n2}}$.`,
      steps: [
        `Правило «Оставить → Умножить → Перевернуть»: $\\frac{${n1}}{${d1}} \\cdot \\frac{${d2}}{${n2}}$.`,
        `Перемножаем: $\\frac{${top}}{${bot}}$.`,
        `Упрощаем ответ: **$${formatMixedLatex(top, bot)}$**.`,
      ],
      skillLabel: 'Деление дробей',
    };
  }

  if (diff === 'standard') {
    if (rng.int(0, 1) === 0) {
      // Натуральное число делим на дробь (красивый целый или смешанный ответ)
      const a = rng.pick([2, 3, 4, 5]);
      const b = rng.int(a + 1, 9);
      const k = rng.int(2, 5);
      const nat = a * k;
      const ans = k * b;

      return {
        signature: `q2-div-nf-${nat}-${a}-${b}`,
        kind: 'input',
        prompt: `Раздели натуральное число на дробь: $$${nat} : \\frac{${a}}{${b}}$$`,
        answer: String(ans),
        placeholder: 'Ответ...',
        hint: `Умножь $${nat}$ на перевёрнутую дробь $\\frac{${b}}{${a}}$ и сократи $${nat}$ и $${a}$.`,
        steps: [
          `Заменяем деление умножением: $${nat} \\cdot \\frac{${b}}{${a}}$.`,
          `Сокращаем $${nat}$ и $${a}$ на $${a}$: $${k} \\cdot ${b} = ${ans}$.`,
        ],
        skillLabel: 'Деление натурального на дробь',
      };
    }

    // Дробь делим на натуральное число
    const d = rng.pick([3, 4, 5, 7, 8]);
    const k = rng.pick([2, 3, 4, 5]);
    const n = k * rng.int(1, 3);
    const top = n;
    const bot = d * k;
    const ans = formatMixedPlain(top, bot);

    return {
      signature: `q2-div-fn-${n}-${d}-${k}`,
      kind: 'input',
      prompt: `Раздели дробь на натуральное число: $$\\frac{${n}}{${d}} : ${k}$$`,
      answer: ans,
      acceptedAnswers: buildAcceptedFracForms(top, bot),
      placeholder: 'a/b',
      hint: `Представь $${k} = \\frac{${k}}{1}$, переверни → умножь на $\\frac{1}{${k}}$.`,
      steps: [
        `$\\frac{${n}}{${d}} : \\frac{${k}}{1} = \\frac{${n}}{${d}} \\cdot \\frac{1}{${k}} = \\frac{${top}}{${bot}}$.`,
        `Сокращаем → **$${formatMixedLatex(top, bot)}$**.`,
      ],
      skillLabel: 'Деление дроби на натуральное',
    };
  }

  // pro: деление двух смешанных чисел
  const d1 = rng.pick([2, 3, 4, 5]);
  const d2 = rng.pick([2, 3, 4, 5]);
  const w1 = rng.int(1, 4);
  const w2 = rng.int(1, 3);
  const r1 = rng.int(1, d1 - 1);
  const r2 = rng.int(1, d2 - 1);
  const imp1 = w1 * d1 + r1;
  const imp2 = w2 * d2 + r2;
  const top = imp1 * d2;
  const bot = d1 * imp2;
  const ans = formatMixedPlain(top, bot);

  return {
    signature: `q2-div-mm-${w1}-${r1}-${d1}-${w2}-${r2}-${d2}`,
    kind: 'input',
    prompt: `Выполни деление смешанных чисел: $$${w1}\\frac{${r1}}{${d1}} : ${w2}\\frac{${r2}}{${d2}}$$`,
    answer: ans,
    acceptedAnswers: buildAcceptedFracForms(top, bot),
    placeholder: 'c a/b или a/b',
    hint: 'Переведи ОБА числа в неправильные дроби, затем вторую дробь переверни и умножь.',
    steps: [
      `Неправильные дроби: $\\frac{${imp1}}{${d1}} : \\frac{${imp2}}{${d2}}$.`,
      `Переворачиваем делитель: $\\frac{${imp1}}{${d1}} \\cdot \\frac{${d2}}{${imp2}} = \\frac{${top}}{${bot}}$.`,
      `Упрощаем: **$${formatMixedLatex(top, bot)}$**.`,
    ],
    skillLabel: 'Деление смешанных чисел',
  };
}

/* ============================================================================
   25 (микс). Сложение и вычитание смешанных чисел (чередование 23 + 24)
   ============================================================================ */
function genMixedAddSub(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  return rng.int(0, 1) === 0 ? genAddMixed(diff, rng) : genSubMixed(diff, rng);
}

/* ============================================================================
   26 (микс). Умножение дробей/смешанных и взаимно обратные числа
   ============================================================================ */
function genMulAndRecip(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  return rng.int(0, 2) !== 0 ? genMulFrac(diff, rng) : genReciprocal(diff, rng);
}

/* ============================================================================
   28. СОЧ за 2 четверть (микс тем 21–27)
   ============================================================================ */
function genQ2Soch(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  const pool = [
    genCommonCompare,
    genAddSubFrac,
    genAddMixed,
    genSubMixed,
    genMulFrac,
    genReciprocal,
    genDivFrac,
  ];
  return rng.pick(pool)(diff, rng);
}

export const QUARTER2_GENERATORS: Record<string, GeneratorEntry> = {
  q2_common_compare: {
    id: 'q2_common_compare',
    title: '21. Общий знаменатель и сравнение дробей',
    quarter: 2,
    orderIndex: 21,
    generate: genCommonCompare,
  },
  q2_add_sub_frac: {
    id: 'q2_add_sub_frac',
    title: '22–23. Сложение и вычитание дробей',
    quarter: 2,
    orderIndex: 22,
    generate: genAddSubFrac,
  },
  q2_sub_mixed: {
    id: 'q2_sub_mixed',
    title: '24. Вычитание дроби из натурального и смешанных чисел',
    quarter: 2,
    orderIndex: 24,
    generate: genSubMixed,
  },
  q2_mixed_add_sub: {
    id: 'q2_mixed_add_sub',
    title: '25. Сложение и вычитание смешанных чисел',
    quarter: 2,
    orderIndex: 25,
    generate: genMixedAddSub,
  },
  q2_add_mixed: {
    id: 'q2_add_mixed',
    title: '25а. Сложение смешанных чисел',
    quarter: 2,
    orderIndex: 25,
    generate: genAddMixed,
  },
  q2_mul_and_recip: {
    id: 'q2_mul_and_recip',
    title: '26. Умножение дробей и взаимно обратные числа',
    quarter: 2,
    orderIndex: 26,
    generate: genMulAndRecip,
  },
  q2_mul_frac: {
    id: 'q2_mul_frac',
    title: '26а. Умножение дробей и смешанных чисел',
    quarter: 2,
    orderIndex: 26,
    generate: genMulFrac,
  },
  q2_reciprocal: {
    id: 'q2_reciprocal',
    title: '26б. Взаимно обратные числа',
    quarter: 2,
    orderIndex: 26,
    generate: genReciprocal,
  },
  q2_div_frac: {
    id: 'q2_div_frac',
    title: '27. Деление дробей и смешанных чисел',
    quarter: 2,
    orderIndex: 27,
    generate: genDivFrac,
  },
  q2_soch: {
    id: 'q2_soch',
    title: '28. Микс 2-й четверти (СОЧ)',
    quarter: 2,
    orderIndex: 28,
    generate: genQ2Soch,
  },
};
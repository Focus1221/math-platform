import { gcd, lcm } from '@/lib/math/utils';
import type {
  GeneratedTask,
  GeneratorEntry,
  MathRng,
  TaskDifficulty,
} from './types';

function isPrime(n: number): boolean {
  if (n < 2) return false;
  for (let i = 2; i * i <= n; i++) {
    if (n % i === 0) return false;
  }
  return true;
}

function getDivisors(n: number): number[] {
  const list: number[] = [];
  for (let i = 1; i <= n; i++) {
    if (n % i === 0) list.push(i);
  }
  return list;
}

function primeFactorize(n: number): number[] {
  const factors: number[] = [];
  let x = n;
  for (let d = 2; d * d <= x; d++) {
    while (x % d === 0) {
      factors.push(d);
      x /= d;
    }
  }
  if (x > 1) factors.push(x);
  return factors;
}

function formatFraction(n: number, d: number): string {
  const g = gcd(n, d);
  const rn = n / g;
  const rd = d / g;
  return rd === 1 ? String(rn) : `${rn}/${rd}`;
}

function buildAcceptedFracForms(n: number, d: number): string[] {
  const g = gcd(n, d);
  const rn = n / g;
  const rd = d / g;
  const set = new Set<string>();
  if (rd === 1) {
    set.add(String(rn));
  } else {
    set.add(`${rn}/${rd}`);
    if (rn > rd) {
      set.add(`${Math.floor(rn / rd)} ${rn % rd}/${rd}`);
    }
  }
  return Array.from(set);
}

/* ============================================================================
   1. Натуральные числа и нуль
   ============================================================================ */
function genNatural(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    if (rng.int(0, 1) === 0) {
      const candidates = [
        { label: '0', nat: false, reason: '0 не используется при счёте предметов — это не натуральное число.' },
        { label: '1', nat: true, reason: '1 — самое маленькое натуральное число.' },
        { label: String(rng.int(12, 95)), nat: true, reason: 'Целое положительное число для счёта предметов.' },
        { label: `${rng.int(1, 7)},5`, nat: false, reason: 'Дробные числа не являются натуральными.' },
        { label: '100', nat: true, reason: '100 — натуральное число.' },
      ];
      const item = rng.pick(candidates);
      return {
        signature: `nat-is-${item.label}`,
        kind: 'choice',
        prompt: `Является ли число **$${item.label}$** натуральным?`,
        options: ['Да, натуральное', 'Нет, не натуральное'],
        answer: item.nat ? 'Да, натуральное' : 'Нет, не натуральное',
        hint: 'Натуральные числа — те, которыми считают предметы: $1, 2, 3, 4, \\dots$',
        steps: [item.reason],
        skillLabel: 'Понятие натурального числа',
      };
    }

    const n = rng.int(14, 89);
    const nextEven = n % 2 === 0 ? n + 2 : n + 1;
    return {
      signature: `nat-even-${n}`,
      kind: 'input',
      prompt: `Запиши наименьшее **чётное** натуральное число, которое строго больше числа $${n}$:`,
      answer: String(nextEven),
      placeholder: 'Например: 46',
      hint: 'Чётные числа оканчиваются на $0, 2, 4, 6$ или $8$.',
      steps: [
        `Идём вправо от числа $${n}$: следующее число — $${n + 1}$.`,
        n % 2 === 0
          ? `Число $${n + 1}$ нечётное, поэтому берём следующее — **$${nextEven}$**.`
          : `Число $${n + 1}$ оканчивается на чётную цифру — ответ **$${nextEven}$**.`,
      ],
      skillLabel: 'Чётные и нечётные числа',
    };
  }

  if (diff === 'standard') {
    const a = rng.int(18, 65);
    const gap = rng.int(5, 19);
    const b = a + gap + 1;
    return {
      signature: `nat-between-${a}-${b}`,
      kind: 'input',
      prompt: `Сколько натуральных чисел расположено между числами **$${a}$** и **$${b}$** (не считая сами границы)?`,
      answer: String(gap),
      placeholder: 'Число...',
      hint: 'Из большего числа вычти меньшее и ещё вычти $1$ (так как границы не входят).',
      steps: [
        `Найдём разность границ: $${b} - ${a} = ${b - a}$.`,
        `Так как сами числа $${a}$ и $${b}$ не считаем, вычитаем $1$: $${b - a} - 1 = ${gap}$.`,
      ],
      skillLabel: 'Натуральный ряд',
    };
  }

  // pro: разряды и запись числа
  const th = rng.int(2, 8);
  const hu = rng.int(0, 9);
  const te = rng.int(0, 9);
  const on = rng.int(1, 9);
  const num = th * 1000 + hu * 100 + te * 10 + on;
  const targets = [
    { name: 'тысяч', digit: th },
    { name: 'сотен', digit: hu },
    { name: 'десятков', digit: te },
  ];
  const chosen = rng.pick(targets);

  return {
    signature: `nat-place-${num}-${chosen.name}`,
    kind: 'input',
    prompt: `Какая цифра стоит в разряде **${chosen.name}** числа **$${num}$**?`,
    answer: String(chosen.digit),
    placeholder: 'Одна цифра...',
    hint: 'Считай разряды справа налево: единицы → десятки → сотни → тысячи.',
    steps: [
      `Разложим число по разрядам: $${num} = ${th}\\cdot 1000 + ${hu}\\cdot 100 + ${te}\\cdot 10 + ${on}$.`,
      `В разряде ${chosen.name} стоит цифра **$${chosen.digit}$**.`,
    ],
    skillLabel: 'Разряды чисел',
  };
}

/* ============================================================================
   2. Координатный луч. Сравнение. Двойное неравенство
   ============================================================================ */
function genCoordRay(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    const start = rng.int(2, 6);
    const jump = rng.int(2, 5);
    const end = start + jump;
    return {
      signature: `ray-jump-${start}-${jump}`,
      kind: 'input',
      prompt: `Точка $A(${start})$ переместилась по координатному лучу **вправо** на $${jump}$ ед. отрезков. Запиши координату новой точки $B$:`,
      answer: String(end),
      placeholder: 'Координата...',
      hint: 'Движение вправо по координатному лучу означает сложение.',
      steps: [
        `Стартовая координата точки $A$ равна $${start}$.`,
        `Прибавляем $${jump}$ шагов вправо: $${start} + ${jump} = ${end}$.`,
      ],
      visual: {
        kind: 'number_line',
        min: 0,
        max: Math.max(10, end + 1),
        points: [{ value: start, label: `A(${start})`, highlight: true }],
      },
      skillLabel: 'Движение по лучу',
    };
  }

  if (diff === 'standard') {
    const a = rng.int(3, 12);
    const dist = rng.int(4, 15);
    const b = a + dist;
    return {
      signature: `ray-dist-${a}-${b}`,
      kind: 'input',
      prompt: `Найди длину отрезка $AB$ (в единичных отрезках), если $A(${a})$ и $B(${b})$:`,
      answer: String(dist),
      placeholder: 'Длина...',
      hint: 'Из большей координаты (правой точки) вычти меньшую (левую точку).',
      steps: [
        `Точка $B(${b})$ лежит правее точки $A(${a})$.`,
        `Находим расстояние: $AB = ${b} - ${a} = ${dist}$.`,
      ],
      skillLabel: 'Расстояние на луче',
    };
  }

  // pro: сумма решений двойного неравенства
  const a = rng.int(3, 11);
  const count = rng.int(3, 4);
  const b = a + count + 1;
  const sols = Array.from({ length: count }, (_, i) => a + 1 + i);
  const sum = sols.reduce((acc, v) => acc + v, 0);

  return {
    signature: `ray-ineq-sum-${a}-${b}`,
    kind: 'input',
    prompt: `Найди **сумму** всех натуральных решений двойного неравенства $${a} < x < ${b}$:`,
    answer: String(sum),
    placeholder: 'Сумма...',
    hint: `Выпиши все натуральные числа строго между $${a}$ и $${b}$ (границы не входят) и сложи их.`,
    steps: [
      `Подходящие натуральные значения $x$: $${sols.join(', ')}$.`,
      `Складываем их: $${sols.join(' + ')} = ${sum}$.`,
    ],
    skillLabel: 'Двойное неравенство',
  };
}

/* ============================================================================
   3. Свойства арифметических действий над натуральными числами
   ============================================================================ */
function genProperties(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    const u = rng.int(1, 9);
    const a = rng.int(1, 5) * 10 + u;
    const c = rng.int(1, 4) * 10 + (10 - u);
    const b = rng.int(14, 67);
    const roundSum = a + c;
    const ans = roundSum + b;

    return {
      signature: `prop-add-${a}-${b}-${c}`,
      kind: 'input',
      prompt: `Вычисли удобным способом (используй переместительное и сочетательное свойства): $$${a} + ${b} + ${c}$$`,
      answer: String(ans),
      placeholder: 'Ответ...',
      hint: `Сначала сгруппируй слагаемые $${a}$ и $${c}$ — они дают круглое число!`,
      steps: [
        `Переставляем слагаемые: $(${a} + ${c}) + ${b}$.`,
        `$${a} + ${c} = ${roundSum}$.`,
        `$${roundSum} + ${b} = ${ans}$.`,
      ],
      skillLabel: 'Удобная группировка',
    };
  }

  if (diff === 'standard') {
    if (rng.int(0, 1) === 0) {
      const pairs = [
        [25, 4, 100],
        [50, 2, 100],
        [20, 5, 100],
        [125, 8, 1000],
      ] as const;
      const [p1, p2, prod] = rng.pick(pairs);
      const mid = rng.int(3, 19);
      const ans = prod * mid;
      return {
        signature: `prop-mul-${p1}-${mid}-${p2}`,
        kind: 'input',
        prompt: `Вычисли рациональным способом: $$${p1} \\cdot ${mid} \\cdot ${p2}$$`,
        answer: String(ans),
        placeholder: 'Ответ...',
        hint: `Умножь сначала $${p1} \\cdot ${p2} = ${prod}$.`,
        steps: [
          `Применяем сочетательное свойство: $(${p1} \\cdot ${p2}) \\cdot ${mid}$.`,
          `$${p1} \\cdot ${p2} = ${prod}$.`,
          `$${prod} \\cdot ${mid} = ${ans}$.`,
        ],
        skillLabel: 'Свойства умножения',
      };
    }

    const k = rng.int(12, 49);
    const a = rng.int(2, 8);
    const b = 10 - a;
    const ans = k * 10;
    return {
      signature: `prop-dist-add-${k}-${a}`,
      kind: 'input',
      prompt: `Вычисли с помощью распределительного свойства (вынеси общий множитель): $$${k} \\cdot ${a} + ${k} \\cdot ${b}$$`,
      answer: String(ans),
      placeholder: 'Ответ...',
      hint: `Вынеси общий множитель $${k}$ за скобки: $${k} \\cdot (${a} + ${b})$.`,
      steps: [
        `Выносим общий множитель $${k}$: $${k} \\cdot (${a} + ${b})$.`,
        `В скобках получаем $${a} + ${b} = 10$.`,
        `$${k} \\cdot 10 = ${ans}$.`,
      ],
      skillLabel: 'Распределительный закон',
    };
  }

  // pro: вынесение с вычитанием или умножение на 99/101
  if (rng.int(0, 1) === 0) {
    const k = rng.int(14, 65);
    const b = rng.int(13, 39);
    const a = b + 10;
    const ans = k * 10;
    return {
      signature: `prop-dist-sub-${k}-${a}-${b}`,
      kind: 'input',
      prompt: `Вычисли удобным способом: $$${k} \\cdot ${a} - ${k} \\cdot ${b}$$`,
      answer: String(ans),
      placeholder: 'Ответ...',
      hint: `Вынеси $${k}$ за скобки: $${k} \\cdot (${a} - ${b})$.`,
      steps: [
        `Выносим общий множитель: $${k} \\cdot (${a} - ${b})$.`,
        `$${a} - ${b} = 10$.`,
        `$${k} \\cdot 10 = ${ans}$.`,
      ],
      skillLabel: 'Распределительный закон',
    };
  }

  const k = rng.int(12, 48);
  const ans = k * 101;
  return {
    signature: `prop-101-${k}`,
    kind: 'input',
    prompt: `Вычисли устно, представив $101 = 100 + 1$: $$${k} \\cdot 101$$`,
    answer: String(ans),
    placeholder: 'Ответ...',
    hint: `Умножь $${k}$ на $100$ и прибавь ещё $${k}$.`,
    steps: [
      `$${k} \\cdot (100 + 1) = ${k} \\cdot 100 + ${k} \\cdot 1$.`,
      `$${k * 100} + ${k} = ${ans}$.`,
    ],
    skillLabel: 'Устный счёт',
  };
}

/* ============================================================================
   4. Числовые и буквенные выражения. Упрощение выражений
   ============================================================================ */
function genExpressions(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    const a = rng.int(2, 7);
    const b = rng.int(4, 20);
    const x = rng.int(2, 9);
    const ans = a * x + b;
    return {
      signature: `expr-val-${a}-${b}-${x}`,
      kind: 'input',
      prompt: `Найди значение буквенного выражения $${a}x + ${b}$ при $x = ${x}$:`,
      answer: String(ans),
      placeholder: 'Ответ...',
      hint: `Подставь число $${x}$ вместо буквы $x$: $${a} \\cdot ${x} + ${b}$.`,
      steps: [
        `Подставляем $x = ${x}$: $${a} \\cdot ${x} + ${b}$.`,
        `Сначала умножение: $${a} \\cdot ${x} = ${a * x}$.`,
        `Затем сложение: $${a * x} + ${b} = ${ans}$.`,
      ],
      skillLabel: 'Значение выражения',
    };
  }

  if (diff === 'standard') {
    const a = rng.int(3, 9);
    const b = rng.int(2, 8);
    const x = rng.int(3, 12);
    const coeff = a + b;
    const ans = coeff * x;
    return {
      signature: `expr-simp-${a}-${b}-${x}`,
      kind: 'input',
      prompt: `Упрости выражение $${a}x + ${b}x$ и найди его значение при $x = ${x}$:`,
      answer: String(ans),
      placeholder: 'Ответ...',
      hint: `Сложи коэффициенты: $(${a} + ${b})x = ${coeff}x$.`,
      steps: [
        `Приводим подобные слагаемые: $${a}x + ${b}x = (${a} + ${b})x = ${coeff}x$.`,
        `Подставляем $x = ${x}$: $${coeff} \\cdot ${x} = ${ans}$.`,
      ],
      skillLabel: 'Упрощение выражений',
    };
  }

  // pro: раскрытие скобок + приведение подобных
  const a = rng.int(2, 5);
  const b = rng.int(2, 7);
  const c = rng.int(2, 6);
  const x = rng.int(2, 8);
  const totalCoeff = a + c;
  const constPart = a * b;
  const ans = totalCoeff * x + constPart;

  return {
    signature: `expr-pro-${a}-${b}-${c}-${x}`,
    kind: 'input',
    prompt: `Раскрой скобки, упрости выражение $${a}(x + ${b}) + ${c}x$ и найди его значение при $x = ${x}$:`,
    answer: String(ans),
    placeholder: 'Ответ...',
    hint: `Раскрой скобки: $${a}x + ${constPart} + ${c}x$, затем сложи слагаемые с $x$.`,
    steps: [
      `Раскрываем скобки: $${a} \\cdot x + ${a} \\cdot ${b} + ${c}x = ${a}x + ${constPart} + ${c}x$.`,
      `Упрощаем: $(${a} + ${c})x + ${constPart} = ${totalCoeff}x + ${constPart}$.`,
      `При $x = ${x}$: $${totalCoeff} \\cdot ${x} + ${constPart} = ${totalCoeff * x} + ${constPart} = ${ans}$.`,
    ],
    skillLabel: 'Раскрытие скобок',
  };
}

/* ============================================================================
   5. Уравнение. Корень уравнения. Решение уравнений
   ============================================================================ */
function genEquations(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    const kind = rng.int(0, 2);
    const x = rng.int(5, 34);
    if (kind === 0) {
      const a = rng.int(11, 45);
      const rhs = x + a;
      return {
        signature: `eq-add-${x}-${a}`,
        kind: 'input',
        prompt: `Реши уравнение: $$x + ${a} = ${rhs}$$`,
        answer: String(x),
        placeholder: 'x = ...',
        hint: `Чтобы найти неизвестное слагаемое, из суммы $${rhs}$ вычти $${a}$.`,
        steps: [`$x = ${rhs} - ${a}$`, `$x = ${x}$`],
        skillLabel: 'Простое уравнение',
      };
    }
    if (kind === 1) {
      const a = rng.int(9, 36);
      const rhs = x - a > 2 ? x - a : 12;
      const root = rhs + a;
      return {
        signature: `eq-sub-${root}-${a}`,
        kind: 'input',
        prompt: `Реши уравнение: $$x - ${a} = ${rhs}$$`,
        answer: String(root),
        placeholder: 'x = ...',
        hint: `Чтобы найти уменьшаемое, сложи разность $${rhs}$ и вычитаемое $${a}$.`,
        steps: [`$x = ${rhs} + ${a}$`, `$x = ${root}$`],
        skillLabel: 'Простое уравнение',
      };
    }
    const k = rng.int(3, 9);
    const root = rng.int(4, 15);
    const rhs = k * root;
    return {
      signature: `eq-mul-${k}-${root}`,
      kind: 'input',
      prompt: `Реши уравнение: $$${k} \\cdot x = ${rhs}$$`,
      answer: String(root),
      placeholder: 'x = ...',
      hint: `Раздели произведение $${rhs}$ на известный множитель $${k}$.`,
      steps: [`$x = ${rhs} : ${k}$`, `$x = ${root}$`],
      skillLabel: 'Уравнение на умножение',
    };
  }

  if (diff === 'standard') {
    const k = rng.int(2, 7);
    const x = rng.int(3, 16);
    const b = rng.int(5, 25);
    if (rng.int(0, 1) === 0) {
      const rhs = k * x + b;
      return {
        signature: `eq-2s-add-${k}-${x}-${b}`,
        kind: 'input',
        prompt: `Реши уравнение в два шага: $$${k}x + ${b} = ${rhs}$$`,
        answer: String(x),
        placeholder: 'x = ...',
        hint: `Сначала найди $${k}x = ${rhs} - ${b}$, а потом раздели на $${k}$.`,
        steps: [
          `Шаг 1: $${k}x = ${rhs} - ${b} = ${k * x}$.`,
          `Шаг 2: $x = ${k * x} : ${k} = ${x}$.`,
        ],
        skillLabel: 'Уравнение в 2 шага',
      };
    }
    const rhs = k * x - b;
    if (rhs > 0) {
      return {
        signature: `eq-2s-sub-${k}-${x}-${b}`,
        kind: 'input',
        prompt: `Реши уравнение: $$${k}x - ${b} = ${rhs}$$`,
        answer: String(x),
        placeholder: 'x = ...',
        hint: `Сначала найди $${k}x = ${rhs} + ${b}$, затем раздели на $${k}$.`,
        steps: [
          `Шаг 1: $${k}x = ${rhs} + ${b} = ${k * x}$.`,
          `Шаг 2: $x = ${k * x} : ${k} = ${x}$.`,
        ],
        skillLabel: 'Уравнение в 2 шага',
      };
    }
  }

  // pro: со скобками или подобными
  const a = rng.int(2, 6);
  const b = rng.int(3, 12);
  const x = rng.int(3, 14);
  const rhs = a * (x + b);
  return {
    signature: `eq-br-${a}-${b}-${x}`,
    kind: 'input',
    prompt: `Реши уравнение со скобками: $$${a} \\cdot (x + ${b}) = ${rhs}$$`,
    answer: String(x),
    placeholder: 'x = ...',
    hint: `Сначала найди скобку $(x + ${b})$, разделив $${rhs}$ на $${a}$.`,
    steps: [
      `Находим неизвестный множитель в скобках: $x + ${b} = ${rhs} : ${a} = ${x + b}$.`,
      `Находим $x$: $x = ${x + b} - ${b} = ${x}$.`,
    ],
    skillLabel: 'Уравнение со скобками',
  };
}

/* ============================================================================
   6. Формулы. Решение текстовых задач
   ============================================================================ */
function genFormulas(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    if (rng.int(0, 1) === 0) {
      const v = rng.pick([45, 50, 60, 70, 75, 80, 90]);
      const t = rng.int(2, 6);
      const s = v * t;
      return {
        signature: `form-s-${v}-${t}`,
        kind: 'input',
        prompt: `Автобус едет со скоростью $${v}$ км/ч в течение $${t}$ ч. Какое расстояние (в км) он проедет? *(Используй формулу $S = v \\cdot t$)*`,
        answer: String(s),
        placeholder: 'км...',
        hint: 'Умножь скорость $v$ на время $t$.',
        steps: [
          `Подставляем в формулу пути: $S = ${v} \\cdot ${t}$.`,
          `$S = ${s}$ км.`,
        ],
        skillLabel: 'Формула пути S = v · t',
      };
    }
    const a = rng.int(6, 18);
    const b = rng.int(4, 14);
    const p = 2 * (a + b);
    return {
      signature: `form-p-${a}-${b}`,
      kind: 'input',
      prompt: `Найди периметр прямоугольного сада (в м) со сторонами $${a}$ м и $${b}$ м по формуле $P = 2(a + b)$:`,
      answer: String(p),
      placeholder: 'м...',
      hint: `Сложи длину и ширину ($${a} + ${b}$) и умножь сумму на $2$.`,
      steps: [
        `$a + b = ${a} + ${b} = ${a + b}$ м.`,
        `$P = 2 \\cdot ${a + b} = ${p}$ м.`,
      ],
      skillLabel: 'Периметр прямоугольника',
    };
  }

  if (diff === 'standard') {
    const v = rng.pick([50, 60, 65, 70, 80, 90]);
    const t = rng.int(3, 8);
    const s = v * t;
    return {
      signature: `form-t-${s}-${v}`,
      kind: 'input',
      prompt: `Поезд прошёл $${s}$ км со скоростью $${v}$ км/ч. Сколько часов он был в пути?`,
      answer: String(t),
      placeholder: 'часов...',
      hint: 'Из формулы $S = v \\cdot t$ вырази время: $t = S : v$.',
      steps: [
        `Время равно пути, делённому на скорость: $t = ${s} : ${v}$.`,
        `$t = ${t}$ ч.`,
      ],
      skillLabel: 'Нахождение времени',
    };
  }

  // pro: встречное движение
  const v1 = rng.pick([50, 55, 60, 65, 70]);
  const v2 = rng.pick([45, 50, 60, 75, 80]);
  const t = rng.int(2, 5);
  const s = (v1 + v2) * t;
  return {
    signature: `form-meet-${v1}-${v2}-${t}`,
    kind: 'input',
    prompt: `Из двух городов одновременно навстречу друг другу выехали две машины со скоростями $${v1}$ км/ч и $${v2}$ км/ч. Они встретились через $${t}$ ч. Найди расстояние между городами (в км):`,
    answer: String(s),
    placeholder: 'км...',
    hint: `Найди скорость сближения $v_{\\text{сбл}} = ${v1} + ${v2}$, а затем умножь на время $${t}$.`,
    steps: [
      `Скорость сближения: $${v1} + ${v2} = ${v1 + v2}$ км/ч.`,
      `Расстояние между городами: $${v1 + v2} \\cdot ${t} = ${s}$ км.`,
    ],
    skillLabel: 'Встречное движение',
  };
}

/* ============================================================================
   7. Последовательности из натуральных чисел
   ============================================================================ */
function genSequences(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    const start = rng.int(2, 15);
    const step = rng.int(3, 9);
    const seq = [0, 1, 2, 3].map((i) => start + i * step);
    const ans = start + 4 * step;
    return {
      signature: `seq-add-${start}-${step}`,
      kind: 'input',
      prompt: `Найди закономерность и запиши следующее число последовательности: $$${seq.join(',\\; ')},\\; \\dots$$`,
      answer: String(ans),
      placeholder: 'Следующее число...',
      hint: `Посмотри, на сколько каждое следующее число больше предыдущего: $${seq[1]} - ${seq[0]} = ${step}$.`,
      steps: [
        `Каждый шаг прибавляем $${step}$.`,
        `Следующее число: $${seq[3]} + ${step} = ${ans}$.`,
      ],
      skillLabel: 'Арифметическая закономерность',
    };
  }

  if (diff === 'standard') {
    const start = rng.int(1, 5);
    const q = rng.pick([2, 3]);
    const seq = [0, 1, 2, 3].map((i) => start * Math.pow(q, i));
    const ans = start * Math.pow(q, 4);
    return {
      signature: `seq-mul-${start}-${q}`,
      kind: 'input',
      prompt: `Определи правило и найди следующее число ряда: $$${seq.join(',\\; ')},\\; \\dots$$`,
      answer: String(ans),
      placeholder: 'Следующее число...',
      hint: `Проверь, во сколько раз каждое число больше предыдущего.`,
      steps: [
        `Каждое следующее число в $${q}$ раза больше предыдущего.`,
        `$${seq[3]} \\cdot ${q} = ${ans}$.`,
      ],
      skillLabel: 'Умножение в ряду',
    };
  }

  // pro: растущий шаг (+2, +3, +4, +5...)
  const start = rng.int(1, 8);
  const d0 = rng.int(2, 4);
  const seq = [start];
  for (let i = 0; i < 4; i++) {
    seq.push(seq[seq.length - 1] + d0 + i);
  }
  const nextStep = d0 + 4;
  const ans = seq[seq.length - 1] + nextStep;
  return {
    signature: `seq-grow-${start}-${d0}`,
    kind: 'input',
    prompt: `Найди хитрую закономерность и запиши следующее число: $$${seq.join(',\\; ')},\\; \\dots$$`,
    answer: String(ans),
    placeholder: 'Число...',
    hint: `Выпиши разности между соседними числами: $+${d0}, +${d0 + 1}, +${d0 + 2}, +${d0 + 3}\\dots$`,
    steps: [
      `Шаги растут каждый раз на $1$: $+${d0}, +${d0 + 1}, +${d0 + 2}, +${d0 + 3}$.`,
      `Следующий шаг равен $+${nextStep}$: $${seq[4]} + ${nextStep} = ${ans}$.`,
    ],
    skillLabel: 'Сложная последовательность',
  };
}

/* ============================================================================
   8. Делители и кратные натуральных чисел
   ============================================================================ */
function genDivisors(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    const n = rng.pick([18, 24, 28, 30, 32, 36, 40, 42, 48]);
    const divs = getDivisors(n).filter((d) => d > 1 && d < n);
    const correct = rng.pick(divs);
    const wrongPool: number[] = [];
    for (let x = 2; x < n; x++) {
      if (n % x !== 0) wrongPool.push(x);
    }
    const distractors = rng.shuffle(wrongPool).slice(0, 3);
    const options = rng.shuffle([correct, ...distractors]).map(String);

    return {
      signature: `div-pick-${n}-${correct}`,
      kind: 'choice',
      prompt: `Какое из чисел является **делителем** числа **$${n}$**?`,
      options,
      answer: String(correct),
      hint: `Делитель делит число $${n}$ нацело (без остатка).`,
      steps: [
        `Проверим деление: $${n} : ${correct} = ${n / correct}$ (без остатка).`,
        `Значит, верный делитель — **$${correct}$**.`,
      ],
      skillLabel: 'Делители числа',
    };
  }

  if (diff === 'standard') {
    const n = rng.pick([12, 16, 18, 20, 24, 25, 28, 30, 32, 36]);
    const divs = getDivisors(n);
    return {
      signature: `div-count-${n}`,
      kind: 'input',
      prompt: `Сколько **всего** натуральных делителей имеет число **$${n}$** (включая $1$ и само число)?`,
      answer: String(divs.length),
      placeholder: 'Количество...',
      hint: `Выпиши делители парами, начиная с $1 \\cdot ${n}$.`,
      steps: [
        `Все делители числа $${n}$: $${divs.join(', ')}$.`,
        `Итого ровно **$${divs.length}$** делителей.`,
      ],
      skillLabel: 'Количество делителей',
    };
  }

  // pro: сумма делителей
  const n = rng.pick([10, 12, 14, 15, 16, 18, 20, 24]);
  const divs = getDivisors(n);
  const sum = divs.reduce((acc, v) => acc + v, 0);
  return {
    signature: `div-sum-${n}`,
    kind: 'input',
    prompt: `Найди **сумму всех делителей** числа **$${n}$**:`,
    answer: String(sum),
    placeholder: 'Сумма...',
    hint: `Найди все числа, на которые делится $${n}$ (не забудь $1$ и $${n}$), и сложи их.`,
    steps: [
      `Делители числа $${n}$: $${divs.join(', ')}$.`,
      `Сумма: $${divs.join(' + ')} = ${sum}$.`,
    ],
    skillLabel: 'Сумма делителей',
  };
}

/* ============================================================================
   9. Простые и составные числа
   ============================================================================ */
function genPrimes(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    const pool = [7, 11, 13, 17, 19, 23, 29, 31, 9, 15, 21, 25, 27, 33, 35, 39];
    const n = rng.pick(pool);
    const prime = isPrime(n);
    const divs = getDivisors(n);
    return {
      signature: `prime-kind-${n}`,
      kind: 'choice',
      prompt: `Каким является число **$${n}$**?`,
      options: ['Простое', 'Составное'],
      answer: prime ? 'Простое' : 'Составное',
      hint: 'У простого числа ровно 2 делителя ($1$ и само число), у составного — больше двух.',
      steps: [
        `Делители числа $${n}$: $${divs.join(', ')}$.`,
        prime
          ? `Делителей ровно 2 — число **простое**.`
          : `Делителей больше 2 — число **составное**.`,
      ],
      skillLabel: 'Простые и составные',
    };
  }

  if (diff === 'standard') {
    const primes = [17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59];
    const trickyComposites = [21, 27, 33, 39, 49, 51, 57, 63, 69, 77, 87, 91];
    const correct = rng.pick(primes);
    const wrong = rng.shuffle(trickyComposites).slice(0, 3);
    const options = rng.shuffle([correct, ...wrong]).map(String);

    return {
      signature: `prime-which-${correct}-${wrong[0]}`,
      kind: 'choice',
      prompt: `Найди среди этих чисел **простое** (осторожно с ловушками!):`,
      options,
      answer: String(correct),
      hint: 'Проверь делимость каждого варианта на $3$ и на $7$ — многие нечётные числа составные!',
      steps: [
        ...wrong.map((w) => {
          const f = primeFactorize(w);
          return `$${w} = ${f.join(' \\cdot ')}$ — составное.`;
        }),
        `Число **$${correct}$** делится только на $1$ и $${correct}$ — оно простое.`,
      ],
      skillLabel: 'Поиск простого числа',
    };
  }

  // pro: сумма простых в интервале
  const a = rng.int(10, 22);
  const b = a + rng.int(10, 16);
  const list: number[] = [];
  for (let x = a; x <= b; x++) {
    if (isPrime(x)) list.push(x);
  }
  const sum = list.reduce((acc, v) => acc + v, 0);

  return {
    signature: `prime-sum-${a}-${b}`,
    kind: 'input',
    prompt: `Найди **сумму всех простых чисел** от $${a}$ до $${b}$ включительно:`,
    answer: String(sum),
    placeholder: 'Сумма...',
    hint: `Выпиши простые числа между $${a}$ и $${b}$ и сложи их.`,
    steps: [
      `Простые числа на отрезке $[${a}; ${b}]$: $${list.join(', ')}$.`,
      `Их сумма: $${list.join(' + ')} = ${sum}$.`,
    ],
    skillLabel: 'Ряд простых чисел',
  };
}

/* ============================================================================
   10. Основные свойства делимости
   ============================================================================ */
function genDivProperties(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    const d = rng.pick([3, 4, 5, 6, 7, 8, 9]);
    const shouldDiv = rng.int(0, 1) === 0;
    const a = shouldDiv ? d * rng.int(2, 7) : d * rng.int(2, 6) + 1;
    const b = shouldDiv ? rng.int(11, 29) : d * rng.int(2, 5) + 1;
    const ok = (a * b) % d === 0;

    return {
      signature: `divp-prod-${a}-${b}-${d}`,
      kind: 'choice',
      prompt: `Не выполняя умножения, определи: делится ли произведение **$${a} \\cdot ${b}$** на **$${d}$**?`,
      options: ['Да, делится', 'Нет, не делится'],
      answer: ok ? 'Да, делится' : 'Нет, не делится',
      hint: `Если хотя бы один множитель делится на $${d}$, то и всё произведение делится на $${d}$.`,
      steps: [
        `Проверим множители: $${a} : ${d}$ ${a % d === 0 ? `= ${a / d} (делится!)` : '(не делится нацело)'}.`,
        ok
          ? `По свойству делимости произведения оно делится на **$${d}$**.`
          : `Ни один множитель не даёт нужного делителя — произведение на $${d}$ не делится.`,
      ],
      skillLabel: 'Делимость произведения',
    };
  }

  if (diff === 'standard') {
    const d = rng.pick([3, 4, 5, 6, 7, 9]);
    const shouldDiv = rng.int(0, 1) === 0;
    const a = d * rng.int(3, 12);
    const b = shouldDiv ? d * rng.int(2, 11) : d * rng.int(2, 10) + rng.int(1, d - 1);
    const ok = (a + b) % d === 0;

    return {
      signature: `divp-sum-${a}-${b}-${d}`,
      kind: 'choice',
      prompt: `Не вычисляя сумму, определи: делится ли **$${a} + ${b}$** на **$${d}$**?`,
      options: ['Да, делится', 'Нет, не делится'],
      answer: ok ? 'Да, делится' : 'Нет, не делится',
      hint: `Если каждое слагаемое делится на $${d}$, то сумма делится на $${d}$. Если одно делится, а второе нет — сумма НЕ делится.`,
      steps: [
        `Первое слагаемое: $${a}$ делится на $${d}$ ($${a} = ${d} \\cdot ${a / d}$).`,
        b % d === 0
          ? `Второе слагаемое $${b}$ тоже делится на $${d}$ → сумма **делится**.`
          : `Второе слагаемое $${b}$ не делится на $${d}$ → сумма **не делится**.`,
      ],
      skillLabel: 'Делимость суммы',
    };
  }

  // pro: наименьшее натуральное x, чтобы сумма делилась на d
  const d = rng.pick([4, 5, 6, 7, 8, 9]);
  const rem = rng.int(1, d - 1);
  const a = d * rng.int(4, 12) + rem;
  const ans = d - rem;

  return {
    signature: `divp-addx-${a}-${d}`,
    kind: 'input',
    prompt: `Какое **наименьшее натуральное** число $x$ нужно прибавить к $${a}$, чтобы сумма $${a} + x$ делилась на $${d}$?`,
    answer: String(ans),
    placeholder: 'x = ...',
    hint: `Найди остаток от деления $${a}$ на $${d}$ и дополни его до $${d}$.`,
    steps: [
      `Делим $${a}$ на $${d}$ с остатком: $${a} = ${d} \\cdot ${Math.floor(a / d)} + ${rem}$.`,
      `Чтобы остаток дополнился до $${d}$, нужно прибавить $${d} - ${rem} = ${ans}$.`,
    ],
    skillLabel: 'Свойства делимости',
  };
}

/* ============================================================================
   11. Признаки делимости на 2; 3; 5; 9; 10
   ============================================================================ */
function genDivRules(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    const d = rng.pick([3, 5, 9]);
    const n =
      rng.int(0, 1) === 0
        ? d * rng.int(15, 95)
        : d * rng.int(15, 95) + rng.int(1, d - 1);
    const ok = n % d === 0;
    const digitSum = String(n)
      .split('')
      .reduce((s, ch) => s + Number(ch), 0);

    return {
      signature: `rule-check-${n}-${d}`,
      kind: 'choice',
      prompt: `Проверь по признаку делимости: делится ли число **$${n}$** на **$${d}$**?`,
      options: ['Да, делится', 'Нет, не делится'],
      answer: ok ? 'Да, делится' : 'Нет, не делится',
      hint:
        d === 5
          ? 'На $5$ делятся числа, оканчивающиеся на $0$ или $5$.'
          : `Сложи все цифры числа $${n}$ и проверь, делится ли сумма цифр на $${d}$.`,
      steps:
        d === 5
          ? [
              `Последняя цифра числа $${n}$ — **$${n % 10}$**.`,
              ok ? 'Значит, число делится на $5$.' : 'Она не равна $0$ или $5$, значит не делится.',
            ]
          : [
              `Сумма цифр: $${String(n).split('').join(' + ')} = ${digitSum}$.`,
              ok
                ? `$${digitSum}$ делится на $${d}$ → число **делится**.`
                : `$${digitSum}$ не делится на $${d}$ → число **не делится**.`,
            ],
      skillLabel: `Признак делимости на ${d}`,
    };
  }

  if (diff === 'standard') {
    const d = rng.pick([3, 9]);
    const a = rng.int(1, 8);
    const b = rng.int(0, 9);
    const c = rng.int(1, 9);
    let best = 0;
    for (let digit = 0; digit <= 9; digit++) {
      if ((a + b + digit + c) % d === 0) {
        best = digit;
        break;
      }
    }
    return {
      signature: `rule-star-${d}-${a}${b}_${c}`,
      kind: 'input',
      prompt: `Какую **наименьшую цифру** нужно поставить вместо звёздочки $*$, чтобы число **$${a}${b}*${c}$** делилось на **$${d}$**?`,
      answer: String(best),
      placeholder: 'Цифра 0–9...',
      hint: `Сложи известные цифры ($${a} + ${b} + ${c} = ${a + b + c}$) и подбери наименьшую цифру, чтобы сумма делилась на $${d}$.`,
      steps: [
        `Сумма известных цифр: $${a} + ${b} + ${c} = ${a + b + c}$.`,
        `Наименьшее число не меньше $${a + b + c}$, делящееся на $${d}$, — это $${a + b + c + best}$.`,
        `Значит, вместо $*$ ставим цифру **$${best}$**.`,
      ],
      skillLabel: 'Подбор цифры по признаку',
    };
  }

  // pro: одновременно на 2 и 3 (или 5 и 9)
  const a = rng.int(1, 8);
  const b = rng.int(0, 9);
  let best = 0;
  for (let digit = 9; digit >= 0; digit--) {
    if (digit % 2 === 0 && (a + b + digit) % 3 === 0) {
      best = digit;
      break;
    }
  }
  return {
    signature: `rule-2and3-${a}${b}`,
    kind: 'input',
    prompt: `Какую **наибольшую цифру** можно поставить вместо $*$, чтобы число **$${a}${b}*$** делилось одновременно на **$2$** и на **$3$**?`,
    answer: String(best),
    placeholder: 'Цифра...',
    hint: 'Для делимости на $2$ последняя цифра должна быть чётной ($0, 2, 4, 6, 8$), а сумма цифр — делиться на $3$.',
    steps: [
      `Проверяем чётные цифры от большей к меньшей: $8, 6, 4, 2, 0$.`,
      `При цифре $${best}$ сумма цифр равна $${a} + ${b} + ${best} = ${a + b + best}$ — делится на $3$.`,
      `Ответ: **$${best}$**.`,
    ],
    skillLabel: 'Комбинированный признак',
  };
}

/* ============================================================================
   12. Степень натурального числа
   ============================================================================ */
function genPowers(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    const exp = rng.int(0, 1) === 0 ? 2 : 3;
    const base = exp === 2 ? rng.int(2, 11) : rng.int(2, 5);
    const ans = Math.pow(base, exp);
    const expanded = Array.from({ length: exp }, () => base).join(' \\cdot ');
    return {
      signature: `pow-basic-${base}-${exp}`,
      kind: 'input',
      prompt: `Вычисли значение степени: $$${base}^{${exp}}$$`,
      answer: String(ans),
      placeholder: 'Ответ...',
      hint: `Умножь число $${base}$ само на себя $${exp}$ раза (не умножай $${base}$ на $${exp}$!).`,
      steps: [`$${base}^{${exp}} = ${expanded} = ${ans}$.`],
      skillLabel: 'Квадрат и куб числа',
    };
  }

  if (diff === 'standard') {
    const a = rng.int(2, 7);
    const b = rng.int(2, 5);
    const ans = a * a + b * b;
    return {
      signature: `pow-sum-${a}-${b}`,
      kind: 'input',
      prompt: `Вычисли значение выражения: $$${a}^2 + ${b}^2$$`,
      answer: String(ans),
      placeholder: 'Ответ...',
      hint: 'Сначала возведи каждое число в степень, потом сложи результаты.',
      steps: [
        `$${a}^2 = ${a * a}$, а $${b}^2 = ${b * b}$.`,
        `$${a * a} + ${b * b} = ${ans}$.`,
      ],
      skillLabel: 'Действия со степенями',
    };
  }

  // pro: найти показатель или комбинированное выражение
  if (rng.int(0, 1) === 0) {
    const base = rng.pick([2, 3, 5, 10]);
    const exp = base === 2 ? rng.int(4, 7) : base === 3 ? rng.int(3, 4) : rng.int(3, 4);
    const val = Math.pow(base, exp);
    return {
      signature: `pow-find-exp-${base}-${exp}`,
      kind: 'input',
      prompt: `Найди показатель степени $n$, если $$${base}^n = ${val}$$`,
      answer: String(exp),
      placeholder: 'n = ...',
      hint: `Посчитай, сколько раз нужно перемножить число $${base}$, чтобы получить $${val}$.`,
      steps: [
        `$${Array.from({ length: exp }, () => base).join(' \\cdot ')} = ${val}$.`,
        `Множителей ровно $${exp}$, значит $n = ${exp}$.`,
      ],
      skillLabel: 'Показатель степени',
    };
  }

  const a = rng.int(2, 5);
  const b = rng.int(2, 4);
  const k = rng.int(2, 5);
  const ans = k * a * a + b * b * b;
  return {
    signature: `pow-combo-${k}-${a}-${b}`,
    kind: 'input',
    prompt: `Вычисли (помни: степень выполняется раньше умножения!): $$${k} \\cdot ${a}^2 + ${b}^3$$`,
    answer: String(ans),
    placeholder: 'Ответ...',
    hint: `Сначала посчитай $${a}^2$ и $${b}^3$, затем умножь на $${k}$ и сложи.`,
    steps: [
      `$${a}^2 = ${a * a}$, $${b}^3 = ${b * b * b}$.`,
      `$${k} \\cdot ${a * a} = ${k * a * a}$.`,
      `$${k * a * a} + ${b * b * b} = ${ans}$.`,
    ],
    skillLabel: 'Порядок действий со степенями',
  };
}

/* ============================================================================
   13. Разложение составных чисел на простые множители
   ============================================================================ */
function genFactorization(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    const presets = [
      { n: 18, right: '2 · 3 · 3', wrong: ['2 · 9', '3 · 6', '2 · 2 · 3'] },
      { n: 24, right: '2 · 2 · 2 · 3', wrong: ['4 · 6', '2 · 12', '2 · 3 · 3'] },
      { n: 30, right: '2 · 3 · 5', wrong: ['5 · 6', '3 · 10', '2 · 3 · 3'] },
      { n: 36, right: '2 · 2 · 3 · 3', wrong: ['4 · 9', '6 · 6', '2 · 2 · 2 · 3'] },
      { n: 45, right: '3 · 3 · 5', wrong: ['5 · 9', '3 · 15', '3 · 5 · 5'] },
      { n: 60, right: '2 · 2 · 3 · 5', wrong: ['6 · 10', '4 · 15', '2 · 3 · 5'] },
    ];
    const p = rng.pick(presets);
    const options = rng.shuffle([p.right, ...p.wrong]);
    return {
      signature: `fact-choice-${p.n}`,
      kind: 'choice',
      prompt: `Выбери **верное разложение** числа **$${p.n}$** на **простые** множители:`,
      options,
      answer: p.right,
      hint: 'Все множители должны быть простыми числами, а их произведение должно равняться исходному числу.',
      steps: [
        `Делим $${p.n}$ на наименьшие простые числа ($2, 3, 5\\dots$).`,
        `Получаем: $${p.n} = ${p.right}$.`,
      ],
      skillLabel: 'Разложение на простые',
    };
  }

  if (diff === 'standard') {
    const pool = [28, 35, 42, 44, 52, 55, 65, 66, 70, 78, 84, 91];
    const n = rng.pick(pool);
    const factors = primeFactorize(n);
    const largest = factors[factors.length - 1];
    return {
      signature: `fact-max-${n}`,
      kind: 'input',
      prompt: `Разложи число **$${n}$** на простые множители и запиши его **наибольший простой делитель**:`,
      answer: String(largest),
      placeholder: 'Простое число...',
      hint: `Последовательно дели $${n}$ на $2, 3, 5, 7\\dots$ до получения простого остатка.`,
      steps: [
        `Разложение: $${n} = ${factors.join(' \\cdot ')}$.`,
        `Наибольший простой множитель — **$${largest}$**.`,
      ],
      skillLabel: 'Простые делители',
    };
  }

  // pro: восстановить число по разложению
  const a = rng.int(1, 3);
  const b = rng.int(1, 2);
  const c = rng.int(0, 1);
  const val = Math.pow(2, a) * Math.pow(3, b) * Math.pow(5, c);
  const parts = [`2^{${a}}`, `3^{${b}}`];
  if (c > 0) parts.push('5');

  return {
    signature: `fact-restore-${a}-${b}-${c}`,
    kind: 'input',
    prompt: `Найди число по его разложению на простые множители: $$${parts.join(' \\cdot ')}$$`,
    answer: String(val),
    placeholder: 'Число...',
    hint: 'Вычисли каждую степень и перемножь полученные числа.',
    steps: [
      `$2^{${a}} = ${Math.pow(2, a)}$, $3^{${b}} = ${Math.pow(3, b)}$${c > 0 ? ', множитель $5$' : ''}.`,
      `Перемножаем: $${val}$.`,
    ],
    skillLabel: 'Синтез числа из множителей',
  };
}

/* ============================================================================
   14. НОД. Взаимно простые числа. НОК
   ============================================================================ */
function genGcdLcm(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    const g = rng.pick([4, 6, 8, 9, 12, 15]);
    const k1 = rng.pick([2, 3, 4]);
    const k2 = k1 === 2 ? rng.pick([3, 5]) : k1 === 3 ? rng.pick([4, 5]) : 5;
    const a = g * k1;
    const b = g * k2;
    const ans = gcd(a, b);
    return {
      signature: `gcd-${a}-${b}`,
      kind: 'input',
      prompt: `Найди наибольший общий делитель: $$\\text{НОД}(${a};\\; ${b})$$`,
      answer: String(ans),
      placeholder: 'НОД = ...',
      hint: 'Разложи оба числа на простые множители и перемножь все общие.',
      steps: [
        `$${a} = ${primeFactorize(a).join(' \\cdot ')}$, $${b} = ${primeFactorize(b).join(' \\cdot ')}$.`,
        `Общие множители дают $\\text{НОД}(${a}; ${b}) = ${ans}$.`,
      ],
      skillLabel: 'Нахождение НОД',
    };
  }

  if (diff === 'standard') {
    if (rng.int(0, 1) === 0) {
      const pairs = [
        [6, 8],
        [6, 9],
        [8, 12],
        [9, 12],
        [10, 15],
        [12, 18],
        [14, 21],
        [15, 20],
      ];
      const [a, b] = rng.pick(pairs);
      const ans = lcm(a, b);
      return {
        signature: `lcm-${a}-${b}`,
        kind: 'input',
        prompt: `Найди наименьшее общее кратное: $$\\text{НОК}(${a};\\; ${b})$$`,
        answer: String(ans),
        placeholder: 'НОК = ...',
        hint: 'Возьми большее число и проверяй его кратные ($b, 2b, 3b\\dots$), пока не разделится на меньшее.',
        steps: [
          `Разложения: $${a} = ${primeFactorize(a).join(' \\cdot ')}$, $${b} = ${primeFactorize(b).join(' \\cdot ')}$.`,
          `$\\text{НОК}(${a}; ${b}) = ${ans}$.`,
        ],
        skillLabel: 'Нахождение НОК',
      };
    }

    const coprime = rng.pick([
      '8 и 15',
      '9 и 14',
      '10 и 21',
      '14 и 25',
      '15 и 16',
    ]);
    const wrong = rng.shuffle(['12 и 18', '14 и 21', '15 и 25', '18 и 24', '9 и 15']).slice(0, 3);
    return {
      signature: `coprime-${coprime}`,
      kind: 'choice',
      prompt: `Какая пара чисел является **взаимно простой**?`,
      options: rng.shuffle([coprime, ...wrong]),
      answer: coprime,
      hint: 'Взаимно простые числа имеют только один общий делитель — $1$ ($\\text{НОД} = 1$).',
      steps: [
        `У пары **${coprime}** нет общих делителей, кроме $1$.`,
        'У остальных пар есть общий делитель больше $1$.',
      ],
      skillLabel: 'Взаимно простые числа',
    };
  }

  // pro: текстовая задача на НОК (автобусы) или НОД (подарки)
  if (rng.int(0, 1) === 0) {
    const [a, b] = rng.pick([
      [12, 18],
      [15, 20],
      [8, 12],
      [10, 15],
    ]);
    const ans = lcm(a, b);
    return {
      signature: `lcm-word-${a}-${b}`,
      kind: 'input',
      prompt: `Первый автобус возвращается на остановку каждые $${a}$ мин, а второй — каждые $${b}$ мин. Через сколько минут они снова окажутся вместе на остановке?`,
      answer: String(ans),
      placeholder: 'минут...',
      hint: `Нужно найти наименьшее число, которое делится и на $${a}$, и на $${b}$ — то есть $\\text{НОК}(${a}; ${b})$.`,
      steps: [
        `Задача сводится к нахождению $\\text{НОК}(${a}; ${b})$.`,
        `$\\text{НОК}(${a}; ${b}) = ${ans}$ минут.`,
      ],
      skillLabel: 'Задача на НОК',
    };
  }

  const g = rng.pick([6, 8, 9, 12]);
  const a = g * rng.pick([3, 4]);
  const b = g * 5;
  const ans = gcd(a, b);
  return {
    signature: `gcd-word-${a}-${b}`,
    kind: 'input',
    prompt: `Для праздника купили $${a}$ яблок и $${b}$ конфет. Какое **наибольшее** число одинаковых подарков можно из них собрать?`,
    answer: String(ans),
    placeholder: 'подарков...',
    hint: `Число подарков должно делить и $${a}$, и $${b}$ — найди $\\text{НОД}(${a}; ${b})$.`,
    steps: [
      `Ищем $\\text{НОД}(${a}; ${b}) = ${ans}$.`,
      `В каждом из $${ans}$ подарков будет по $${a / ans}$ ябл. и $${b / ans}$ конф.`,
    ],
    skillLabel: 'Задача на НОД',
  };
}

/* ============================================================================
   15. Обыкновенная дробь. Чтение и запись
   ============================================================================ */
function genFracIntro(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    const d = rng.pick([3, 4, 5, 6, 7, 8, 9, 10]);
    const n = rng.int(1, d - 1);
    const reduced = formatFraction(n, d);
    return {
      signature: `frac-read-${n}-${d}`,
      kind: 'input',
      prompt: `Какая часть полоски закрашена? Запиши ответ обыкновенной дробью (например, \`3/5\`):`,
      answer: `${n}/${d}`,
      acceptedAnswers: [reduced],
      placeholder: 'a/b',
      hint: 'В знаменатель запиши общее число равных частей, в числитель — сколько закрашено.',
      steps: [
        `Всего частей: $${d}$ (это знаменатель).`,
        `Закрашено частей: $${n}$ (это числитель) → дробь **$\\frac{${n}}{${d}}$**.`,
      ],
      visual: {
        kind: 'fraction_bar',
        numerator: n,
        denominator: d,
        label: 'Посчитай закрашенные доли',
      },
      skillLabel: 'Чтение дроби по схеме',
    };
  }

  if (diff === 'standard') {
    const d = rng.pick([5, 6, 7, 8, 9, 10, 12]);
    const eaten = rng.int(1, d - 1);
    const left = d - eaten;
    const reduced = formatFraction(left, d);
    return {
      signature: `frac-left-${eaten}-${d}`,
      kind: 'input',
      prompt: `Пиццу разрезали на $${d}$ равных кусков и съели $${eaten}$ из них. Какая часть пиццы **осталась**?`,
      answer: `${left}/${d}`,
      acceptedAnswers: [reduced],
      placeholder: 'a/b',
      hint: `Сначала найди, сколько кусков осталось: $${d} - ${eaten}$.`,
      steps: [
        `Осталось кусков: $${d} - ${eaten} = ${left}$.`,
        `Это составляет $\\frac{${left}}{${d}}$ пиццы${reduced !== `${left}/${d}` ? ` (или $${reduced}$)` : ''}.`,
      ],
      skillLabel: 'Дробь как часть целого',
    };
  }

  // pro: перевод величин в дробь
  const variants = [
    { unit: 'метра', total: 100, val: rng.pick([10, 20, 25, 40, 50, 75]), small: 'см' },
    { unit: 'часа', total: 60, val: rng.pick([10, 15, 20, 30, 45]), small: 'мин' },
    { unit: 'килограмма', total: 1000, val: rng.pick([100, 200, 250, 500, 750]), small: 'г' },
  ];
  const v = rng.pick(variants);
  const reduced = formatFraction(v.val, v.total);
  return {
    signature: `frac-unit-${v.val}-${v.total}`,
    kind: 'input',
    prompt: `Какую часть **${v.unit}** составляют **$${v.val}$ ${v.small}**? *(Запиши несократимой дробью, напр. \`1/4\`)*`,
    answer: reduced,
    acceptedAnswers: [`${v.val}/${v.total}`],
    placeholder: 'a/b',
    hint: `Вспомни, сколько ${v.small} в одном целом: $${v.total}$. Запиши дробь $\\frac{${v.val}}{${v.total}}$ и сократи её.`,
    steps: [
      `Составляем дробь: $\\frac{${v.val}}{${v.total}}$.`,
      `Сокращаем на $\\text{НОД}(${v.val}, ${v.total}) = ${gcd(v.val, v.total)}$ → **$${reduced}$**.`,
    ],
    skillLabel: 'Доли величин',
  };
}

/* ============================================================================
   16. Основное свойство обыкновенной дроби
   ============================================================================ */
function genFracProperty(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    const basePairs = [
      [1, 2],
      [1, 3],
      [2, 3],
      [1, 4],
      [3, 4],
      [2, 5],
      [3, 5],
      [4, 5],
      [3, 7],
      [5, 6],
    ];
    const [p, q] = rng.pick(basePairs);
    const k = rng.int(2, 7);
    const n = p * k;
    const d = q * k;
    return {
      signature: `frac-red-${n}-${d}`,
      kind: 'input',
      prompt: `Сократи дробь до несократимой: $$\\frac{${n}}{${d}}$$`,
      answer: `${p}/${q}`,
      placeholder: 'a/b',
      hint: `Раздели и числитель, и знаменатель на их наибольший общий делитель $${k}$.`,
      steps: [
        `Оба числа делятся на $${k}$.`,
        `$\\frac{${n} : ${k}}{${d} : ${k}} = \\frac{${p}}{${q}}$.`,
      ],
      visual:
        d <= 16
          ? {
              kind: 'fraction_bar',
              numerator: n,
              denominator: d,
              label: `Исходная дробь ${n}/${d}`,
            }
          : null,
      skillLabel: 'Сокращение дроби',
    };
  }

  if (diff === 'standard') {
    const q = rng.pick([3, 4, 5, 6, 7, 8, 9]);
    const p = rng.int(1, q - 1);
    const k = rng.int(2, 7);
    const targetDen = q * k;
    const ans = p * k;
    return {
      signature: `frac-eq-${p}-${q}-${k}`,
      kind: 'input',
      prompt: `Найди число $x$, при котором верно равенство: $$\\frac{${p}}{${q}} = \\frac{x}{${targetDen}}$$`,
      answer: String(ans),
      placeholder: 'x = ...',
      hint: `Во сколько раз увеличился знаменатель ($${targetDen} : ${q} = ${k}$), во столько же раз умножь числитель.`,
      steps: [
        `Дополнительный множитель: $${targetDen} : ${q} = ${k}$.`,
        `Умножаем числитель: $x = ${p} \\cdot ${k} = ${ans}$.`,
      ],
      skillLabel: 'Основное свойство дроби',
    };
  }

  // pro: сокращение дроби-произведения
  const a = rng.pick([4, 6, 8, 9, 10, 12, 14, 15]);
  const b = rng.pick([5, 7, 9, 11, 12, 15]);
  const c = rng.pick([6, 8, 10, 12, 14, 15, 18]);
  const d = rng.pick([5, 9, 10, 14, 15, 20]);
  const top = a * b;
  const bot = c * d;
  const ans = formatFraction(top, bot);
  return {
    signature: `frac-prod-red-${a}-${b}-${c}-${d}`,
    kind: 'input',
    prompt: `Сократи дробь (удобнее сокращать множители до умножения!): $$\\frac{${a} \\cdot ${b}}{${c} \\cdot ${d}}$$`,
    answer: ans,
    acceptedAnswers: buildAcceptedFracForms(top, bot),
    placeholder: 'a/b или число',
    hint: `Найди общие делители у чисел в числителе и знаменателе и раздели на них.`,
    steps: [
      `Числитель: $${a} \\cdot ${b} = ${top}$, знаменатель: $${c} \\cdot ${d} = ${bot}$.`,
      `Сокращаем на $\\text{НОД}(${top}, ${bot}) = ${gcd(top, bot)}$ → **$${ans}$**.`,
    ],
    skillLabel: 'Сокращение произведений',
  };
}

/* ============================================================================
   17. Правильные и неправильные обыкновенные дроби
   ============================================================================ */
function genFracProper(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    const d = rng.int(4, 15);
    const roll = rng.int(0, 2);
    const n = roll === 0 ? rng.int(1, d - 1) : roll === 1 ? d : rng.int(d + 1, d + 7);
    const proper = n < d;
    return {
      signature: `proper-kind-${n}-${d}`,
      kind: 'choice',
      prompt: `Какой является дробь **$\\frac{${n}}{${d}}$**?`,
      options: ['Правильная (< 1)', 'Неправильная (≥ 1)'],
      answer: proper ? 'Правильная (< 1)' : 'Неправильная (≥ 1)',
      hint: 'Если числитель меньше знаменателя — дробь правильная. Если больше или равен — неправильная.',
      steps: [
        `Сравниваем числитель и знаменатель: $${n} ${n < d ? '<' : n === d ? '=' : '>'} ${d}$.`,
        proper
          ? 'Числитель меньше знаменателя → дробь **правильная**.'
          : 'Числитель больше либо равен знаменателю → дробь **неправильная**.',
      ],
      skillLabel: 'Виды дробей',
    };
  }

  if (diff === 'standard') {
    const d = rng.int(5, 19);
    if (rng.int(0, 1) === 0) {
      return {
        signature: `proper-max-${d}`,
        kind: 'input',
        prompt: `При каком **наибольшем натуральном** $x$ дробь $\\frac{x}{${d}}$ будет **правильной**?`,
        answer: String(d - 1),
        placeholder: 'x = ...',
        hint: `Числитель $x$ должен быть строго меньше знаменателя $${d}$.`,
        steps: [`Условие правильной дроби: $x < ${d}$.`, `Наибольшее натуральное $x = ${d - 1}$.`],
        skillLabel: 'Условие правильной дроби',
      };
    }
    return {
      signature: `improper-min-${d}`,
      kind: 'input',
      prompt: `При каком **наименьшем натуральном** $x$ дробь $\\frac{x}{${d}}$ будет **неправильной**?`,
      answer: String(d),
      placeholder: 'x = ...',
      hint: `Неправильной дробь становится, когда числитель больше или **равен** знаменателю.`,
      steps: [`Условие неправильной дроби: $x \\ge ${d}$.`, `Наименьшее значение: $x = ${d}$.`],
      skillLabel: 'Условие неправильной дроби',
    };
  }

  // pro: сколько натуральных x
  const a = rng.int(2, 6);
  const count = rng.int(3, 8);
  const d = a + count + 1;
  return {
    signature: `proper-count-${a}-${d}`,
    kind: 'input',
    prompt: `Сколько существует натуральных значений $x$, при которых дробь $\\frac{x + ${a}}{${d}}$ является **правильной**?`,
    answer: String(count),
    placeholder: 'Количество...',
    hint: `Реши неравенство $x + ${a} < ${d}$ для натуральных $x$.`,
    steps: [
      `Чтобы дробь была правильной, нужно $x + ${a} < ${d}$.`,
      `Отсюда $x < ${d - a}$, значит подходят $x = 1, 2, \\dots, ${count}$.`,
      `Всего **$${count}$** значений.`,
    ],
    skillLabel: 'Неравенства с дробями',
  };
}

/* ============================================================================
   18. Смешанные числа
   ============================================================================ */
function genMixedNumbers(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    const d = rng.pick([3, 4, 5, 6, 7, 8, 9]);
    const w = rng.int(1, 5);
    const coprimes = Array.from({ length: d - 1 }, (_, i) => i + 1).filter(
      (r) => gcd(r, d) === 1
    );
    const r = rng.pick(coprimes);
    const n = w * d + r;
    return {
      signature: `mixed-from-imp-${n}-${d}`,
      kind: 'input',
      prompt: `Выдели целую часть из неправильной дроби $$\\frac{${n}}{${d}}$$ *(запиши смешанное число через пробел, напр. \`2 1/3\`)*`,
      answer: `${w} ${r}/${d}`,
      placeholder: 'Например: 2 1/3',
      hint: `Раздели $${n}$ на $${d}$ с остатком: неполное частное — целая часть, остаток — новый числитель.`,
      steps: [
        `Делим с остатком: $${n} : ${d} = ${w}$ (остаток $${r}$).`,
        `Записываем смешанное число: **$${w}\\frac{${r}}{${d}}$** (\`${w} ${r}/${d}\`).`,
      ],
      skillLabel: 'Выделение целой части',
    };
  }

  if (diff === 'standard') {
    const d = rng.pick([3, 4, 5, 6, 7, 8, 9]);
    const w = rng.int(2, 7);
    const r = rng.int(1, d - 1);
    const top = w * d + r;
    return {
      signature: `mixed-to-imp-${w}-${r}-${d}`,
      kind: 'input',
      prompt: `Представь смешанное число $${w}\\frac{${r}}{${d}}$ в виде **неправильной дроби**:`,
      answer: `${top}/${d}`,
      placeholder: 'a/b',
      hint: `Умножь целую часть $${w}$ на знаменатель $${d}$ и прибавь числитель $${r}$.`,
      steps: [
        `Новый числитель: $${w} \\cdot ${d} + ${r} = ${w * d} + ${r} = ${top}$.`,
        `Знаменатель остаётся прежним ($${d}$) → **$\\frac{${top}}{${d}}$**.`,
      ],
      skillLabel: 'Перевод в неправильную дробь',
    };
  }

  // pro: найти числитель или решить уравнение с делением
  const d = rng.pick([4, 5, 6, 7, 8, 9, 11]);
  const w = rng.int(3, 9);
  const r = rng.int(1, d - 1);
  const top = w * d + r;
  return {
    signature: `mixed-div-eq-${w}-${r}-${d}`,
    kind: 'input',
    prompt: `Найди натуральное число $x$, если $$x : ${d} = ${w}\\frac{${r}}{${d}}$$`,
    answer: String(top),
    placeholder: 'x = ...',
    hint: `Замени деление чертой дроби $\\frac{x}{${d}}$ и переведи смешанное число в неправильную дробь.`,
    steps: [
      `$\\frac{x}{${d}} = ${w}\\frac{${r}}{${d}} = \\frac{${w} \\cdot ${d} + ${r}}{${d}} = \\frac{${top}}{${d}}$.`,
      `Значит, $x = ${top}$.`,
    ],
    skillLabel: 'Связь деления и смешанных чисел',
  };
}

/* ============================================================================
   19. Изображение дробей и смешанных чисел на координатном луче
   ============================================================================ */
function genFracRay(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    const d = rng.pick([4, 5, 6, 8]);
    const n = rng.int(1, d - 1);
    const reduced = formatFraction(n, d);
    return {
      signature: `fray-tick-${n}-${d}`,
      kind: 'input',
      prompt: `Единичный отрезок на координатном луче разделили на **$${d}$** равных частей. Какую координату имеет **$${n}$-я** отметка от нуля?`,
      answer: `${n}/${d}`,
      acceptedAnswers: [reduced],
      placeholder: 'a/b',
      hint: `Одна маленькая часть равна $\\frac{1}{${d}}$, а $${n}$ таких частей — это $\\frac{${n}}{${d}}$.`,
      steps: [
        `Цена одного деления равна $\\frac{1}{${d}}$.`,
        `Отсчитываем $${n}$ делений от $0$ → координата **$\\frac{${n}}{${d}}$**.`,
      ],
      visual: {
        kind: 'fraction_bar',
        numerator: n,
        denominator: d,
        label: `Единичный отрезок поделён на ${d} долей`,
      },
      skillLabel: 'Дробь на координатном луче',
    };
  }

  if (diff === 'standard') {
    const d = rng.pick([5, 6, 7, 8, 9, 10]);
    const a = rng.int(1, d + 4);
    let b = rng.int(1, d + 4);
    if (b === a) b = a + 1;
    const rightPoint = a > b ? `A(${a}/${d})` : `B(${b}/${d})`;
    return {
      signature: `fray-right-${a}-${b}-${d}`,
      kind: 'choice',
      prompt: `Какая из точек расположена **правее** на координатном луче: $A\\left(\\frac{${a}}{${d}}\\right)$ или $B\\left(\\frac{${b}}{${d}}\\right)$?`,
      options: [`A(${a}/${d})`, `B(${b}/${d})`],
      answer: rightPoint,
      hint: 'Правее на координатном луче всегда стоит большее число.',
      steps: [
        `Знаменатели одинаковые ($${d}$), сравниваем числители: $${a} ${a > b ? '>' : '<'} ${b}$.`,
        `Большая дробь лежит правее → **${rightPoint}**.`,
      ],
      skillLabel: 'Расположение дробей на луче',
    };
  }

  // pro: между какими соседними натуральными числами лежит дробь
  const d = rng.pick([3, 4, 5, 6, 7]);
  const w = rng.int(2, 7);
  const r = rng.int(1, d - 1);
  const n = w * d + r;
  const correct = `${w} и ${w + 1}`;
  const options = rng.shuffle([
    correct,
    `${w - 1} и ${w}`,
    `${w + 1} и ${w + 2}`,
    `${w + 2} и ${w + 3}`,
  ]);

  return {
    signature: `fray-between-${n}-${d}`,
    kind: 'choice',
    prompt: `Между какими двумя соседними натуральными числами на координатном луче находится точка $M\\left(\\frac{${n}}{${d}}\\right)$?`,
    options,
    answer: correct,
    hint: `Выдели целую часть из неправильной дроби $\\frac{${n}}{${d}}$.`,
    steps: [
      `Переводим в смешанное число: $\\frac{${n}}{${d}} = ${w}\\frac{${r}}{${d}}$.`,
      `Число больше $${w}$, но меньше $${w + 1}$ → между **${correct}**.`,
    ],
    skillLabel: 'Оценка положения дроби',
  };
}

/* ============================================================================
   20. СОЧ за 1 четверть (микс ключевых тем 1–19)
   ============================================================================ */
function genQ1Soch(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  const pool = [
    genProperties,
    genExpressions,
    genEquations,
    genDivRules,
    genPowers,
    genGcdLcm,
    genFracProperty,
    genMixedNumbers,
  ];
  return rng.pick(pool)(diff, rng);
}

export const QUARTER1_GENERATORS: Record<string, GeneratorEntry> = {
  q1_natural: {
    id: 'q1_natural',
    title: '1. Натуральные числа и нуль',
    quarter: 1,
    generate: genNatural,
  },
  q1_coord_ray: {
    id: 'q1_coord_ray',
    title: '2. Координатный луч и неравенства',
    quarter: 1,
    generate: genCoordRay,
  },
  q1_properties: {
    id: 'q1_properties',
    title: '3. Свойства арифметических действий',
    quarter: 1,
    generate: genProperties,
  },
  q1_expressions: {
    id: 'q1_expressions',
    title: '4. Выражения и упрощение',
    quarter: 1,
    generate: genExpressions,
  },
  q1_equations: {
    id: 'q1_equations',
    title: '5. Уравнения',
    quarter: 1,
    generate: genEquations,
  },
  q1_formulas: {
    id: 'q1_formulas',
    title: '6. Формулы и текстовые задачи',
    quarter: 1,
    generate: genFormulas,
  },
  q1_sequences: {
    id: 'q1_sequences',
    title: '7. Последовательности',
    quarter: 1,
    generate: genSequences,
  },
  q1_divisors: {
    id: 'q1_divisors',
    title: '8. Делители и кратные',
    quarter: 1,
    generate: genDivisors,
  },
  q1_primes: {
    id: 'q1_primes',
    title: '9. Простые и составные числа',
    quarter: 1,
    generate: genPrimes,
  },
  q1_div_props: {
    id: 'q1_div_props',
    title: '10. Свойства делимости',
    quarter: 1,
    generate: genDivProperties,
  },
  q1_div_rules: {
    id: 'q1_div_rules',
    title: '11. Признаки делимости',
    quarter: 1,
    generate: genDivRules,
  },
  q1_powers: {
    id: 'q1_powers',
    title: '12. Степень натурального числа',
    quarter: 1,
    generate: genPowers,
  },
  q1_factorization: {
    id: 'q1_factorization',
    title: '13. Разложение на простые множители',
    quarter: 1,
    generate: genFactorization,
  },
  q1_gcd_lcm: {
    id: 'q1_gcd_lcm',
    title: '14. НОД, взаимно простые и НОК',
    quarter: 1,
    generate: genGcdLcm,
  },
  q1_frac_intro: {
    id: 'q1_frac_intro',
    title: '15. Обыкновенные дроби',
    quarter: 1,
    generate: genFracIntro,
  },
  q1_frac_prop: {
    id: 'q1_frac_prop',
    title: '16. Основное свойство дроби',
    quarter: 1,
    generate: genFracProperty,
  },
  q1_frac_proper: {
    id: 'q1_frac_proper',
    title: '17. Правильные и неправильные дроби',
    quarter: 1,
    generate: genFracProper,
  },
  q1_mixed: {
    id: 'q1_mixed',
    title: '18. Смешанные числа',
    quarter: 1,
    generate: genMixedNumbers,
  },
  q1_frac_ray: {
    id: 'q1_frac_ray',
    title: '19. Дроби на координатном луче',
    quarter: 1,
    generate: genFracRay,
  },
  q1_soch: {
    id: 'q1_soch',
    title: '20. Микс 1-й четверти (СОЧ)',
    quarter: 1,
    generate: genQ1Soch,
  },
};
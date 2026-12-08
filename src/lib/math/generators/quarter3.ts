import { gcd } from '@/lib/math/utils';
import type {
  GeneratedTask,
  GeneratorEntry,
  MathRng,
  TaskDifficulty,
} from './types';

function fmtDec(val: number, maxDecimals = 4): string {
  const rounded = Number(val.toFixed(maxDecimals));
  return String(Object.is(rounded, -0) ? 0 : rounded).replace('.', ',');
}

function decAccepted(val: number, maxDecimals = 4): string[] {
  const rounded = Number(val.toFixed(maxDecimals));
  const dot = String(Object.is(rounded, -0) ? 0 : rounded);
  const comma = dot.replace('.', ',');
  return Array.from(new Set([comma, dot]));
}

function formatFracPlain(n: number, d: number): string {
  const g = gcd(n, d);
  const rn = n / g;
  const rd = d / g;
  if (rd === 1) return String(rn);
  if (rn > rd) {
    return `${Math.floor(rn / rd)} ${rn % rd}/${rd}`;
  }
  return `${rn}/${rd}`;
}

function buildFracAccepted(n: number, d: number): string[] {
  const g = gcd(n, d);
  const rn = n / g;
  const rd = d / g;
  const res = new Set<string>();
  if (rd === 1) {
    res.add(String(rn));
  } else {
    res.add(`${rn}/${rd}`);
    if (rn > rd) {
      res.add(`${Math.floor(rn / rd)} ${rn % rd}/${rd}`);
    }
  }
  if (d !== rd) {
    res.add(`${n}/${d}`);
    if (n > d && n % d !== 0) {
      res.add(`${Math.floor(n / d)} ${n % d}/${d}`);
    }
  }
  return Array.from(res);
}

/* ============================================================================
   29. Задачи на нахождение дроби от числа и числа по его дроби
   ============================================================================ */
function genFracParts(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    const d = rng.pick([3, 4, 5, 6, 7, 8, 9, 10]);
    const n = rng.int(1, d - 1);
    const unit = rng.int(3, 14);
    const total = d * unit;
    const ans = n * unit;

    return {
      signature: `q3-fp-of-${n}-${d}-${total}`,
      kind: 'input',
      prompt: `Найди **$\\frac{${n}}{${d}}$** от числа **$${total}$**:`,
      answer: String(ans),
      placeholder: 'Ответ...',
      hint: `Раздели $${total}$ на знаменатель $${d}$ (найдёшь $1$ долю) и умножь на числитель $${n}$.`,
      steps: [
        `Одна доля $\\frac{1}{${d}}$ равна $${total} : ${d} = ${unit}$.`,
        `Берём $${n}$ таких долей: $${unit} \\cdot ${n} = ${ans}$.`,
      ],
      visual: {
        kind: 'fraction_bar',
        numerator: n,
        denominator: d,
        label: `Все ${d} частей = ${total}`,
      },
      skillLabel: 'Дробь от числа',
    };
  }

  if (diff === 'standard') {
    const d = rng.pick([4, 5, 6, 7, 8, 9]);
    const n = rng.int(2, d - 1);
    const unit = rng.int(4, 15);
    const part = n * unit;
    const total = d * unit;

    return {
      signature: `q3-fp-by-${n}-${d}-${part}`,
      kind: 'input',
      prompt: `Найди **всё число**, если его **$\\frac{${n}}{${d}}$** равны **$${part}$**:`,
      answer: String(total),
      placeholder: 'Всё число...',
      hint: `Если $${n}$ долей равны $${part}$, то одна доля равна $${part} : ${n}$. Затем умножь на все $${d}$ долей!`,
      steps: [
        `Находим $1$ долю: $${part} : ${n} = ${unit}$.`,
        `Находим всё число ($${d}$ долей): $${unit} \\cdot ${d} = ${total}$.`,
      ],
      skillLabel: 'Число по его дроби',
    };
  }

  // pro: двухшаговая задача с тенге
  const d = rng.pick([4, 5, 6, 8]);
  const n = rng.int(1, d - 1);
  const unit = rng.pick([200, 300, 400, 500, 600, 800]);
  const total = d * unit;
  const spent = n * unit;
  const left = total - spent;

  return {
    signature: `q3-fp-word-${n}-${d}-${total}`,
    kind: 'input',
    prompt: `У Армана было **$${total}$ тенге**. На книгу он потратил **$\\frac{${n}}{${d}}$** всех денег. Сколько тенге у него **осталось**?`,
    answer: String(left),
    placeholder: 'тенге...',
    hint: `Найди, сколько денег потрачено ($${total} : ${d} \\cdot ${n}$), и вычти эту сумму из $${total}$.`,
    steps: [
      `Потратил на книгу: $${total} : ${d} \\cdot ${n} = ${spent}$ тг.`,
      `Осталось: $${total} - ${spent} = ${left}$ тг.`,
    ],
    skillLabel: 'Текстовая задача на дроби',
  };
}

/* ============================================================================
   30. Задачи на совместную работу
   ============================================================================ */
function genJointWork(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    const t = rng.pick([4, 5, 6, 8, 9, 10, 12]);
    const k = rng.int(1, t - 1);
    const ans = formatFracPlain(k, t);

    return {
      signature: `q3-jw-part-${k}-${t}`,
      kind: 'input',
      prompt: `Насос наполняет весь бассейн за **$${t}$ ч**. Какую **часть** бассейна он наполнит за **$${k}$ ч**? *(Ответ запиши дробью, напр. \`1/4\`)*`,
      answer: ans,
      acceptedAnswers: buildFracAccepted(k, t),
      placeholder: 'a/b',
      hint: `За $1$ час насос наполняет $\\frac{1}{${t}}$ бассейна, значит за $${k}$ ч — в $${k}$ раз больше.`,
      steps: [
        `Производительность за $1$ ч: $\\frac{1}{${t}}$ бассейна.`,
        `За $${k}$ ч: $\\frac{1}{${t}} \\cdot ${k} = \\frac{${k}}{${t}}$${ans !== `${k}/${t}` ? ` = ${ans}` : ''}.`,
      ],
      visual: {
        kind: 'fraction_bar',
        numerator: k,
        denominator: t,
        label: `За ${k} из ${t} часов`,
      },
      skillLabel: 'Производительность труда',
    };
  }

  if (diff === 'standard') {
    const cleanPairs: [number, number, number][] = [
      [3, 6, 2],
      [4, 12, 3],
      [6, 12, 4],
      [10, 15, 6],
      [12, 24, 8],
      [15, 30, 10],
      [20, 30, 12],
      [6, 3, 2],
      [12, 4, 3],
    ];
    const [a, b, ans] = rng.pick(cleanPairs);

    return {
      signature: `q3-jw-two-${a}-${b}`,
      kind: 'input',
      prompt: `Первый мастер выполняет заказ за **$${a}$ ч**, а второй — за **$${b}$ ч**. За сколько часов они выполнят этот заказ, **работая вместе**?`,
      answer: String(ans),
      placeholder: 'часов...',
      hint: `Сложи их часовые доли $\\frac{1}{${a}} + \\frac{1}{${b}}$, а затем раздели всю работу ($1$) на общую скорость.`,
      steps: [
        `За $1$ час вместе выполнят: $\\frac{1}{${a}} + \\frac{1}{${b}} = \\frac{1}{${ans}}$ заказа.`,
        `Значит, весь заказ вдвоём они сделают за $1 : \\frac{1}{${ans}} = ${ans}$ ч.`,
      ],
      skillLabel: 'Совместная работа',
    };
  }

  // pro: какую часть работы выполнят вместе за k часов
  const pairs: [number, number][] = [
    [6, 12],
    [4, 12],
    [10, 15],
    [6, 9],
    [8, 24],
    [12, 24],
  ];
  const [a, b] = rng.pick(pairs);
  const combinedNum = a + b;
  const combinedDen = a * b;
  const g = gcd(combinedNum, combinedDen);
  const rateN = combinedNum / g;
  const rateD = combinedDen / g;
  const maxK = Math.max(1, Math.floor((rateD - 1) / rateN));
  const k = rng.int(1, Math.min(3, maxK));
  const totalN = rateN * k;
  const ans = formatFracPlain(totalN, rateD);

  return {
    signature: `q3-jw-k-${a}-${b}-${k}`,
    kind: 'input',
    prompt: `Первая труба наполняет бак за $${a}$ ч, вторая — за $${b}$ ч. Какую **часть** бака они наполнят вместе за **$${k}$ ч**? *(Ответ — дробь)*`,
    answer: ans,
    acceptedAnswers: buildFracAccepted(totalN, rateD),
    placeholder: 'a/b',
    hint: `Найди общую часть за $1$ час ($\\frac{1}{${a}} + \\frac{1}{${b}}$) и умножь на $${k}$.`,
    steps: [
      `За $1$ час обе трубы наполнят: $\\frac{1}{${a}} + \\frac{1}{${b}} = \\frac{${rateN}}{${rateD}}$ бака.`,
      `За $${k}$ ч: $\\frac{${rateN}}{${rateD}} \\cdot ${k} = \\frac{${totalN}}{${rateD}}$${ans !== `${totalN}/${rateD}` ? ` = ${ans}` : ''}.`,
    ],
    skillLabel: 'Совместная работа за время',
  };
}

/* ============================================================================
   31. Десятичная дробь. Чтение и запись десятичных дробей
   ============================================================================ */
function genDecIntro(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    const whole = rng.int(0, 9);
    const isHundredths = rng.int(0, 1) === 1;
    const den = isHundredths ? 100 : 10;
    const num = isHundredths
      ? rng.int(0, 9) * 10 + rng.int(1, 9)
      : rng.int(1, 9);
    const val = whole + num / den;
    const ans = fmtDec(val);
    const fracStr = whole === 0 ? `\\frac{${num}}{${den}}` : `${whole}\\frac{${num}}{${den}}`;

    return {
      signature: `q3-di-write-${whole}-${num}-${den}`,
      kind: 'input',
      prompt: `Запиши дробь в виде **десятичной дроби**: $$${fracStr}$$`,
      answer: ans,
      acceptedAnswers: decAccepted(val),
      placeholder: 'Например: 3,07',
      hint: `После запятой должно быть столько знаков, сколько нулей в знаменателе $${den}$ (если цифр не хватает — допиши ноль сразу после запятой).`,
      steps: [
        `В знаменателе $${den}$ ровно $${isHundredths ? 2 : 1}$ ${isHundredths ? 'нуля' : 'ноль'} → столько же знаков после запятой.`,
        `$${fracStr} = ${ans}$.`,
      ],
      skillLabel: 'Запись десятичной дроби',
    };
  }

  if (diff === 'standard') {
    const w = rng.int(1, 9);
    const d1 = rng.int(0, 9);
    const d2 = rng.int(0, 9);
    const d3 = rng.int(1, 9);
    const str = `${w},${d1}${d2}${d3}`;
    const target = rng.pick([
      { name: 'десятых', digit: d1, pos: '1-я цифра после запятой' },
      { name: 'сотых', digit: d2, pos: '2-я цифра после запятой' },
      { name: 'тысячных', digit: d3, pos: '3-я цифра после запятой' },
    ]);

    return {
      signature: `q3-di-place-${str}-${target.name}`,
      kind: 'input',
      prompt: `Какая цифра стоит в разряде **${target.name}** числа **$${str}$**?`,
      answer: String(target.digit),
      placeholder: 'Цифра...',
      hint: 'Разряды после запятой слева направо: десятые → сотые → тысячные.',
      steps: [
        `В числе $${str}$ разряд ${target.name} — это ${target.pos}.`,
        `Ответ: **$${target.digit}$**.`,
      ],
      skillLabel: 'Разряды десятичной дроби',
    };
  }

  // pro: запись по словесной формулировке с нулями
  const w = rng.int(0, 12);
  const k = rng.int(1, 9);
  const isThousandths = rng.int(0, 1) === 1;
  const val = isThousandths ? w + k / 1000 : w + k / 100;
  const ans = fmtDec(val);
  const wordPart = isThousandths
    ? k === 1
      ? 'одна тысячная'
      : k < 5
        ? `${k} тысячные`
        : `${k} тысячных`
    : k === 1
      ? 'одна сотая'
      : k < 5
        ? `${k} сотые`
        : `${k} сотых`;

  return {
    signature: `q3-di-words-${w}-${k}-${isThousandths ? 3 : 2}`,
    kind: 'input',
    prompt: `Запиши цифрами десятичную дробь: **«${w} ${w === 1 ? 'целая' : 'целых'} ${wordPart}»**`,
    answer: ans,
    acceptedAnswers: decAccepted(val),
    placeholder: 'Например: 5,007',
    hint: `В «${isThousandths ? 'тысячных' : 'сотых'}» после запятой должно стоять ровно **$${isThousandths ? 3 : 2}$** знака — пустые разряды заполни нулями!`,
    steps: [
      `Целая часть: $${w}$.`,
      `Дробная часть (${isThousandths ? '3 знака' : '2 знака'}): ставим нули перед $${k}$ → **$${ans}$**.`,
    ],
    skillLabel: 'Словесная запись дроби',
  };
}

/* ============================================================================
   32. Перевод десятичной дроби в обыкновенную (и обратно)
   ============================================================================ */
function genDecToFrac(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    const pool: { dec: string; n: number; d: number }[] = [
      { dec: '0,2', n: 1, d: 5 },
      { dec: '0,4', n: 2, d: 5 },
      { dec: '0,5', n: 1, d: 2 },
      { dec: '0,6', n: 3, d: 5 },
      { dec: '0,8', n: 4, d: 5 },
      { dec: '0,25', n: 1, d: 4 },
      { dec: '0,75', n: 3, d: 4 },
      { dec: '0,15', n: 3, d: 20 },
      { dec: '0,35', n: 7, d: 20 },
      { dec: '0,45', n: 9, d: 20 },
    ];
    const item = rng.pick(pool);
    const rawDen = item.dec.split(',')[1].length === 1 ? 10 : 100;
    const rawNum = Number(item.dec.split(',')[1]);

    return {
      signature: `q3-dtf-base-${item.dec}`,
      kind: 'input',
      prompt: `Переведи десятичную дробь **$${item.dec}$** в **несократимую обыкновенную дробь**:`,
      answer: `${item.n}/${item.d}`,
      placeholder: 'a/b',
      hint: `Запиши как $\\frac{${rawNum}}{${rawDen}}$ и сократи числитель и знаменатель на их НОД.`,
      steps: [
        `$${item.dec} = \\frac{${rawNum}}{${rawDen}}$.`,
        `Сокращаем на $${gcd(rawNum, rawDen)}$ → **$\\frac{${item.n}}{${item.d}}$**.`,
      ],
      skillLabel: 'Десятичная → обыкновенная',
    };
  }

  if (diff === 'standard') {
    const w = rng.int(1, 7);
    const parts: { tail: string; n: number; d: number }[] = [
      { tail: '2', n: 1, d: 5 },
      { tail: '5', n: 1, d: 2 },
      { tail: '4', n: 2, d: 5 },
      { tail: '6', n: 3, d: 5 },
      { tail: '8', n: 4, d: 5 },
      { tail: '25', n: 1, d: 4 },
      { tail: '75', n: 3, d: 4 },
    ];
    const p = rng.pick(parts);
    const decStr = `${w},${p.tail}`;
    const impN = w * p.d + p.n;

    return {
      signature: `q3-dtf-mix-${w}-${p.tail}`,
      kind: 'input',
      prompt: `Запиши десятичную дробь **$${decStr}$** в виде **смешанного числа** с несократимой дробной частью *(через пробел, напр. \`2 1/4\`)*:`,
      answer: `${w} ${p.n}/${p.d}`,
      acceptedAnswers: [`${impN}/${p.d}`],
      placeholder: 'Например: 2 1/4',
      hint: `Целую часть $${w}$ оставь без изменений, а дробную часть $0,${p.tail}$ переведи в обыкновенную и сократи.`,
      steps: [
        `Целая часть: $${w}$.`,
        `Дробная часть: $0,${p.tail} = \\frac{${p.n}}{${p.d}}$ → ответ **$${w}\\frac{${p.n}}{${p.d}}$**.`,
      ],
      skillLabel: 'Десятичная → смешанное',
    };
  }

  // pro: обыкновенная дробь → десятичная (приведение к 10, 100, 1000)
  const convPool: { n: number; d: number; dec: number; mult: number; pow: number }[] = [
    { n: 1, d: 4, dec: 0.25, mult: 25, pow: 100 },
    { n: 3, d: 4, dec: 0.75, mult: 25, pow: 100 },
    { n: 3, d: 5, dec: 0.6, mult: 2, pow: 10 },
    { n: 4, d: 5, dec: 0.8, mult: 2, pow: 10 },
    { n: 3, d: 20, dec: 0.15, mult: 5, pow: 100 },
    { n: 7, d: 20, dec: 0.35, mult: 5, pow: 100 },
    { n: 9, d: 25, dec: 0.36, mult: 4, pow: 100 },
    { n: 11, d: 25, dec: 0.44, mult: 4, pow: 100 },
    { n: 1, d: 8, dec: 0.125, mult: 125, pow: 1000 },
    { n: 3, d: 8, dec: 0.375, mult: 125, pow: 1000 },
  ];
  const c = rng.pick(convPool);
  const ans = fmtDec(c.dec);

  return {
    signature: `q3-ftd-${c.n}-${c.d}`,
    kind: 'input',
    prompt: `Переведи обыкновенную дробь в **десятичную**: $$\\frac{${c.n}}{${c.d}}$$`,
    answer: ans,
    acceptedAnswers: decAccepted(c.dec),
    placeholder: 'Например: 0,25',
    hint: `Домножь числитель и знаменатель на $${c.mult}$, чтобы в знаменателе получилось $${c.pow}$ (или раздели $${c.n}$ на $${c.d}$ уголком).`,
    steps: [
      `Домножаем на $${c.mult}$: $\\frac{${c.n} \\cdot ${c.mult}}{${c.d} \\cdot ${c.mult}} = \\frac{${c.n * c.mult}}{${c.pow}}$.`,
      `Записываем десятичной дробью: **$${ans}$**.`,
    ],
    skillLabel: 'Обыкновенная → десятичная',
  };
}

/* ============================================================================
   33. Десятичные дроби на координатном луче. Сравнение
   ============================================================================ */
function genDecRayCmp(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    const w = rng.int(1, 8);
    const roll = rng.int(0, 2);
    let aStr = '';
    let bStr = '';
    let aVal = 0;
    let bVal = 0;

    if (roll === 0) {
      // Ловушка: 3,4 vs 3,28
      const d1 = rng.int(2, 8);
      const d2 = rng.int(1, d1 - 1);
      const h2 = rng.int(2, 9);
      aStr = `${w},${d1}`;
      bStr = `${w},${d2}${h2}`;
      aVal = w + d1 / 10;
      bVal = w + (d2 * 10 + h2) / 100;
    } else if (roll === 1) {
      // Равные с нулём на конце: 4,5 и 4,50
      const d1 = rng.int(1, 9);
      aStr = `${w},${d1}`;
      bStr = `${w},${d1}0`;
      aVal = w + d1 / 10;
      bVal = aVal;
    } else {
      // 2,08 vs 2,2
      const h1 = rng.int(1, 9);
      const d2 = rng.int(1, 7);
      aStr = `${w},0${h1}`;
      bStr = `${w},${d2}`;
      aVal = w + h1 / 100;
      bVal = w + d2 / 10;
    }

    const sign = aVal < bVal ? '<' : aVal > bVal ? '>' : '=';
    return {
      signature: `q3-dcmp-${aStr}-${bStr}`,
      kind: 'choice',
      prompt: `Сравни десятичные дроби (не попадись на разное число цифр!): $$${aStr} \\;\\square\\; ${bStr}$$`,
      options: ['<', '=', '>'],
      answer: sign,
      hint: 'Уравняй количество знаков после запятой, дописав ноль справа, и сравнивай поразрядно слева направо!',
      steps: [
        `Уравниваем знаки после запятой и сравниваем десятые и сотые.`,
        `Получаем: **$${aStr} ${sign} ${bStr}$**.`,
      ],
      skillLabel: 'Сравнение десятичных',
    };
  }

  if (diff === 'standard') {
    const startW = rng.int(1, 5);
    const step = rng.int(1, 9);
    const val = startW + step / 10;
    const ans = fmtDec(val);

    return {
      signature: `q3-dray-${startW}-${step}`,
      kind: 'input',
      prompt: `Единичный отрезок между $${startW}$ и $${startW + 1}$ разбит на $10$ равных частей. Запиши координату точки $A$ (это **$${step}$-е** деление после $${startW}$):`,
      answer: ans,
      acceptedAnswers: decAccepted(val),
      placeholder: `Например: ${startW},4`,
      hint: `Каждое маленькое деление равно $0,1$. Прибавь $${step}$ десятых к $${startW}$.`,
      steps: [
        `Цена одного деления: $0,1$.`,
        `Отсчитываем $${step}$ шагов вправо от $${startW}$ → $A(${ans})$.`,
      ],
      visual: {
        kind: 'number_line',
        min: startW,
        max: startW + 1,
        points: [{ value: val, label: 'A(?)', highlight: true }],
      },
      skillLabel: 'Десятичная дробь на луче',
    };
  }

  // pro: найти наибольшее из 4 похожих чисел
  const w = rng.int(2, 7);
  const d = rng.int(3, 8);
  const candidates = [
    { str: `${w},${d}`, val: w + d / 10 },
    { str: `${w},0${d}`, val: w + d / 100 },
    { str: `${w},${d - 1}9`, val: w + ((d - 1) * 10 + 9) / 100 },
    { str: `${w},00${d}`, val: w + d / 1000 },
  ];
  const maxItem = candidates[0];

  return {
    signature: `q3-dmax-${w}-${d}`,
    kind: 'choice',
    prompt: `Выбери **наибольшее** из этих чисел:`,
    options: rng.shuffle(candidates.map((c) => c.str)),
    answer: maxItem.str,
    hint: `Сравнивай разряд **десятых** (первую цифру сразу после запятой) — кто больше там, тот и больше всего числа!`,
    steps: [
      `В разряде десятых у числа $${maxItem.str}$ стоит цифра $${d}$ — она больше, чем $${d - 1}$ и $0$.`,
      `Наибольшее число: **$${maxItem.str}$**.`,
    ],
    skillLabel: 'Поразрядное сравнение',
  };
}

/* ============================================================================
   34. Сложение и вычитание десятичных дробей
   ============================================================================ */
function genDecAddSub(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    const aInt = rng.int(1, 8) * 10 + rng.int(1, 9);
    const bInt = rng.int(1, 6) * 10 + rng.int(1, 9);
    const isAdd = rng.int(0, 1) === 0;
    let big = aInt;
    let small = bInt;
    if (!isAdd && big === small) big += 10;
    if (big < small) [big, small] = [small, big];

    const resInt = isAdd ? aInt + bInt : big - small;
    const xStr = fmtDec((isAdd ? aInt : big) / 10);
    const yStr = fmtDec((isAdd ? bInt : small) / 10);
    const ans = fmtDec(resInt / 10);
    const op = isAdd ? '+' : '-';

    return {
      signature: `q3-das-b-${op}-${xStr}-${yStr}`,
      kind: 'input',
      prompt: `Вычисли: $$${xStr} ${op} ${yStr}$$`,
      answer: ans,
      acceptedAnswers: decAccepted(resInt / 10),
      placeholder: 'Например: 5,4',
      hint: 'Запиши запятую строго под запятой и выполни действие поразрядно.',
      steps: [`$${xStr} ${op} ${yStr} = ${ans}$.`],
      skillLabel: 'Сложение и вычитание (десятые)',
    };
  }

  if (diff === 'standard') {
    // Гарантированно разное число знаков после запятой: 1 знак (a10) и 2 знака (b100)
    const isAdd = rng.int(0, 1) === 0;
    const a10 = isAdd
      ? rng.int(2, 8) * 10 + rng.int(1, 9)
      : rng.int(5, 8) * 10 + rng.int(1, 9);
    const b100 = rng.int(1, 4) * 100 + rng.int(0, 9) * 10 + rng.int(1, 9);
    const a100 = a10 * 10;
    const aStr = fmtDec(a10 / 10);
    const bStr = fmtDec(b100 / 100);

    if (isAdd) {
      const res = a100 + b100;
      const ans = fmtDec(res / 100);
      return {
        signature: `q3-das-s-add-${a10}-${b100}`,
        kind: 'input',
        prompt: `Вычисли (сначала уравняй знаки после запятой!): $$${aStr} + ${bStr}$$`,
        answer: ans,
        acceptedAnswers: decAccepted(res / 100),
        placeholder: 'Ответ...',
        hint: `Допиши ноль справа: $${aStr} = ${aStr}0$, затем сложи запятую под запятой.`,
        steps: [
          `Уравниваем знаки: $${aStr}0 + ${bStr}$.`,
          `Складываем поразрядно → **$${ans}$**.`,
        ],
        skillLabel: 'Уравнивание разрядов (+)',
      };
    }

    const res = a100 - b100;
    const ans = fmtDec(res / 100);
    return {
      signature: `q3-das-s-sub-${a100}-${b100}`,
      kind: 'input',
      prompt: `Найди разность (не забудь дописать ноль справа!): $$${aStr} - ${bStr}$$`,
      answer: ans,
      acceptedAnswers: decAccepted(res / 100),
      placeholder: 'Ответ...',
      hint: `Запиши запятую под запятой и допиши ноль справа у уменьшаемого: $${aStr} = ${aStr}0$.`,
      steps: [
        `Уравниваем знаки: $${aStr}0 - ${bStr}$.`,
        `Вычитаем поразрядно → **$${ans}$**.`,
      ],
      skillLabel: 'Уравнивание разрядов (−)',
    };
  }

  // pro: вычитание из целого числа (у вычитаемого всегда 2 знака после запятой)
  const nat = rng.int(5, 20);
  const subWhole = rng.int(1, nat - 2);
  const sub100 = subWhole * 100 + rng.int(0, 9) * 10 + rng.int(1, 9);
  const res100 = nat * 100 - sub100;
  const subStr = fmtDec(sub100 / 100);
  const ans = fmtDec(res100 / 100);

  return {
    signature: `q3-das-nat-${nat}-${sub100}`,
    kind: 'input',
    prompt: `Вычти десятичную дробь из натурального числа: $$${nat} - ${subStr}$$`,
    answer: ans,
    acceptedAnswers: decAccepted(res100 / 100),
    placeholder: 'Ответ...',
    hint: `Представь натуральное число как $${nat},00$ и вычитай столбиком запятая под запятой.`,
    steps: [
      `Дописываем запятую и нули: $${nat},00 - ${subStr}$.`,
      `Вычитаем столбиком → **$${ans}$**.`,
    ],
    skillLabel: 'Вычитание из натурального',
  };
}

/* ============================================================================
   35. Умножение десятичной дроби на натуральное число
   ============================================================================ */
function genDecMulNat(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    const a10 = rng.int(1, 6) * 10 + rng.int(1, 9);
    const k = rng.int(2, 8);
    const prod = a10 * k;
    const aStr = fmtDec(a10 / 10);
    const ans = fmtDec(prod / 10);

    return {
      signature: `q3-dmn-b-${a10}-${k}`,
      kind: 'input',
      prompt: `Умножь десятичную дробь на натуральное число: $$${aStr} \\cdot ${k}$$`,
      answer: ans,
      acceptedAnswers: decAccepted(prod / 10),
      placeholder: 'Ответ...',
      hint: `Умножь $${a10} \\cdot ${k}$, не обращая внимания на запятую, и отдели справа $1$ знак.`,
      steps: [
        `Умножаем натуральные числа: $${a10} \\cdot ${k} = ${prod}$.`,
        `Отделяем $1$ знак запятой справа → **$${ans}$**.`,
      ],
      skillLabel: 'Умножение на натуральное',
    };
  }

  if (diff === 'standard') {
    const a100 = rng.int(1, 4) * 100 + rng.int(0, 9) * 10 + rng.int(1, 9);
    const k = rng.int(3, 9);
    const prod = a100 * k;
    const aStr = fmtDec(a100 / 100);
    const ans = fmtDec(prod / 100);

    return {
      signature: `q3-dmn-s-${a100}-${k}`,
      kind: 'input',
      prompt: `Вычисли произведение: $$${aStr} \\cdot ${k}$$`,
      answer: ans,
      acceptedAnswers: decAccepted(prod / 100),
      placeholder: 'Ответ...',
      hint: `Умножь как целые числа ($${a100} \\cdot ${k}$) и отдели запятой $2$ знака справа.`,
      steps: [
        `$${a100} \\cdot ${k} = ${prod}$.`,
        `Отделяем $2$ знака справа → **$${ans}$**.`,
      ],
      skillLabel: 'Умножение сотых на число',
    };
  }

  // pro: периметр квадрата или правильного многоугольника
  const sides = rng.pick([3, 4, 5, 6]);
  const shapeName =
    sides === 3
      ? 'равностороннего треугольника'
      : sides === 4
        ? 'квадрата'
        : sides === 5
          ? 'правильного пятиугольника'
          : 'правильного шестиугольника';
  const side100 = rng.int(1, 6) * 100 + rng.int(0, 9) * 10 + rng.int(1, 9);
  const perim100 = side100 * sides;
  const sideStr = fmtDec(side100 / 100);
  const ans = fmtDec(perim100 / 100);

  return {
    signature: `q3-dmn-p-${sides}-${side100}`,
    kind: 'input',
    prompt: `Найди периметр **${shapeName}** (в см), если длина одной его стороны равна **$${sideStr}$ см**:`,
    answer: ans,
    acceptedAnswers: decAccepted(perim100 / 100),
    placeholder: 'см...',
    hint: `У этой фигуры $${sides}$ равных сторон — умножь $${sideStr}$ на $${sides}$.`,
    steps: [
      `$P = ${sideStr} \\cdot ${sides}$.`,
      `Вычисляем: $${side100} \\cdot ${sides} = ${perim100}$ → отделяем $2$ знака → **$${ans}$ см**.`,
    ],
    skillLabel: 'Периметр с десятичными',
  };
}

/* ============================================================================
   36. Умножение десятичных дробей
   ============================================================================ */
function genDecMulDec(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    const a10 = rng.int(1, 4) * 10 + rng.int(1, 9);
    const b10 = rng.int(2, 9);
    const prod = a10 * b10;
    const aStr = fmtDec(a10 / 10);
    const bStr = fmtDec(b10 / 10);
    const ans = fmtDec(prod / 100);

    return {
      signature: `q3-dmd-b-${a10}-${b10}`,
      kind: 'input',
      prompt: `Умножь десятичные дроби: $$${aStr} \\cdot ${bStr}$$`,
      answer: ans,
      acceptedAnswers: decAccepted(prod / 100),
      placeholder: 'Ответ...',
      hint: `Умножь $${a10} \\cdot ${b10}$ и отдели справа $1 + 1 = 2$ знака запятой.`,
      steps: [
        `Умножаем без запятых: $${a10} \\cdot ${b10} = ${prod}$.`,
        `Всего знаков после запятой в обоих множителях: $1 + 1 = 2$ → **$${ans}$**.`,
      ],
      skillLabel: 'Умножение десятичных',
    };
  }

  if (diff === 'standard') {
    // С нулями впереди (ловушка!) — оба множителя гарантированно с нужным числом знаков
    const a10 = rng.int(2, 9);
    const b100 = rng.pick([3, 4, 5, 6, 7, 8, 9, 11, 12, 13, 14, 15, 16, 17, 18, 19]);
    const prod = a10 * b100;
    const aStr = fmtDec(a10 / 10);
    const bStr = fmtDec(b100 / 100);
    const ans = fmtDec(prod / 1000);

    return {
      signature: `q3-dmd-s-${a10}-${b100}`,
      kind: 'input',
      prompt: `Вычисли внимательно (посчитай общее число знаков после запятой!): $$${aStr} \\cdot ${bStr}$$`,
      answer: ans,
      acceptedAnswers: decAccepted(prod / 1000),
      placeholder: 'Например: 0,024',
      hint: `Умножь $${a10} \\cdot ${b100} = ${prod}$ и отдели запятой $1 + 2 = 3$ знака справа (при нехватке цифр допиши нули слева).`,
      steps: [
        `$${a10} \\cdot ${b100} = ${prod}$.`,
        `Отделяем $3$ знака справа → **$${ans}$**.`,
      ],
      skillLabel: 'Запятая при умножении',
    };
  }

  // pro: площадь прямоугольника
  const a10 = rng.int(1, 5) * 10 + rng.int(1, 9);
  const b10 = rng.int(1, 3) * 10 + rng.int(1, 9);
  const area100 = a10 * b10;
  const aStr = fmtDec(a10 / 10);
  const bStr = fmtDec(b10 / 10);
  const ans = fmtDec(area100 / 100);

  return {
    signature: `q3-dmd-area-${a10}-${b10}`,
    kind: 'input',
    prompt: `Найди площадь прямоугольной комнаты (в $\\text{м}^2$) длиной **$${aStr}$ м** и шириной **$${bStr}$ м**:`,
    answer: ans,
    acceptedAnswers: decAccepted(area100 / 100),
    placeholder: 'м²...',
    hint: `Площадь равна произведению сторон: $S = ${aStr} \\cdot ${bStr}$.`,
    steps: [
      `Умножаем $${a10} \\cdot ${b10} = ${area100}$.`,
      `Отделяем $2$ знака справа → **$${ans}$ $\\text{м}^2$**.`,
    ],
    skillLabel: 'Площадь с десятичными',
  };
}

/* ============================================================================
   37. Деление десятичной дроби на натуральное число
   ============================================================================ */
function genDecDivNat(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    const d = rng.int(2, 8);
    let q10 = rng.int(12, 65);
    while ((q10 * d) % 10 === 0) q10++;
    const n10 = q10 * d;
    const nStr = fmtDec(n10 / 10);
    const ans = fmtDec(q10 / 10);

    return {
      signature: `q3-ddn-b-${n10}-${d}`,
      kind: 'input',
      prompt: `Раздели десятичную дробь на натуральное число: $$${nStr} : ${d}$$`,
      answer: ans,
      acceptedAnswers: decAccepted(q10 / 10),
      placeholder: 'Ответ...',
      hint: 'Дели уголком как обычные числа, но поставь запятую в частном сразу, как закончишь делить целую часть.',
      steps: [
        `Делим $${nStr}$ на $${d}$ уголком.`,
        `Получаем частное **$${ans}$** (проверка: $${ans} \\cdot ${d} = ${nStr}$).`,
      ],
      skillLabel: 'Деление на натуральное',
    };
  }

  if (diff === 'standard') {
    // Целая часть меньше делителя → начинается с 0,
    const d = rng.pick([4, 5, 6, 8]);
    let q100 = rng.int(15, 85);
    while ((q100 * d) % 100 === 0) q100++;
    const n100 = q100 * d;
    const nStr = fmtDec(n100 / 100);
    const ans = fmtDec(q100 / 100);

    return {
      signature: `q3-ddn-s-${n100}-${d}`,
      kind: 'input',
      prompt: `Выполни деление (обрати внимание на целую часть!): $$${nStr} : ${d}$$`,
      answer: ans,
      acceptedAnswers: decAccepted(q100 / 100),
      placeholder: 'Например: 0,45',
      hint: `Если целая часть меньше делителя $${d}$, то частное начинается с **$0,$**!`,
      steps: [
        `Делим $${nStr}$ на $${d}$ уголком (целая часть меньше $${d}$, пишем $0,$).`,
        `Ответ: **$${ans}$**.`,
      ],
      skillLabel: 'Частное меньше единицы',
    };
  }

  // pro: цена 1 пакета
  const kg = rng.pick([3, 4, 5, 6]);
  let price10 = rng.int(125, 455); // 12,5 .. 45,5
  while ((price10 * kg) % 10 === 0) price10++;
  const total10 = price10 * kg;
  const totalStr = fmtDec(total10 / 10);
  const ans = fmtDec(price10 / 10);

  return {
    signature: `q3-ddn-p-${total10}-${kg}`,
    kind: 'input',
    prompt: `За $${kg}$ одинаковых пакетов сока заплатили **$${totalStr}$** у.е. Сколько стоит **один** пакет?`,
    answer: ans,
    acceptedAnswers: decAccepted(price10 / 10),
    placeholder: 'Цена...',
    hint: `Раздели общую стоимость $${totalStr}$ на количество пакетов $${kg}$.`,
    steps: [`$${totalStr} : ${kg} = ${ans}$.`],
    skillLabel: 'Деление в задаче',
  };
}

/* ============================================================================
   38. Деление десятичных дробей
   ============================================================================ */
function genDecDivDec(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    const d10 = rng.int(2, 9); // 0,2 .. 0,9
    const q = rng.int(3, 18); // целый ответ
    const n10 = d10 * q;
    const nStr = fmtDec(n10 / 10);
    const dStr = fmtDec(d10 / 10);

    return {
      signature: `q3-ddd-b-${n10}-${d10}`,
      kind: 'input',
      prompt: `Раздели десятичные дроби (перенеси запятую вправо!): $$${nStr} : ${dStr}$$`,
      answer: String(q),
      placeholder: 'Ответ...',
      hint: `Перенеси запятую на $1$ знак вправо в обоих числах: получишь деление целых чисел $${n10} : ${d10}$.`,
      steps: [
        `Убираем запятую в делителе (сдвигаем на $1$ знак вправо): $${n10} : ${d10}$.`,
        `$${n10} : ${d10} = ${q}$.`,
      ],
      skillLabel: 'Перенос запятой при делении',
    };
  }

  if (diff === 'standard') {
    const d10 = rng.pick([2, 4, 5, 6, 8, 9]);
    const q10 = rng.int(12, 65);
    const n100 = d10 * q10;
    const nStr = fmtDec(n100 / 100);
    const dStr = fmtDec(d10 / 10);
    const shiftedDiv = fmtDec(n100 / 10);
    const ans = fmtDec(q10 / 10);

    return {
      signature: `q3-ddd-s-${n100}-${d10}`,
      kind: 'input',
      prompt: `Вычисли частное десятичных дробей: $$${nStr} : ${dStr}$$`,
      answer: ans,
      acceptedAnswers: decAccepted(q10 / 10),
      placeholder: 'Ответ...',
      hint: `Перенеси запятую вправо на $1$ знак: получится $${shiftedDiv} : ${d10}$.`,
      steps: [
        `Сдвигаем запятую на $1$ знак вправо: $${nStr} : ${dStr} = ${shiftedDiv} : ${d10}$.`,
        `Делим на натуральное число: $${shiftedDiv} : ${d10} = ${ans}$.`,
      ],
      skillLabel: 'Деление десятичных',
    };
  }

  // pro: уравнение a * x = b с десятичными
  const a100 = rng.pick([4, 5, 6, 8, 12, 15, 25]); // 0,04 .. 0,25
  const x10 = rng.int(12, 48); // 1,2 .. 4,8
  const b1000 = a100 * x10;
  const aStr = fmtDec(a100 / 100);
  const bStr = fmtDec(b1000 / 1000);
  const shiftedB = fmtDec(b1000 / 10);
  const ans = fmtDec(x10 / 10);

  return {
    signature: `q3-ddd-eq-${a100}-${x10}`,
    kind: 'input',
    prompt: `Реши уравнение: $$${aStr} \\cdot x = ${bStr}$$`,
    answer: ans,
    acceptedAnswers: decAccepted(x10 / 10),
    placeholder: 'x = ...',
    hint: `Найди $x = ${bStr} : ${aStr}$, сдвинув запятую вправо на $2$ знака.`,
    steps: [
      `$x = ${bStr} : ${aStr}$.`,
      `Сдвигаем запятую на $2$ знака вправо: $x = ${shiftedB} : ${a100} = ${ans}$.`,
    ],
    skillLabel: 'Уравнение с десятичными',
  };
}

/* ============================================================================
   39. Умножение на 10, 100, 1000 и 0,1, 0,01, 0,001
   ============================================================================ */
function genDecMulPow10(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    const a1000 = rng.int(123, 9876);
    const mult = rng.pick([10, 100, 1000]);
    const shift = mult === 10 ? 1 : mult === 100 ? 2 : 3;
    const aStr = fmtDec(a1000 / 1000);
    const ans = fmtDec((a1000 * mult) / 1000);

    return {
      signature: `q3-mp10-b-${a1000}-${mult}`,
      kind: 'input',
      prompt: `Умножь устно (сдвинь запятую вправо): $$${aStr} \\cdot ${mult}$$`,
      answer: ans,
      acceptedAnswers: decAccepted((a1000 * mult) / 1000),
      placeholder: 'Ответ...',
      hint: `При умножении на $${mult}$ перенеси запятую **вправо** на $${shift}$ ${shift === 1 ? 'знак' : 'знака'}.`,
      steps: [
        `У числа $${mult}$ ровно $${shift}$ ${shift === 1 ? 'ноль' : 'нуля'} → сдвигаем запятую вправо на $${shift}$.`,
        `$${aStr} \\cdot ${mult} = ${ans}$.`,
      ],
      skillLabel: 'Умножение на 10, 100, 1000',
    };
  }

  if (diff === 'standard') {
    const a10 = rng.int(12, 98) * 10 + rng.int(1, 9); // 12,1 .. 98,9
    const mult = rng.pick([0.1, 0.01]);
    const shift = mult === 0.1 ? 1 : 2;
    const multStr = mult === 0.1 ? '0,1' : '0,01';
    const aStr = fmtDec(a10 / 10);
    const val = (a10 * (mult === 0.1 ? 1 : 0.1)) / 100;
    const ans = fmtDec(val);

    return {
      signature: `q3-mp10-s-${a10}-${multStr}`,
      kind: 'input',
      prompt: `Вычисли устно: $$${aStr} \\cdot ${multStr}$$`,
      answer: ans,
      acceptedAnswers: decAccepted(val),
      placeholder: 'Ответ...',
      hint: `Умножение на $${multStr}$ уменьшает число — перенеси запятую **влево** на $${shift}$ ${shift === 1 ? 'знак' : 'знака'}!`,
      steps: [
        `Умножить на $${multStr}$ — это всё равно что разделить на $${mult === 0.1 ? 10 : 100}$.`,
        `Переносим запятую влево на $${shift}$ → **$${ans}$**.`,
      ],
      skillLabel: 'Умножение на 0,1 и 0,01',
    };
  }

  // pro: найти пропущенный множитель
  const a100 = rng.int(2, 8) * 100 + rng.int(1, 9) * 10 + rng.int(1, 9); // 2,11 .. 8,99
  const modes = [
    { label: '10', factor: 10 },
    { label: '100', factor: 100 },
    { label: '0,1', factor: 0.1 },
    { label: '0,01', factor: 0.01 },
  ];
  const chosen = rng.pick(modes);
  const aStr = fmtDec(a100 / 100);
  const resStr = fmtDec((a100 / 100) * chosen.factor);

  return {
    signature: `q3-mp10-p-${a100}-${chosen.label}`,
    kind: 'choice',
    prompt: `Какой множитель спрятан под звёздочкой $*$? $$${aStr} \\cdot * = ${resStr}$$`,
    options: modes.map((m) => m.label),
    answer: chosen.label,
    hint: 'Посмотри, в какую сторону и на сколько знаков переехала запятая!',
    steps: [
      `Сравниваем $${aStr}$ и $${resStr}$: число ${chosen.factor > 1 ? 'увеличилось' : 'уменьшилось'}.`,
      `Значит, умножили на **$${chosen.label}$**.`,
    ],
    skillLabel: 'Поиск множителя 10ⁿ',
  };
}

/* ============================================================================
   40. Деление на 10, 100, 1000 и 0,1, 0,01, 0,001
   ============================================================================ */
function genDecDivPow10(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    const a10 = rng.int(12, 98) * 10 + rng.int(1, 9); // 12,1 .. 98,9
    const div = rng.pick([10, 100]);
    const shift = div === 10 ? 1 : 2;
    const aStr = fmtDec(a10 / 10);
    const val = a10 / (10 * div);
    const ans = fmtDec(val);

    return {
      signature: `q3-dp10-b-${a10}-${div}`,
      kind: 'input',
      prompt: `Раздели устно (перенеси запятую влево): $$${aStr} : ${div}$$`,
      answer: ans,
      acceptedAnswers: decAccepted(val),
      placeholder: 'Ответ...',
      hint: `При делении на $${div}$ запятая переносится **влево** на $${shift}$ ${shift === 1 ? 'знак' : 'знака'}.`,
      steps: [
        `Делим на $${div}$ → сдвигаем запятую влево на $${shift}$.`,
        `$${aStr} : ${div} = ${ans}$.`,
      ],
      skillLabel: 'Деление на 10, 100',
    };
  }

  if (diff === 'standard') {
    const a100 = rng.int(1, 8) * 100 + rng.int(1, 9) * 10 + rng.int(1, 9); // 1,11 .. 8,99
    const divStr = rng.pick(['0,1', '0,01']);
    const mult = divStr === '0,1' ? 10 : 100;
    const shift = divStr === '0,1' ? 1 : 2;
    const aStr = fmtDec(a100 / 100);
    const val = (a100 * mult) / 100;
    const ans = fmtDec(val);

    return {
      signature: `q3-dp10-s-${a100}-${divStr}`,
      kind: 'input',
      prompt: `Раздели устно (осторожно — число станет БОЛЬШЕ!): $$${aStr} : ${divStr}$$`,
      answer: ans,
      acceptedAnswers: decAccepted(val),
      placeholder: 'Ответ...',
      hint: `Разделить на $${divStr}$ — то же самое, что умножить на $${mult}$ (запятая едет **вправо** на $${shift}$).`,
      steps: [
        `Заменяем деление на $${divStr}$ умножением на $${mult}$.`,
        `Переносим запятую вправо на $${shift}$ → **$${ans}$**.`,
      ],
      skillLabel: 'Деление на 0,1 и 0,01',
    };
  }

  // pro: найти пропущенный делитель
  const a100 = rng.int(1, 7) * 100 + rng.int(1, 9) * 10 + rng.int(1, 9);
  const modes = [
    { label: '10', factor: 0.1 },
    { label: '100', factor: 0.01 },
    { label: '0,1', factor: 10 },
    { label: '0,01', factor: 100 },
  ];
  const chosen = rng.pick(modes);
  const aStr = fmtDec(a100 / 100);
  const resStr = fmtDec((a100 / 100) * chosen.factor);

  return {
    signature: `q3-dp10-p-${a100}-${chosen.label}`,
    kind: 'choice',
    prompt: `На какое число разделили дробь? $$${aStr} : * = ${resStr}$$`,
    options: modes.map((m) => m.label),
    answer: chosen.label,
    hint: 'Если запятая поехала вправо (число выросло) — делили на $0,1$ или $0,01$. Если влево — делили на $10$ или $100$.',
    steps: [
      `Сравниваем $${aStr}$ и $${resStr}$: число ${chosen.factor > 1 ? 'выросло' : 'уменьшилось'}.`,
      `Значит, делитель равен **$${chosen.label}$**.`,
    ],
    skillLabel: 'Поиск делителя 10ⁿ',
  };
}

/* ============================================================================
   41. Округление десятичных дробей
   ============================================================================ */
function genDecRound(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    const w = rng.int(2, 24);
    const d1 = rng.int(1, 9);
    const d2 = rng.int(1, 9);
    const str = `${w},${d1}${d2}`;
    const up = d1 >= 5;
    const ans = up ? w + 1 : w;

    return {
      signature: `q3-drnd-w-${w}-${d1}${d2}`,
      kind: 'input',
      prompt: `Округли число **$${str}$** до **целых** (единиц):`,
      answer: String(ans),
      placeholder: 'Целое число...',
      hint: `Посмотри на первую цифру после запятой ($${d1}$): если она $5, 6, 7, 8$ или $9$, увеличь целую часть на $1$.`,
      steps: [
        `Следующая после единиц цифра — **$${d1}$**.`,
        up
          ? `$${d1} \\ge 5$, поэтому прибавляем $1$ к целой части: $${w} + 1 = ${ans}$.`
          : `$${d1} < 5$, поэтому целая часть не меняется: **$${ans}$**.`,
      ],
      skillLabel: 'Округление до целых',
    };
  }

  if (diff === 'standard') {
    const w = rng.int(1, 15);
    const d1 = rng.int(1, 8);
    const d2 = rng.int(1, 9);
    const d3 = rng.int(1, 9);
    const str = `${w},${d1}${d2}${d3}`;
    const up = d2 >= 5;
    const newD1 = up ? d1 + 1 : d1;
    const val = w + newD1 / 10;
    const ans = fmtDec(val);

    return {
      signature: `q3-drnd-t-${str}`,
      kind: 'input',
      prompt: `Округли десятичную дробь **$${str}$** до **десятых**:`,
      answer: ans,
      acceptedAnswers: decAccepted(val),
      placeholder: `Например: ${w},${newD1}`,
      hint: `Подчеркни разряд десятых ($${d1}$) и посмотри на цифру справа от него ($${d2}$).`,
      steps: [
        `В разряде десятых стоит $${d1}$, а справа от неё — цифра **$${d2}$**.`,
        up
          ? `$${d2} \\ge 5$ → увеличиваем $${d1}$ на $1$, остальные цифры отбрасываем → **$${ans}$**.`
          : `$${d2} < 5$ → цифру $${d1}$ оставляем, хвост отбрасываем → **$${ans}$**.`,
      ],
      skillLabel: 'Округление до десятых',
    };
  }

  // pro: округление до сотых
  const w = rng.int(1, 12);
  const d1 = rng.int(0, 8);
  const d2 = rng.int(1, 8);
  const d3 = rng.int(1, 9);
  const str = `${w},${d1}${d2}${d3}`;
  const up = d3 >= 5;
  const newHund = d1 * 10 + d2 + (up ? 1 : 0);
  const val = w + newHund / 100;
  const ans = fmtDec(val);
  const fixed2 = val.toFixed(2).replace('.', ',');

  return {
    signature: `q3-drnd-h-${str}`,
    kind: 'input',
    prompt: `Округли число **$${str}$** до **сотых**:`,
    answer: fixed2,
    acceptedAnswers: Array.from(new Set([...decAccepted(val), fixed2, fixed2.replace(',', '.')])),
    placeholder: 'Например: 3,48',
    hint: `Смотри на 3-ю цифру после запятой (тысячные — $${d3}$).`,
    steps: [
      `В разряде сотых стоит $${d2}$, следующая цифра (тысячные) — **$${d3}$**.`,
      up
        ? `$${d3} \\ge 5$ → увеличиваем сотые на $1$ → **$${fixed2}$**${ans !== fixed2 ? ` (или $${ans}$)` : ''}.`
        : `$${d3} < 5$ → сотые не меняем → **$${fixed2}$**.`,
    ],
    skillLabel: 'Округление до сотых',
  };
}

/* ============================================================================
   42. Текстовые задачи и последовательности из дробей
   ============================================================================ */
function genDecWordSeq(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    const start10 = rng.int(5, 25); // 0,5 .. 2,5
    const step10 = rng.pick([3, 4, 5, 6, 7, 8, 12]);
    const seq = [0, 1, 2, 3].map((i) => fmtDec((start10 + i * step10) / 10));
    const nextVal = (start10 + 4 * step10) / 10;
    const ans = fmtDec(nextVal);
    const stepStr = fmtDec(step10 / 10);

    return {
      signature: `q3-dseq-${start10}-${step10}`,
      kind: 'input',
      prompt: `Найди закономерность и запиши следующее число последовательности: $$${seq.join(';\\; ')};\\; \\dots$$`,
      answer: ans,
      acceptedAnswers: decAccepted(nextVal),
      placeholder: 'Следующее число...',
      hint: `Вычти из второго числа первое: $${seq[1]} - ${seq[0]} = ${stepStr}$.`,
      steps: [
        `Каждый следующий член на $${stepStr}$ больше предыдущего.`,
        `$${seq[3]} + ${stepStr} = ${ans}$.`,
      ],
      skillLabel: 'Последовательности из дробей',
    };
  }

  if (diff === 'standard') {
    const weight10 = rng.pick([15, 25, 35, 12, 18, 24]); // 1,5 .. 3,5 кг
    const price = rng.pick([400, 500, 600, 800]);
    const paid = 5000;
    const cost = (weight10 * price) / 10;
    const change = paid - cost;
    const wStr = fmtDec(weight10 / 10);

    return {
      signature: `q3-dword-shop-${weight10}-${price}`,
      kind: 'input',
      prompt: `Купили **$${wStr}$ кг** яблок по цене **$${price}$ тенге** за килограмм и дали кассиру купюру **$${paid}$ тенге**. Сколько тенге сдачи вернёт кассир?`,
      answer: String(change),
      placeholder: 'тенге...',
      hint: `Сначала найди стоимость покупки ($${wStr} \\cdot ${price}$), затем вычти её из $${paid}$.`,
      steps: [
        `Стоимость яблок: $${wStr} \\cdot ${price} = ${cost}$ тг.`,
        `Сдача: $${paid} - ${cost} = ${change}$ тг.`,
      ],
      skillLabel: 'Задача с покупками (тг)',
    };
  }

  // pro: скорость лодки по течению и расстояние
  const vBoat10 = rng.int(12, 22) * 10 + rng.int(1, 9); // 12,1 .. 22,9
  const vRiver10 = rng.pick([15, 25, 35]); // 1,5 .. 3,5
  const t = rng.int(2, 4);
  const vTotal10 = vBoat10 + vRiver10;
  const dist10 = vTotal10 * t;
  const vBoatStr = fmtDec(vBoat10 / 10);
  const vRivStr = fmtDec(vRiver10 / 10);
  const vTotStr = fmtDec(vTotal10 / 10);
  const ans = fmtDec(dist10 / 10);

  return {
    signature: `q3-dword-boat-${vBoat10}-${vRiver10}-${t}`,
    kind: 'input',
    prompt: `Собственная скорость катера **$${vBoatStr}$ км/ч**, а скорость течения реки — **$${vRivStr}$ км/ч**. Какое расстояние (в км) пройдёт катер **по течению** за **$${t}$ ч**?`,
    answer: ans,
    acceptedAnswers: decAccepted(dist10 / 10),
    placeholder: 'км...',
    hint: `Сначала найди скорость по течению ($v_{\\text{соб}} + v_{\\text{теч}}$), а затем умножь на время $${t}$ ч.`,
    steps: [
      `Скорость по течению: $${vBoatStr} + ${vRivStr} = ${vTotStr}$ км/ч.`,
      `Путь: $${vTotStr} \\cdot ${t} = ${ans}$ км.`,
    ],
    skillLabel: 'Движение по течению',
  };
}

/* ============================================================================
   43. Множество. Элементы множества. Изображение множеств
   ============================================================================ */
function genSetsIntro(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    const elems = rng.shuffle([2, 3, 5, 7, 8, 10, 12, 14, 15]).slice(0, 5).sort((a, b) => a - b);
    const inSet = rng.int(0, 1) === 0;
    const x = inSet
      ? rng.pick(elems)
      : rng.pick([1, 4, 6, 9, 11, 13, 16].filter((v) => !elems.includes(v)));

    return {
      signature: `q3-set-in-${x}-${elems.join('_')}`,
      kind: 'choice',
      prompt: `Дано множество $A = \\{${elems.join(';\\; ')}\\}$. Какой знак нужно поставить между $${x}$ и $A$?`,
      options: [`${x} ∈ A (принадлежит)`, `${x} ∉ A (не принадлежит)`],
      answer: inSet ? `${x} ∈ A (принадлежит)` : `${x} ∉ A (не принадлежит)`,
      hint: 'Знак $\\in$ означает «входит в множество», а $\\notin$ — «не входит».',
      steps: [
        inSet
          ? `Число $${x}$ есть в списке элементов множества $A$, значит $${x} \\in A$.`
          : `Числа $${x}$ нет среди элементов множества $A$, значит $${x} \\notin A$.`,
      ],
      skillLabel: 'Принадлежность множеству',
    };
  }

  if (diff === 'standard') {
    const start = rng.int(11, 20);
    const end = start + rng.int(7, 13);
    const evens: number[] = [];
    for (let i = start; i <= end; i++) {
      if (i % 2 === 0) evens.push(i);
    }

    return {
      signature: `q3-set-count-${start}-${end}`,
      kind: 'input',
      prompt: `Сколько **элементов** содержит множество $B$ всех **чётных** натуральных чисел от $${start}$ до $${end}$ включительно?`,
      answer: String(evens.length),
      placeholder: 'Количество...',
      hint: `Выпиши все чётные числа от $${start}$ до $${end}$ и пересчитай их.`,
      steps: [
        `$B = \\{${evens.join(';\\; ')}\\}$.`,
        `В множестве ровно **$${evens.length}$** элементов.`,
      ],
      skillLabel: 'Мощность множества',
    };
  }

  // pro: подмножество
  const baseSet = [2, 4, 6, 8, 10, 12];
  const goodSub = rng.shuffle(baseSet).slice(0, 3).sort((a, b) => a - b);
  const bad1 = [2, 5, 8];
  const bad2 = [4, 6, 9];
  const bad3 = [1, 2, 4];
  const toStr = (arr: number[]) => `{${arr.join('; ')}}`;
  const ans = toStr(goodSub);

  return {
    signature: `q3-set-sub-${goodSub.join('_')}`,
    kind: 'choice',
    prompt: `Дано множество $A = \\{2;\\; 4;\\; 6;\\; 8;\\; 10;\\; 12\\}$. Какое из множеств является **подмножеством** $A$ ($B \\subset A$)?`,
    options: rng.shuffle([ans, toStr(bad1), toStr(bad2), toStr(bad3)]),
    answer: ans,
    hint: 'Все элементы подмножества без исключения должны содержаться в множестве $A$.',
    steps: [
      `В множестве **$${ans}$** каждый элемент является чётным числом из $A$.`,
      'В остальных вариантах есть лишний нечётный элемент, которого нет в $A$.',
    ],
    skillLabel: 'Подмножество',
  };
}

/* ============================================================================
   44. Объединение и пересечение множеств
   ============================================================================ */
function genSetsOps(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  const pool = rng.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 15]);
  const onlyA = pool.slice(0, 3).sort((a, b) => a - b);
  const both = pool.slice(3, 5).sort((a, b) => a - b);
  const onlyB = pool.slice(5, 8).sort((a, b) => a - b);
  const setA = [...onlyA, ...both].sort((a, b) => a - b);
  const setB = [...both, ...onlyB].sort((a, b) => a - b);

  if (diff === 'base') {
    const sumBoth = both[0] + both[1];
    return {
      signature: `q3-sops-inter-${both.join('_')}`,
      kind: 'input',
      prompt: `Даны множества $A = \\{${setA.join('; ')}\\}$ и $B = \\{${setB.join('; ')}\\}$. Найди **сумму** всех элементов их **пересечения** $A \\cap B$:`,
      answer: String(sumBoth),
      placeholder: 'Сумма...',
      hint: 'Пересечение $A \\cap B$ — это только те числа, которые встречаются сразу в ОБОИХ множествах.',
      steps: [
        `Общие элементы: $A \\cap B = \\{${both.join('; ')}\\}$.`,
        `Их сумма: $${both[0]} + ${both[1]} = ${sumBoth}$.`,
      ],
      visual: {
        kind: 'venn',
        leftLabel: 'A',
        rightLabel: 'B',
        leftItems: onlyA.map(String),
        bothItems: both.map(String),
        rightItems: onlyB.map(String),
      },
      skillLabel: 'Пересечение A ∩ B',
    };
  }

  if (diff === 'standard') {
    const unionCount = onlyA.length + both.length + onlyB.length;
    return {
      signature: `q3-sops-union-${setA.join('_')}-${setB.join('_')}`,
      kind: 'input',
      prompt: `Сколько **различных элементов** будет в **объединении** $A \\cup B$, если $A = \\{${setA.join('; ')}\\}$ и $B = \\{${setB.join('; ')}\\}$?`,
      answer: String(unionCount),
      placeholder: 'Количество...',
      hint: 'При объединении все элементы записывают вместе, но повторяющиеся (общие) считают только **один раз**!',
      steps: [
        `В $A$ — $${setA.length}$ эл., в $B$ — $${setB.length}$ эл., общих — $${both.length}$ ($${both.join(', ')}$).`,
        `Всего без повторов: $${setA.length} + ${setB.length} - ${both.length} = ${unionCount}$.`,
      ],
      skillLabel: 'Объединение A ∪ B',
    };
  }

  // pro: формула включений-исключений
  const nA = rng.int(12, 22);
  const nB = rng.int(10, 20);
  const nBoth = rng.int(3, Math.min(nA, nB) - 3);
  const nUnion = nA + nB - nBoth;

  return {
    signature: `q3-sops-ie-${nA}-${nB}-${nBoth}`,
    kind: 'input',
    prompt: `В множестве $A$ ровно $${nA}$ элементов, в множестве $B$ — $${nB}$ элементов, а в их пересечении $A \\cap B$ — $${nBoth}$ элементов. Сколько элементов в объединении $A \\cup B$?`,
    answer: String(nUnion),
    placeholder: 'Количество...',
    hint: 'Используй правило: $|A \\cup B| = |A| + |B| - |A \\cap B|$ (вычитаем общие, чтобы не посчитать их дважды).',
    steps: [
      `Складываем оба множества и вычитаем пересечение: $${nA} + ${nB} - ${nBoth}$.`,
      `Итого: **$${nUnion}$** элементов.`,
    ],
    skillLabel: 'Формула объединения',
  };
}

/* ============================================================================
   45. Решение текстовых задач (диаграмма Эйлера–Венна)
   ============================================================================ */
function genSetsVennWord(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    const onlyF = rng.int(7, 14);
    const both = rng.int(3, 8);
    const onlyS = rng.int(5, 12);
    const totalF = onlyF + both;
    const totalS = onlyS + both;
    const totalAll = onlyF + both + onlyS;

    return {
      signature: `q3-vw-total-${onlyF}-${both}-${onlyS}`,
      kind: 'input',
      prompt: `В классе **$${totalF}$** учеников играют в футбол, **$${totalS}$** — в шахматы, причём **$${both}$** ребят занимаются обоими видами спорта. Сколько всего учеников ходят хотя бы на один из этих кружков?`,
      answer: String(totalAll),
      placeholder: 'Учеников...',
      hint: `Сложи $${totalF} + ${totalS}$ и вычти тех $${both}$ ребят, которых посчитали дважды!`,
      steps: [
        `Только футбол: $${totalF} - ${both} = ${onlyF}$ уч., только шахматы: $${totalS} - ${both} = ${onlyS}$ уч.`,
        `Всего: $${onlyF} + ${both} + ${onlyS} = ${totalAll}$ уч. (или $${totalF} + ${totalS} - ${both} = ${totalAll}$).`,
      ],
      visual: {
        kind: 'venn',
        leftLabel: `Футбол (${totalF})`,
        rightLabel: `Шахматы (${totalS})`,
        leftItems: [`только: ${onlyF}`],
        bothItems: [`оба: ${both}`],
        rightItems: [`только: ${onlyS}`],
      },
      skillLabel: 'Задача по диаграмме Венна',
    };
  }

  if (diff === 'standard') {
    const onlyA = rng.int(6, 13);
    const both = rng.int(4, 9);
    const onlyB = rng.int(6, 12);
    const total = onlyA + both + onlyB;
    const countA = onlyA + both;
    const countB = onlyB + both;

    return {
      signature: `q3-vw-both-${total}-${countA}-${countB}`,
      kind: 'input',
      prompt: `В группе из **$${total}$** пятиклассников каждый изучает английский или немецкий язык. Английский учат **$${countA}$** ребят, немецкий — **$${countB}$**. Сколько учеников учат **оба** языка?`,
      answer: String(both),
      placeholder: 'Учеников...',
      hint: `Сложи $${countA} + ${countB}$ — «лишние» ученики сверх $${total}$ и есть те, кто попал в оба круга!`,
      steps: [
        `Сумма по обоим кругам: $${countA} + ${countB} = ${countA + countB}$.`,
        `Пересечение (учат оба языка): $${countA + countB} - ${total} = ${both}$ уч.`,
      ],
      skillLabel: 'Поиск пересечения в задаче',
    };
  }

  // pro: часть учеников не ходит никуда
  const onlyA = rng.int(6, 12);
  const both = rng.int(3, 8);
  const onlyB = rng.int(5, 11);
  const none = rng.int(2, 5);
  const total = onlyA + both + onlyB + none;
  const countA = onlyA + both;
  const countB = onlyB + both;
  const active = total - none;

  return {
    signature: `q3-vw-none-${total}-${none}-${countA}-${countB}`,
    kind: 'input',
    prompt: `В классе **$${total}$** учеников. **$${none}$** ребят не ходят на кружки. Из остальных **$${countA}$** посещают робототехнику, а **$${countB}$** — плавание. Сколько ребят успевают ходить на **оба** кружка?`,
    answer: String(both),
    placeholder: 'Учеников...',
    hint: `Сначала вычти из $${total}$ тех $${none}$ ребят, кто никуда не ходит, а затем найди пересечение кругов.`,
    steps: [
      `Ходят хотя бы на один кружок: $${total} - ${none} = ${active}$ уч.`,
      `Ходят на оба кружка: $${countA} + ${countB} - ${active} = ${both}$ уч.`,
    ],
    skillLabel: 'Сложная задача Эйлера–Венна',
  };
}

/* ============================================================================
   46. СОЧ за 3 четверть (микс тем 29–45)
   ============================================================================ */
function genQ3Soch(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  const pool = [
    genFracParts,
    genJointWork,
    genDecToFrac,
    genDecRayCmp,
    genDecAddSub,
    genDecMulDec,
    genDecDivDec,
    genDecMulPow10,
    genDecDivPow10,
    genDecRound,
    genSetsVennWord,
  ];
  return rng.pick(pool)(diff, rng);
}

export const QUARTER3_GENERATORS: Record<string, GeneratorEntry> = {
  q3_frac_parts: {
    id: 'q3_frac_parts',
    title: '29. Дробь от числа и число по дроби',
    quarter: 3,
    generate: genFracParts,
  },
  q3_joint_work: {
    id: 'q3_joint_work',
    title: '30. Задачи на совместную работу',
    quarter: 3,
    generate: genJointWork,
  },
  q3_dec_intro: {
    id: 'q3_dec_intro',
    title: '31. Десятичные дроби: чтение и запись',
    quarter: 3,
    generate: genDecIntro,
  },
  q3_dec_to_frac: {
    id: 'q3_dec_to_frac',
    title: '32. Перевод десятичной ↔ обыкновенной',
    quarter: 3,
    generate: genDecToFrac,
  },
  q3_dec_ray_cmp: {
    id: 'q3_dec_ray_cmp',
    title: '33. Десятичные на луче и сравнение',
    quarter: 3,
    generate: genDecRayCmp,
  },
  q3_dec_add_sub: {
    id: 'q3_dec_add_sub',
    title: '34. Сложение и вычитание десятичных',
    quarter: 3,
    generate: genDecAddSub,
  },
  q3_dec_mul_nat: {
    id: 'q3_dec_mul_nat',
    title: '35. Умножение десятичной на натуральное',
    quarter: 3,
    generate: genDecMulNat,
  },
  q3_dec_mul_dec: {
    id: 'q3_dec_mul_dec',
    title: '36. Умножение десятичных дробей',
    quarter: 3,
    generate: genDecMulDec,
  },
  q3_dec_div_nat: {
    id: 'q3_dec_div_nat',
    title: '37. Деление десятичной на натуральное',
    quarter: 3,
    generate: genDecDivNat,
  },
  q3_dec_div_dec: {
    id: 'q3_dec_div_dec',
    title: '38. Деление десятичных дробей',
    quarter: 3,
    generate: genDecDivDec,
  },
  q3_dec_mul_pow10: {
    id: 'q3_dec_mul_pow10',
    title: '39. Умножение на 10, 100 и 0,1, 0,01',
    quarter: 3,
    generate: genDecMulPow10,
  },
  q3_dec_div_pow10: {
    id: 'q3_dec_div_pow10',
    title: '40. Деление на 10, 100 и 0,1, 0,01',
    quarter: 3,
    generate: genDecDivPow10,
  },
  q3_dec_round: {
    id: 'q3_dec_round',
    title: '41. Округление десятичных дробей',
    quarter: 3,
    generate: genDecRound,
  },
  q3_dec_word_seq: {
    id: 'q3_dec_word_seq',
    title: '42. Текстовые задачи и последовательности',
    quarter: 3,
    generate: genDecWordSeq,
  },
  q3_sets_intro: {
    id: 'q3_sets_intro',
    title: '43. Множество и его элементы',
    quarter: 3,
    generate: genSetsIntro,
  },
  q3_sets_ops: {
    id: 'q3_sets_ops',
    title: '44. Объединение и пересечение множеств',
    quarter: 3,
    generate: genSetsOps,
  },
  q3_sets_venn_word: {
    id: 'q3_sets_venn_word',
    title: '45. Задачи (диаграмма Эйлера–Венна)',
    quarter: 3,
    generate: genSetsVennWord,
  },
  q3_soch: {
    id: 'q3_soch',
    title: '46. Микс 3-й четверти (СОЧ)',
    quarter: 3,
    generate: genQ3Soch,
  },
};
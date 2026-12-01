import { gcd, lcm } from '@/lib/math/utils';
import { pickPackItem, pickPerson, pluralRu } from './contexts';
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

function sumDigits(n: number): number {
  return String(Math.abs(n))
    .split('')
    .reduce((s, ch) => s + Number(ch), 0);
}

function formatPowFactor(base: number, exp: number): string | null {
  if (exp <= 0) return null;
  return exp === 1 ? String(base) : `${base}^{${exp}}`;
}

function formatPrimePowers(e2: number, e3: number, e5: number, e7 = 0): string {
  const parts = [
    formatPowFactor(2, e2),
    formatPowFactor(3, e3),
    formatPowFactor(5, e5),
    formatPowFactor(7, e7),
  ].filter((x): x is string => x !== null);
  return parts.join(' \\cdot ') || '1';
}

/* ============================================================================
   8. Делители и кратные натуральных чисел
   ============================================================================ */
function genDivisors(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    const mode = rng.int(0, 3);

    if (mode === 0) {
      const n = rng.pick([18, 24, 28, 30, 32, 36, 40, 42, 48]);
      const divs = getDivisors(n).filter((d) => d > 1 && d < n);
      const correct = rng.pick(divs);
      const wrongPool: number[] = [];
      for (let x = 2; x < n; x++) {
        if (n % x !== 0) wrongPool.push(x);
      }
      const distractors = rng.shuffle(wrongPool).slice(0, 3);
      return {
        signature: `q1_div::pick_div::${n}-${correct}`,
        kind: 'choice',
        prompt: `Какое из этих чисел является **делителем** числа **$${n}$**?`,
        options: rng.shuffle([correct, ...distractors]).map(String),
        answer: String(correct),
        hint: `Делитель делит число $${n}$ нацело (без остатка).`,
        steps: [
          `Проверяем деление: $${n} : ${correct} = ${n / correct}$ (остаток $0$).`,
          `Значит, верный делитель — **$${correct}$**.`,
        ],
        skillLabel: 'Делители числа',
      };
    }

    if (mode === 1) {
      const d = rng.pick([4, 6, 7, 8, 9, 11, 12]);
      const correct = d * rng.int(3, 9);
      const wrong = new Set<number>();
      while (wrong.size < 3) {
        const cand = d * rng.int(2, 9) + rng.int(1, d - 1);
        if (cand !== correct && cand % d !== 0) wrong.add(cand);
      }
      return {
        signature: `q1_div::pick_mult::${d}-${correct}`,
        kind: 'choice',
        prompt: `Какое из чисел **кратно** числу **$${d}$**?`,
        options: rng.shuffle([correct, ...Array.from(wrong)]).map(String),
        answer: String(correct),
        hint: `Кратное делится на $${d}$ без остатка ($${d} \\cdot k$).`,
        steps: [
          `Проверяем: $${correct} : ${d} = ${correct / d}$ (нацело).`,
          `Ответ: **$${correct}$**.`,
        ],
        skillLabel: 'Кратные числа',
      };
    }

    if (mode === 2) {
      const item = pickPackItem(rng);
      const k = rng.pick([4, 5, 6, 7, 8, 9]);
      const exact = rng.int(0, 1) === 0;
      const total = exact
        ? k * rng.int(4, 11)
        : k * rng.int(4, 10) + rng.int(1, k - 1);
      return {
        signature: `q1_div::word_pack::${total}-${k}`,
        kind: 'choice',
        prompt: `Привезли **$${total}$ ${item.genPl}**. Можно ли разложить их ${item.containerPrep} по **$${k}$ шт.** так, чтобы не осталось лишних?`,
        options: ['Да, разложатся ровно', 'Нет, будет остаток'],
        answer: exact ? 'Да, разложатся ровно' : 'Нет, будет остаток',
        hint: `Проверь, является ли $${k}$ делителем числа $${total}$.`,
        steps: exact
          ? [`$${total} : ${k} = ${total / k}$ без остатка → **да**, разложатся ровно.`]
          : [
              `$${total} = ${k} \\cdot ${Math.floor(total / k)} + ${total % k}$ (остаток $${total % k}$).`,
              'Нацело не делится → **нет**.',
            ],
        skillLabel: 'Делимость в задаче',
      };
    }

    const d = rng.pick([4, 5, 6, 7, 8, 9]);
    const m = d * rng.int(3, 8) + rng.int(0, d - 1);
    const ans = (Math.floor(m / d) + 1) * d;
    return {
      signature: `q1_div::next_mult::${d}-${m}`,
      kind: 'input',
      prompt: `Запиши наименьшее число, **кратное $${d}$**, которое строго больше числа **$${m}$**:`,
      answer: String(ans),
      placeholder: 'Число...',
      hint: `Подбери следующее произведение из таблицы умножения на $${d}$ сразу после $${m}$.`,
      steps: [
        `Ближайшее кратное $${d}$ не больше $${m}$: $${Math.floor(m / d) * d}$.`,
        `Прибавляем $${d}$: $${Math.floor(m / d) * d} + ${d} = ${ans}$.`,
      ],
      skillLabel: 'Следующее кратное',
    };
  }

  if (diff === 'standard') {
    const mode = rng.int(0, 3);

    if (mode === 0) {
      const n = rng.pick([12, 16, 18, 20, 24, 25, 28, 30, 32, 36]);
      const divs = getDivisors(n);
      return {
        signature: `q1_div::div_count::${n}`,
        kind: 'input',
        prompt: `Сколько **всего** натуральных делителей имеет число **$${n}$** (включая $1$ и само число)?`,
        answer: String(divs.length),
        placeholder: 'Количество...',
        hint: `Выпиши делители парами, начиная с $1 \\cdot ${n}$.`,
        steps: [
          `Все делители числа $${n}$: $${divs.join(', ')}$.`,
          `Итого ровно **$${divs.length}$** ${pluralRu(divs.length, 'делитель', 'делителя', 'делителей')}.`,
        ],
        skillLabel: 'Количество делителей',
      };
    }

    if (mode === 1) {
      const n = rng.pick([24, 30, 36, 42, 48, 54, 56, 60, 72]);
      const divs = getDivisors(n).filter((d) => d > 1 && d < n);
      const d1 = rng.pick(divs);
      const d2 = n / d1;
      return {
        signature: `q1_div::pair_div::${n}-${d1}`,
        kind: 'input',
        prompt: `Число **$${d1}$** — один из парных делителей числа **$${n}$**. Найди его пару ($${d1} \\cdot * = ${n}$):`,
        answer: String(d2),
        placeholder: '* = ...',
        hint: `Раздели $${n}$ на известный делитель $${d1}$.`,
        steps: [`$${n} : ${d1} = ${d2}$. Пара делителей: $${d1}$ и $${d2}$.`],
        skillLabel: 'Парные делители',
      };
    }

    if (mode === 2) {
      const pairs: [number, number][] = [
        [18, 24],
        [20, 30],
        [24, 36],
        [16, 24],
        [21, 35],
        [28, 42],
      ];
      const [a, b] = rng.pick(pairs);
      const common = getDivisors(gcd(a, b)).filter((d) => d > 1);
      const correct = rng.pick(common);
      const wrongPool: number[] = [];
      for (let x = 2; x <= Math.min(a, b); x++) {
        if (a % x !== 0 || b % x !== 0) wrongPool.push(x);
      }
      const distractors = rng.shuffle(wrongPool).slice(0, 3);
      return {
        signature: `q1_div::common_div::${a}-${b}-${correct}`,
        kind: 'choice',
        prompt: `Какое из чисел является **общим делителем** сразу для **$${a}$** и **$${b}$**?`,
        options: rng.shuffle([correct, ...distractors]).map(String),
        answer: String(correct),
        hint: `Число должно делить нацело и $${a}$, и $${b}$ одновременно.`,
        steps: [
          `Проверяем: $${a} : ${correct} = ${a / correct}$ и $${b} : ${correct} = ${b / correct}$.`,
          `Значит, **$${correct}$** — общий делитель.`,
        ],
        skillLabel: 'Общий делитель',
      };
    }

    const d = rng.pick([4, 6, 7, 8, 9]);
    const mults = rng.shuffle([2, 3, 4, 5, 6, 7, 8]).slice(0, 3).map((k) => k * d);
    const intruder = d * rng.int(2, 7) + rng.int(1, d - 1);
    return {
      signature: `q1_div::odd_out_mult::${d}-${intruder}`,
      kind: 'choice',
      prompt: `Три из этих чисел кратны **$${d}$**, а одно — **лишнее**. Найди лишнее число:`,
      options: rng.shuffle([intruder, ...mults]).map(String),
      answer: String(intruder),
      hint: `Раздели каждый вариант на $${d}$ — одно число даст остаток.`,
      steps: [
        `Числа $${mults.join(', ')}$ делятся на $${d}$ нацело.`,
        `Число **$${intruder}$** на $${d}$ не делится (остаток $${intruder % d}$).`,
      ],
      skillLabel: 'Поиск лишнего числа',
    };
  }

  // pro (4 механики)
  const mode = rng.int(0, 3);

  if (mode === 0) {
    const n = rng.pick([10, 12, 14, 15, 16, 18, 20, 24]);
    const divs = getDivisors(n);
    const sum = divs.reduce((acc, v) => acc + v, 0);
    return {
      signature: `q1_div::div_sum::${n}`,
      kind: 'input',
      prompt: `Найди **сумму всех делителей** числа **$${n}$** (не забудь $1$ и $${n}$):`,
      answer: String(sum),
      placeholder: 'Сумма...',
      hint: `Выпиши все делители числа $${n}$ парами и сложи их.`,
      steps: [
        `Делители числа $${n}$: $${divs.join(', ')}$.`,
        `Сумма: $${divs.join(' + ')} = ${sum}$.`,
      ],
      skillLabel: 'Сумма делителей',
    };
  }

  if (mode === 1) {
    const d = rng.pick([4, 5, 6, 7, 8]);
    const kStart = rng.int(2, 4);
    const count = rng.int(4, 7);
    const a = d * kStart - rng.int(1, d - 1);
    const b = d * (kStart + count - 1) + rng.int(0, d - 1);
    const list = Array.from({ length: count }, (_, i) => (kStart + i) * d);
    return {
      signature: `q1_div::mult_range::${d}-${a}-${b}`,
      kind: 'input',
      prompt: `Сколько существует натуральных чисел, **кратных $${d}$**, на отрезке от **$${a}$** до **$${b}$** включительно?`,
      answer: String(count),
      placeholder: 'Количество...',
      hint: `Найди первое кратное $${d}$ большее $${a}$ (это $${list[0]}$) и выпиши их до $${b}$.`,
      steps: [
        `Подходящие кратные $${d}$: $${list.join(', ')}$.`,
        `Итого ровно **$${count}$** ${pluralRu(count, 'число', 'числа', 'чисел')}.`,
      ],
      skillLabel: 'Кратные в промежутке',
    };
  }

  if (mode === 2) {
    const p = pickPerson(rng);
    const n = rng.pick([18, 20, 24, 28, 30, 36]);
    const divs = getDivisors(n);
    const inner = divs.filter((d) => d > 1 && d < n);
    const missed = rng.pick(inner);
    const shown = divs.filter((d) => d !== missed);
    return {
      signature: `q1_div::missed_div::${n}-${missed}`,
      kind: 'input',
      prompt: `${p.nom} ${p.v('выписал', 'выписала')} почти все делители числа **$${n}$**: $$${shown.join(',\\; ')}$$ Какой **один делитель** ${p.v('забыл', 'забыла')} ${p.nom}?`,
      answer: String(missed),
      placeholder: 'Забытый делитель...',
      hint: `Проверяй делители парами с краёв: у числа $${n / missed}$ не хватает пары!`,
      steps: [
        `Все делители числа $${n}$ образуют пары с произведением $${n}$.`,
        `У делителя $${n / missed}$ нет пары: $${n} : ${n / missed} = ${missed}$.`,
      ],
      skillLabel: 'Поймай пропуск делителя',
    };
  }

  // Однозначное число: кратно a, делит a * p^2, строго между ними
  const a = rng.pick([2, 3, 4, 5, 6]);
  const p = rng.pick([2, 3, 5]);
  const n = a * p * p;
  const ans = a * p;
  return {
    signature: `q1_div::between_div_mult::${a}-${p}`,
    kind: 'input',
    prompt: `Найди число $x$, которое одновременно **кратно $${a}$** и является **делителем числа $${n}$**, если известно, что $${a} < x < ${n}$:`,
    answer: String(ans),
    placeholder: 'x = ...',
    hint: `Выпиши кратные числа $${a}$ ($${a * 2}, ${a * 3}\\dots$) и проверь, какое из них делит $${n}$ нацело.`,
    steps: [
      `Делители числа $${n}$, которые кратны $${a}$: это $${a}, ${ans}, ${n}$.`,
      `Строго между $${a}$ и $${n}$ лежит единственное число — **$${ans}$**.`,
    ],
    skillLabel: 'Делитель и кратное вместе',
  };
}

/* ============================================================================
   9. Простые и составные числа
   ============================================================================ */
function genPrimes(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    const mode = rng.int(0, 3);

    if (mode === 0) {
      const pool = [7, 11, 13, 17, 19, 23, 29, 31, 9, 15, 21, 25, 27, 33, 35, 39];
      const n = rng.pick(pool);
      const prime = isPrime(n);
      const divs = getDivisors(n);
      return {
        signature: `q1_prime::is_prime::${n}`,
        kind: 'choice',
        prompt: `Каким является число **$${n}$**?`,
        options: ['Простое', 'Составное'],
        answer: prime ? 'Простое' : 'Составное',
        hint: 'У простого числа ровно 2 делителя ($1$ и само число), у составного — больше двух.',
        steps: [
          `Делители числа $${n}$: $${divs.join(', ')}$.`,
          prime
            ? 'Делителей ровно $2$ — число **простое**.'
            : 'Делителей больше $2$ — число **составное**.',
        ],
        skillLabel: 'Простые и составные',
      };
    }

    if (mode === 1) {
      const facts = [
        {
          id: 'one',
          prompt: 'К какой группе относится число **$1$**?',
          options: [
            'Ни простое, ни составное',
            'Самое маленькое простое',
            'Составное число',
            'Не натуральное число',
          ],
          answer: 'Ни простое, ни составное',
          hint: 'Посчитай, сколько делителей у числа $1$: один, два или больше?',
          step: 'У числа $1$ всего один делитель (само себя), поэтому оно **ни простое, ни составное**.',
        },
        {
          id: 'two',
          prompt: 'Какое **единственное чётное** число является простым?',
          options: ['2', '0', '4', 'Чётных простых не бывает'],
          answer: '2',
          hint: 'Все чётные числа больше $2$ делятся на $1$, $2$ и само себя (минимум 3 делителя).',
          step: 'У числа **$2$** делители только $1$ и $2$ — это единственное чётное простое число.',
        },
      ];
      const f = rng.pick(facts);
      return {
        signature: `q1_prime::special_rule::${f.id}`,
        kind: 'choice',
        prompt: f.prompt,
        options: rng.shuffle(f.options),
        answer: f.answer,
        hint: f.hint,
        steps: [f.step],
        skillLabel: 'Особые числа 1 и 2',
      };
    }

    if (mode === 2) {
      const n = rng.int(8, 36);
      let ans = n + 1;
      while (!isPrime(ans)) ans++;
      return {
        signature: `q1_prime::next_prime::${n}`,
        kind: 'input',
        prompt: `Запиши **наименьшее простое** число, которое строго больше числа **$${n}$**:`,
        answer: String(ans),
        placeholder: 'Простое число...',
        hint: `Проверяй числа по порядку после $${n}$ (чётные сразу пропускай).`,
        steps: [
          `Проверяем нечётные числа после $${n}$.`,
          `Первое число, которое делится только на $1$ и само себя — **$${ans}$**.`,
        ],
        skillLabel: 'Ближайшее простое',
      };
    }

    const primes = rng.shuffle([11, 13, 17, 19, 23, 29, 31, 37]).slice(0, 3);
    const comp = rng.pick([15, 21, 25, 27, 33, 35, 39]);
    return {
      signature: `q1_prime::find_comp::${comp}-${primes[0]}`,
      kind: 'choice',
      prompt: 'Три числа простые, а одно — **составное**. Найди составное число:',
      options: rng.shuffle([comp, ...primes]).map(String),
      answer: String(comp),
      hint: 'Проверь делимость вариантов на $3$ и на $5$!',
      steps: [
        `$${comp} = ${primeFactorize(comp).join(' \\cdot ')}$ — оно **составное**.`,
        `Остальные числа ($${primes.join(', ')}$) — простые.`,
      ],
      skillLabel: 'Поиск составного числа',
    };
  }

  if (diff === 'standard') {
    const mode = rng.int(0, 3);

    if (mode === 0) {
      const primes = [17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59];
      const tricky = [21, 27, 33, 39, 49, 51, 57, 63, 69, 77, 87, 91];
      const correct = rng.pick(primes);
      const wrong = rng.shuffle(tricky).slice(0, 3);
      return {
        signature: `q1_prime::trap_prime::${correct}-${wrong[0]}`,
        kind: 'choice',
        prompt: 'Найди среди этих чисел **простое** (осторожно с ловушками!):',
        options: rng.shuffle([correct, ...wrong]).map(String),
        answer: String(correct),
        hint: 'Проверь делимость каждого варианта на $3$ и на $7$ — многие нечётные числа составные!',
        steps: [
          ...wrong.map((w) => `$${w} = ${primeFactorize(w).join(' \\cdot ')}$ — составное.`),
          `Число **$${correct}$** делится только на $1$ и $${correct}$ — оно простое.`,
        ],
        skillLabel: 'Поиск простого среди ловушек',
      };
    }

    if (mode === 1) {
      const a = rng.int(10, 30);
      const b = a + rng.int(10, 18);
      const list: number[] = [];
      for (let x = a; x <= b; x++) {
        if (isPrime(x)) list.push(x);
      }
      return {
        signature: `q1_prime::count_range::${a}-${b}`,
        kind: 'input',
        prompt: `Сколько **простых чисел** расположено от **$${a}$** до **$${b}$** включительно?`,
        answer: String(list.length),
        placeholder: 'Количество...',
        hint: `Выпиши нечётные числа от $${a}$ до $${b}$ и вычеркни те, что делятся на $3, 5$ или $7$.`,
        steps: [
          `Простые числа на отрезке $[${a}; ${b}]$: $${list.join(', ')}$.`,
          `Итого **$${list.length}$**.`,
        ],
        skillLabel: 'Количество простых',
      };
    }

    if (mode === 2) {
      const pool = [25, 35, 49, 51, 55, 57, 65, 77, 85, 91];
      const n = rng.pick(pool);
      const factors = primeFactorize(n);
      const minPrime = factors[0];
      return {
        signature: `q1_prime::min_pdiv::${n}`,
        kind: 'input',
        prompt: `Найди **наименьший простой делитель** составного числа **$${n}$**:`,
        answer: String(minPrime),
        placeholder: 'Простое число...',
        hint: `Проверяй простые делители по порядку: $2, 3, 5, 7\\dots$`,
        steps: [
          `Разложение: $${n} = ${factors.join(' \\cdot ')}$.`,
          `Наименьший простой делитель — **$${minPrime}$**.`,
        ],
        skillLabel: 'Наименьший простой делитель',
      };
    }

    const twinBases = [3, 5, 11, 17, 29, 41, 59, 71];
    const p = rng.pick(twinBases);
    const ans = p + 2;
    return {
      signature: `q1_prime::twins::${p}`,
      kind: 'input',
      prompt: `Простые числа, разность которых равна $2$, называют **простыми-близнецами** (напр. $5$ и $7$). Запиши простое число, которое на **$2$ больше** числа **$${p}$**:`,
      answer: String(ans),
      placeholder: 'Простое число...',
      hint: `Прибавь $2$ к числу $${p}$ и убедись, что оно простое.`,
      steps: [`$${p} + 2 = ${ans}$ — оба числа простые, пара близнецов $(${p}; ${ans})$.`],
      skillLabel: 'Простые-близнецы',
    };
  }

  // pro (4 механики)
  const mode = rng.int(0, 3);

  if (mode === 0) {
    const a = rng.int(10, 24);
    const b = a + rng.int(10, 16);
    const list: number[] = [];
    for (let x = a; x <= b; x++) {
      if (isPrime(x)) list.push(x);
    }
    const sum = list.reduce((acc, v) => acc + v, 0);
    return {
      signature: `q1_prime::sum_range::${a}-${b}`,
      kind: 'input',
      prompt: `Найди **сумму всех простых чисел** от **$${a}$** до **$${b}$** включительно:`,
      answer: String(sum),
      placeholder: 'Сумма...',
      hint: `Выпиши все простые числа между $${a}$ и $${b}$ и аккуратно сложи их.`,
      steps: [
        `Простые числа на $[${a}; ${b}]$: $${list.join(', ')}$.`,
        `Сумма: $${list.join(' + ')} = ${sum}$.`,
      ],
      skillLabel: 'Сумма простых чисел',
    };
  }

  if (mode === 1) {
    const pairs: [number, number][] = [
      [3, 5],
      [3, 7],
      [3, 11],
      [3, 13],
      [5, 7],
      [5, 11],
      [5, 13],
      [7, 11],
      [7, 13],
    ];
    const [p, q] = rng.pick(pairs);
    const area = p * q;
    const perim = 2 * (p + q);
    return {
      signature: `q1_prime::rect_semiprime::${p}-${q}`,
      kind: 'input',
      prompt: `Площадь прямоугольника равна **$${area}$ $\\text{см}^2$**, а длины его сторон — натуральные числа **больше $1$**. Найди **периметр** этого прямоугольника (в см):`,
      answer: String(perim),
      placeholder: 'см...',
      hint: `Разложи $${area}$ на произведение двух чисел больше $1$ — оба множителя окажутся простыми!`,
      steps: [
        `Единственное разложение на множители больше $1$: $${area} = ${p} \\cdot ${q}$.`,
        `Значит, стороны равны $${p}$ см и $${q}$ см → $P = 2 \\cdot (${p} + ${q}) = ${perim}$ см.`,
      ],
      skillLabel: 'Геометрия + простые числа',
    };
  }

  if (mode === 2) {
    const limit = rng.pick([30, 40, 45, 50, 55, 60, 70, 80]);
    let ans = limit - 1;
    while (!isPrime(ans)) ans--;
    return {
      signature: `q1_prime::max_below::${limit}`,
      kind: 'input',
      prompt: `Найди **наибольшее простое** число, которое меньше **$${limit}$**:`,
      answer: String(ans),
      placeholder: 'Простое число...',
      hint: `Иди вниз от $${limit}$ по нечётным числам и проверяй делимость на $3, 5$ и $7$.`,
      steps: [
        `Проверяем нечётные числа меньше $${limit}$.`,
        `Наибольшее простое число меньше $${limit}$ — это **$${ans}$**.`,
      ],
      skillLabel: 'Оценка простых чисел',
    };
  }

  const p = pickPerson(rng);
  const primes = rng.shuffle([19, 23, 29, 31, 37, 41, 43, 47]).slice(0, 3);
  const intruder = rng.pick([51, 57, 63, 77, 87, 91]);
  const shown = rng.shuffle([intruder, ...primes]);
  return {
    signature: `q1_prime::spot_err::${intruder}-${primes[0]}`,
    kind: 'choice',
    prompt: `${p.nom} ${p.v('утверждал', 'утверждала')}, что все четыре числа **$${shown.join(',\\; ')}$** — простые, но среди них спряталось одно **составное**. Поймай ошибку:`,
    options: shown.map(String),
    answer: String(intruder),
    hint: 'Проверь сумму цифр (признак на $3$) и деление на $7$!',
    steps: [
      `Число **$${intruder}$** составное: $${intruder} = ${primeFactorize(intruder).join(' \\cdot ')}$.`,
      `Остальные числа — действительно простые.`,
    ],
    skillLabel: 'Поймай ошибку (простые)',
  };
}

/* ============================================================================
   10. Основные свойства делимости
   ============================================================================ */
function genDivProperties(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    const mode = rng.int(0, 3);

    if (mode === 0) {
      const d = rng.pick([3, 4, 5, 6, 7, 8, 9]);
      const shouldDiv = rng.int(0, 1) === 0;
      const a = shouldDiv ? d * rng.int(2, 7) : d * rng.int(2, 6) + 1;
      const b = shouldDiv ? rng.int(11, 29) : d * rng.int(2, 5) + 1;
      const ok = (a * b) % d === 0;

      return {
        signature: `q1_divp::prod::${a}-${b}-${d}`,
        kind: 'choice',
        prompt: `Не выполняя умножения, определи: делится ли произведение **$${a} \\cdot ${b}$** на **$${d}$**?`,
        options: ['Да, делится', 'Нет, не делится'],
        answer: ok ? 'Да, делится' : 'Нет, не делится',
        hint: `Если хотя бы один множитель делится на $${d}$, то и всё произведение делится на $${d}$.`,
        steps: [
          `Проверяем множитель $${a}$: ${a % d === 0 ? `$${a} = ${d} \\cdot ${a / d}$ (делится!)` : `не делится на $${d}$`}.`,
          ok
            ? `По свойству делимости произведения оно делится на **$${d}$**.`
            : `Оба множителя дают остаток $1$ при делении на $${d}$, произведение не делится.`,
        ],
        skillLabel: 'Делимость произведения',
      };
    }

    if (mode === 1) {
      const d = rng.pick([3, 4, 5, 6, 7, 9]);
      const shouldDiv = rng.int(0, 1) === 0;
      const a = d * rng.int(3, 12);
      const b = shouldDiv
        ? d * rng.int(2, 11)
        : d * rng.int(2, 10) + rng.int(1, d - 1);
      const ok = (a + b) % d === 0;

      return {
        signature: `q1_divp::sum::${a}-${b}-${d}`,
        kind: 'choice',
        prompt: `Не вычисляя сумму, определи: делится ли **$${a} + ${b}$** на **$${d}$**?`,
        options: ['Да, делится', 'Нет, не делится'],
        answer: ok ? 'Да, делится' : 'Нет, не делится',
        hint: `Если каждое слагаемое делится на $${d}$, сумма делится. Если одно делится, а второе нет — сумма НЕ делится.`,
        steps: [
          `Первое слагаемое $${a}$ делится на $${d}$.`,
          b % d === 0
            ? `Второе слагаемое $${b}$ тоже делится на $${d}$ → сумма **делится**.`
            : `Второе слагаемое $${b}$ не делится на $${d}$ → сумма **не делится**.`,
        ],
        skillLabel: 'Делимость суммы',
      };
    }

    if (mode === 2) {
      const d = rng.pick([3, 4, 5, 6, 7, 8]);
      const shouldDiv = rng.int(0, 1) === 0;
      const a = d * rng.int(8, 15);
      const b = shouldDiv
        ? d * rng.int(2, 6)
        : d * rng.int(2, 6) + rng.int(1, d - 1);
      const ok = (a - b) % d === 0;

      return {
        signature: `q1_divp::diff::${a}-${b}-${d}`,
        kind: 'choice',
        prompt: `Не вычисляя разность, определи: делится ли **$${a} - ${b}$** на **$${d}$**?`,
        options: ['Да, делится', 'Нет, не делится'],
        answer: ok ? 'Да, делится' : 'Нет, не делится',
        hint: `Проверь делимость уменьшаемого $${a}$ и вычитаемого $${b}$ на $${d}$.`,
        steps: [
          `$${a}$ делится на $${d}$ ($${a} = ${d} \\cdot ${a / d}$).`,
          ok
            ? `$${b}$ тоже делится на $${d}$ → разность **делится**.`
            : `$${b}$ не делится на $${d}$ → разность **не делится**.`,
        ],
        skillLabel: 'Делимость разности',
      };
    }

    const d = rng.pick([3, 4, 5, 6, 7]);
    const right = `$${d * rng.int(3, 7)} + ${d * rng.int(2, 6)}$`;
    const w1 = `$${d * rng.int(3, 6)} + ${d * rng.int(2, 5) + 1}$`;
    const w2 = `$${d * rng.int(2, 5) + 1} + ${d * rng.int(3, 7)}$`;
    const w3 = `$${d * rng.int(3, 7)} + ${d * rng.int(1, 4) + (d - 1)}$`;
    return {
      signature: `q1_divp::pick_sum::${d}-${right}`,
      kind: 'choice',
      prompt: `Не выполняя сложения, выбери сумму, которая **точно делится на $${d}$**:`,
      options: rng.shuffle([right, w1, w2, w3]),
      answer: right,
      hint: `Ищи сумму, где ОБА слагаемых делятся на $${d}$.`,
      steps: [`В сумме ${right} каждое слагаемое кратно $${d}$, значит и вся сумма делится на $${d}$.`],
      skillLabel: 'Выбор кратной суммы',
    };
  }

  if (diff === 'standard') {
    const mode = rng.int(0, 3);

    if (mode === 0) {
      const d = rng.pick([4, 5, 6, 7, 8, 9]);
      const rem = rng.int(1, d - 1);
      const a = d * rng.int(4, 12) + rem;
      const ans = d - rem;
      return {
        signature: `q1_divp::min_add::${a}-${d}`,
        kind: 'input',
        prompt: `Какое **наименьшее натуральное** число $x$ нужно прибавить к $${a}$, чтобы сумма $${a} + x$ делилась на **$${d}$**?`,
        answer: String(ans),
        placeholder: 'x = ...',
        hint: `Найди остаток от деления $${a}$ на $${d}$ и дополни его до $${d}$.`,
        steps: [
          `Делим с остатком: $${a} = ${d} \\cdot ${Math.floor(a / d)} + ${rem}$.`,
          `Дополняем остаток до $${d}$: $x = ${d} - ${rem} = ${ans}$.`,
        ],
        skillLabel: 'Дополнение до кратного',
      };
    }

    if (mode === 1) {
      const d = rng.pick([4, 5, 6, 7, 8, 9]);
      const rem = rng.int(1, d - 1);
      const a = d * rng.int(5, 13) + rem;
      return {
        signature: `q1_divp::min_sub::${a}-${d}`,
        kind: 'input',
        prompt: `Какое **наименьшее натуральное** число $x$ нужно вычесть из $${a}$, чтобы разность $${a} - x$ делилась на **$${d}$**?`,
        answer: String(rem),
        placeholder: 'x = ...',
        hint: `Нужно убрать ровно остаток от деления $${a}$ на $${d}$!`,
        steps: [
          `$${a} = ${d} \\cdot ${Math.floor(a / d)} + ${rem}$.`,
          `Убираем лишний остаток: $x = ${rem}$ (получим $${a - rem}$).`,
        ],
        skillLabel: 'Вычитание остатка',
      };
    }

    if (mode === 2) {
      const d = rng.pick([5, 6, 7, 8, 9]);
      const a = d * rng.int(2, 5) + 1; // взаимно просто с d
      const right = d * rng.int(2, 5);
      const wrong = new Set<number>();
      while (wrong.size < 3) {
        const cand = d * rng.int(1, 5) + rng.int(1, d - 1);
        if (cand % d !== 0 && (a * cand) % d !== 0) wrong.add(cand);
      }
      return {
        signature: `q1_divp::pick_factor::${a}-${d}-${right}`,
        kind: 'choice',
        prompt: `При каком значении $x$ произведение **$${a} \\cdot x$** гарантированно разделится на **$${d}$**?`,
        options: rng.shuffle([right, ...Array.from(wrong)]).map(String),
        answer: String(right),
        hint: `Число $${a}$ на $${d}$ не делится — значит, на $${d}$ должен делиться второй множитель $x$!`,
        steps: [
          `Среди вариантов на $${d}$ делится только **$${right}$** ($${right} : ${d} = ${right / d}$).`,
          `Значит, при $x = ${right}$ всё произведение разделится на $${d}$.`,
        ],
        skillLabel: 'Подбор множителя',
      };
    }

    // Хитрый случай: ни одно слагаемое не делится, но остатки складываются!
    const d = rng.pick([4, 5, 6, 7, 8, 9]);
    const r1 = rng.int(1, d - 1);
    const shouldDiv = rng.int(0, 1) === 0;
    const r2 = shouldDiv
      ? d - r1
      : rng.pick(
          Array.from({ length: d - 1 }, (_, i) => i + 1).filter(
            (r) => (r1 + r) % d !== 0
          )
        );
    const a = d * rng.int(2, 6) + r1;
    const b = d * rng.int(2, 6) + r2;
    return {
      signature: `q1_divp::tricky_rem::${a}-${b}-${d}`,
      kind: 'choice',
      prompt: `Осторожно, ловушка! Ни $${a}$, ни $${b}$ само по себе на $${d}$ не делится. Делится ли их **сумма $${a} + ${b}$** на **$${d}$**?`,
      options: ['Да, делится', 'Нет, не делится'],
      answer: shouldDiv ? 'Да, делится' : 'Нет, не делится',
      hint: `Найди остатки от деления $${a}$ и $${b}$ на $${d}$ и сложи эти два остатка!`,
      steps: [
        `Остаток от $${a} : ${d}$ равен $${r1}$, остаток от $${b} : ${d}$ равен $${r2}$.`,
        shouldDiv
          ? `Сумма остатков: $${r1} + ${r2} = ${d}$ — делится на $${d}$, значит вся сумма **делится**!`
          : `Сумма остатков: $${r1} + ${r2} = ${r1 + r2}$ — не делится на $${d}$, значит сумма **не делится**.`,
      ],
      skillLabel: 'Сумма остатков (ловушка)',
    };
  }

  // pro (4 механики)
  const mode = rng.int(0, 3);

  if (mode === 0) {
    const d = rng.pick([5, 6, 7, 8, 9]);
    const a = d * rng.int(2, 6) + rng.int(1, d - 1);
    let b = d * rng.int(2, 6) + rng.int(1, d - 1);
    if ((a + b) % d === 0) b += 1;
    const rem = (a + b) % d;
    const ans = d - rem;
    return {
      signature: `q1_divp::three_add_x::${a}-${b}-${d}`,
      kind: 'input',
      prompt: `Какое **наименьшее натуральное** число $x$ нужно подставить, чтобы сумма **$${a} + ${b} + x$** делилась на **$${d}$**?`,
      answer: String(ans),
      placeholder: 'x = ...',
      hint: `Сложи $${a} + ${b}$, найди остаток от деления на $${d}$ и дополни его до $${d}$.`,
      steps: [
        `$${a} + ${b} = ${a + b}$.`,
        `Остаток от $${a + b} : ${d}$ равен $${rem}$ → нужно прибавить $x = ${d} - ${rem} = ${ans}$.`,
      ],
      skillLabel: 'Уравнение на делимость',
    };
  }

  if (mode === 1) {
    const combos: { d: number; p: number; q: number }[] = [
      { d: 6, p: 2, q: 3 },
      { d: 10, p: 2, q: 5 },
      { d: 12, p: 3, q: 4 },
      { d: 15, p: 3, q: 5 },
    ];
    const c = rng.pick(combos);
    const shouldDiv = rng.int(0, 1) === 0;
    const a = shouldDiv
      ? c.p * rng.pick([5, 7, 11])
      : c.p * rng.pick([5, 7]) + 1;
    const b = c.q * rng.pick([5, 7, 11]);
    const ok = (a * b) % c.d === 0;
    return {
      signature: `q1_divp::split_div::${a}-${b}-${c.d}`,
      kind: 'choice',
      prompt: `Не перемножая числа, определи: делится ли произведение **$${a} \\cdot ${b}$** на **$${c.d}$**?`,
      options: ['Да, делится', 'Нет, не делится'],
      answer: ok ? 'Да, делится' : 'Нет, не делится',
      hint: `Представь $${c.d} = ${c.p} \\cdot ${c.q}$ и проверь, делятся ли множители по отдельности на $${c.p}$ и $${c.q}$.`,
      steps: [
        `Разложим делитель: $${c.d} = ${c.p} \\cdot ${c.q}$.`,
        ok
          ? `$${a}$ делится на $${c.p}$, а $${b}$ делится на $${c.q}$ → произведение **делится на $${c.d}$**!`
          : `Множитель $${a}$ не даёт делимость на $${c.p}$, поэтому произведение **не делится на $${c.d}$**.`,
      ],
      skillLabel: 'Делимость на составной делитель',
    };
  }

  if (mode === 2) {
    const item = pickPackItem(rng);
    const k = rng.pick([6, 7, 8, 9, 12]);
    const rem = rng.int(1, k - 1);
    const total = k * rng.int(5, 11) + rem;
    const need = k - rem;
    return {
      signature: `q1_divp::buy_extra::${total}-${k}`,
      kind: 'input',
      prompt: `Есть **$${total}$ ${item.genPl}**, их раскладывают ${item.containerPrep} по **$${k}$ шт.** Сколько минимум ${item.genPl} нужно **докупить**, чтобы не осталось неполного ${item.containerOne}а?`,
      answer: String(need),
      placeholder: 'Докупить...',
      hint: `Раздели $${total}$ на $${k}$ с остатком и посмотри, сколько не хватает до полного комплекта из $${k}$ шт.`,
      steps: [
        `$${total} = ${k} \\cdot ${Math.floor(total / k)} + ${rem}$ (остаётся $${rem}$ шт.).`,
        `Чтобы дополнить до $${k}$ шт., нужно докупить $${k} - ${rem} = ${need}$ шт.`,
      ],
      skillLabel: 'Задача на дополнение',
    };
  }

  const wrongStatement =
    'Если ни одно из двух слагаемых не делится на 5, то и их сумма никогда не делится на 5';
  const true1 =
    'Если оба слагаемых делятся на 7, то их сумма обязательно делится на 7';
  const true2 =
    'Если один из множителей делится на 6, то всё произведение делится на 6';
  const true3 =
    'Если одно слагаемое делится на 4, а второе нет, то сумма на 4 не делится';
  return {
    signature: `q1_divp::false_rule::5`,
    kind: 'choice',
    prompt: 'Три утверждения о делимости верны, а одно — **ложное (с ловушкой)**. Найди неверное утверждение:',
    options: rng.shuffle([wrongStatement, true1, true2, true3]),
    answer: wrongStatement,
    hint: 'Попробуй придумать контрпример: например, $2 + 3 = 5$!',
    steps: [
      'Контрпример: ни $2$, ни $3$ не делятся на $5$, но их сумма $2 + 3 = 5$ делится на $5$!',
      'Значит, это утверждение **неверно**.',
    ],
    skillLabel: 'Контрпример к свойству',
  };
}

/* ============================================================================
   11. Признаки делимости на 2; 3; 5; 9; 10
   ============================================================================ */
function genDivRules(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    const mode = rng.int(0, 3);

    if (mode === 0) {
      const d = rng.pick([3, 5, 9]);
      const n =
        rng.int(0, 1) === 0
          ? d * rng.int(15, 95)
          : d * rng.int(15, 95) + rng.int(1, d - 1);
      const ok = n % d === 0;
      const dSum = sumDigits(n);

      return {
        signature: `q1_rule::check_single::${n}-${d}`,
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
                ok ? 'Значит, делится на $5$.' : 'Она не $0$ и не $5$, значит не делится.',
              ]
            : [
                `Сумма цифр: $${String(n).split('').join(' + ')} = ${dSum}$.`,
                ok
                  ? `$${dSum}$ делится на $${d}$ → число **делится**.`
                  : `$${dSum}$ не делится на $${d}$ → число **не делится**.`,
              ],
        skillLabel: `Признак делимости на ${d}`,
      };
    }

    if (mode === 1) {
      const d = rng.pick([3, 5, 9]);
      const correct = d * rng.int(35, 110);
      const wrong = new Set<number>();
      while (wrong.size < 3) {
        const cand = d * rng.int(35, 110) + rng.int(1, d - 1);
        if (cand % d !== 0) wrong.add(cand);
      }
      return {
        signature: `q1_rule::pick_div::${d}-${correct}`,
        kind: 'choice',
        prompt: `Какое из этих чисел **делится на $${d}$**?`,
        options: rng.shuffle([correct, ...Array.from(wrong)]).map(String),
        answer: String(correct),
        hint:
          d === 5
            ? 'Смотри на последнюю цифру ($0$ или $5$).'
            : `Посчитай сумму цифр у каждого варианта и найди кратную $${d}$.`,
        steps:
          d === 5
            ? [`Число **$${correct}$** оканчивается на $${correct % 10}$, значит делится на $5$.`]
            : [
                `У числа **$${correct}$** сумма цифр равна $${sumDigits(correct)}$ — делится на $${d}$.`,
              ],
        skillLabel: `Поиск кратного ${d}`,
      };
    }

    if (mode === 2) {
      // Число делится РОВНО на один из делителей {2, 3, 5, 9}
      const buckets: { div: number; nums: number[] }[] = [
        { div: 2, nums: [14, 22, 26, 34, 38, 44, 52, 58, 62, 74] },
        { div: 3, nums: [21, 33, 39, 51, 57, 69, 87, 93] },
        { div: 5, nums: [25, 35, 55, 65, 85, 95, 115, 125] },
      ];
      const b = rng.pick(buckets);
      const n = rng.pick(b.nums);
      return {
        signature: `q1_rule::which_rule::${n}-${b.div}`,
        kind: 'choice',
        prompt: `На какое **одно** из этих чисел делится число **$${n}$**?`,
        options: ['на 2', 'на 3', 'на 5', 'на 9'],
        answer: `на ${b.div}`,
        hint: `Проверь последнюю цифру ($2$ и $5$) и сумму цифр ($3$ и $9$).`,
        steps: [
          `Последняя цифра: $${n % 10}$, сумма цифр: $${sumDigits(n)}$.`,
          `Подходит ровно один признак — **на ${b.div}**.`,
        ],
        skillLabel: 'Выбор признака делимости',
      };
    }

    const d = rng.pick([5, 10]);
    const rem = rng.int(1, d - 1);
    const n = rng.int(12, 88) * d + rem;
    const ans = d - rem;
    return {
      signature: `q1_rule::add_to_5_10::${n}-${d}`,
      kind: 'input',
      prompt: `Какое **наименьшее натуральное** число нужно прибавить к **$${n}$**, чтобы оно разделилось на **$${d}$**?`,
      answer: String(ans),
      placeholder: 'Число...',
      hint:
        d === 10
          ? 'Дополни последнюю цифру до нуля ($10$).'
          : 'Дополни последнюю цифру до $5$ или до $0$ ($10$).',
      steps: [
        `Ближайшее число больше $${n}$, кратное $${d}$, — это $${n + ans}$.`,
        `Нужно прибавить $${n + ans} - ${n} = ${ans}$.`,
      ],
      skillLabel: `Дополнение до кратного ${d}`,
    };
  }

  if (diff === 'standard') {
    const mode = rng.int(0, 3);

    if (mode === 0) {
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
        signature: `q1_rule::star_min::${d}-${a}${b}_${c}`,
        kind: 'input',
        prompt: `Какую **наименьшую цифру** нужно поставить вместо звёздочки $*$, чтобы число **$${a}${b}*${c}$** делилось на **$${d}$**?`,
        answer: String(best),
        placeholder: 'Цифра 0–9...',
        hint: `Сложи известные цифры ($${a} + ${b} + ${c} = ${a + b + c}$) и подбери наименьшую цифру, чтобы сумма делилась на $${d}$.`,
        steps: [
          `Сумма известных цифр: $${a} + ${b} + ${c} = ${a + b + c}$.`,
          `При $* = ${best}$ сумма цифр равна $${a + b + c + best}$ (делится на $${d}$).`,
        ],
        skillLabel: 'Подбор наименьшей цифры',
      };
    }

    if (mode === 1) {
      const d = rng.pick([3, 9]);
      const a = rng.int(1, 8);
      const b = rng.int(0, 9);
      const c = rng.int(1, 9);
      let best = 9;
      for (let digit = 9; digit >= 0; digit--) {
        if ((a + digit + b + c) % d === 0) {
          best = digit;
          break;
        }
      }
      return {
        signature: `q1_rule::star_max::${d}-${a}_${b}${c}`,
        kind: 'input',
        prompt: `Какую **наибольшую цифру** можно поставить вместо $*$, чтобы число **$${a}*${b}${c}$** делилось на **$${d}$**?`,
        answer: String(best),
        placeholder: 'Цифра 0–9...',
        hint: `Перебирай цифры от $9$ вниз, проверяя, когда сумма цифр ($${a + b + c} + *$) разделится на $${d}$.`,
        steps: [
          `Сумма известных цифр: $${a} + ${b} + ${c} = ${a + b + c}$.`,
          `Наибольшая подходящая цифра — **$${best}$** (сумма $${a + b + c + best}$).`,
        ],
        skillLabel: 'Подбор наибольшей цифры',
      };
    }

    if (mode === 2) {
      const pair = rng.pick([
        { d1: 5, d2: 3, step: 15 },
        { d1: 2, d2: 9, step: 18 },
        { d1: 2, d2: 3, step: 6 },
      ]);
      const correct = pair.step * rng.int(8, 30);
      const wrong = new Set<number>();
      // Генерируем хитрые отвлекающие: делятся только на d1 или только на d2
      wrong.add(pair.d1 * rng.int(30, 80));
      while (wrong.size < 3) {
        const cand =
          rng.int(0, 1) === 0
            ? pair.d1 * rng.int(25, 90)
            : pair.d2 * rng.int(20, 60);
        if (cand % pair.step !== 0) wrong.add(cand);
      }
      const cleanWrong = Array.from(wrong)
        .filter((x) => x % pair.step !== 0)
        .slice(0, 3);
      while (cleanWrong.length < 3) {
        const cand = pair.step * rng.int(8, 30) + pair.d1;
        if (cand % pair.step !== 0 && !cleanWrong.includes(cand)) {
          cleanWrong.push(cand);
        }
      }
      return {
        signature: `q1_rule::both_rules::${pair.d1}-${pair.d2}-${correct}`,
        kind: 'choice',
        prompt: `Какое из чисел делится **одновременно и на $${pair.d1}$, и на $${pair.d2}$**?`,
        options: rng.shuffle([correct, ...cleanWrong]).map(String),
        answer: String(correct),
        hint: `Число должно удовлетворять сразу ОБОИМ признакам делимости.`,
        steps: [
          `У числа **$${correct}$** последняя цифра $${correct % 10}$ (делится на $${pair.d1}$) и сумма цифр $${sumDigits(correct)}$ (делится на $${pair.d2}$).`,
        ],
        skillLabel: `Делимость на ${pair.d1} и ${pair.d2}`,
      };
    }

    const d = rng.pick([3, 9]);
    const good = rng.shuffle([12, 17, 23, 28, 34, 41, 52]).slice(0, 3).map((k) => k * d);
    const bad = d * rng.int(15, 50) + rng.int(1, d - 1);
    return {
      signature: `q1_rule::odd_out::${d}-${bad}`,
      kind: 'choice',
      prompt: `Три числа делятся на **$${d}$**, а одно — нет. Найди лишнее число:`,
      options: rng.shuffle([bad, ...good]).map(String),
      answer: String(bad),
      hint: `Посчитай сумму цифр у каждого числа.`,
      steps: [
        `У числа **$${bad}$** сумма цифр равна $${sumDigits(bad)}$ — она не делится на $${d}$.`,
      ],
      skillLabel: `Лишнее по признаку на ${d}`,
    };
  }

  // pro (4 механики)
  const mode = rng.int(0, 3);

  if (mode === 0) {
    const a = rng.int(1, 8);
    const b = rng.int(0, 9);
    let best = 0;
    for (let digit = 8; digit >= 0; digit -= 2) {
      if ((a + b + digit) % 3 === 0) {
        best = digit;
        break;
      }
    }
    return {
      signature: `q1_rule::star_2_3::${a}${b}`,
      kind: 'input',
      prompt: `Какую **наибольшую цифру** можно поставить вместо $*$, чтобы число **$${a}${b}*$** делилось одновременно на **$2$** и на **$3$**?`,
      answer: String(best),
      placeholder: 'Цифра...',
      hint: 'Для делимости на $2$ последняя цифра должна быть чётной ($8, 6, 4, 2, 0$), а сумма цифр — делиться на $3$.',
      steps: [
        `Проверяем чётные цифры сверху вниз: $8, 6, 4, 2, 0$.`,
        `При цифре $${best}$ сумма цифр равна $${a + b + best}$ (делится на $3$). Ответ: **$${best}$**.`,
      ],
      skillLabel: 'Признак на 2 и 3 вместе',
    };
  }

  if (mode === 1) {
    // Уникальная последняя цифра 0 или 5, чтобы делилось и на 5, и на 9
    const targetDigit = rng.pick([0, 5]);
    const a = rng.int(1, 8);
    const b = (9 - ((a + targetDigit) % 9)) % 9;
    return {
      signature: `q1_rule::star_5_9::${a}${b}-${targetDigit}`,
      kind: 'input',
      prompt: `Какую цифру нужно поставить вместо $*$, чтобы число **$${a}${b}*$** делилось одновременно на **$5$** и на **$9$**?`,
      answer: String(targetDigit),
      placeholder: '0 или 5...',
      hint: 'Для делимости на $5$ подходят только $0$ или $5$. Проверь оба варианта по сумме цифр на $9$!',
      steps: [
        `На конце может стоять только $0$ или $5$.`,
        `При $* = ${targetDigit}$ сумма цифр равна $${a} + ${b} + ${targetDigit} = ${a + b + targetDigit}$ — делится на $9$.`,
      ],
      skillLabel: 'Признак на 5 и 9 вместе',
    };
  }

  if (mode === 2) {
    // Проверка чека в магазине по признаку на 3 или 9
    const p = pickPerson(rng);
    const qty = rng.pick([3, 9]);
    const ok = rng.int(0, 1) === 0;
    const baseSum = ok
      ? qty * rng.int(120, 380)
      : qty * rng.int(120, 380) + rng.int(1, qty - 1);
    const dSum = sumDigits(baseSum);
    return {
      signature: `q1_rule::receipt_check::${qty}-${baseSum}`,
      kind: 'choice',
      prompt: `${p.nom} ${p.v('купил', 'купила')} **$${qty}$ одинаковых блокнотов** (цена каждого — целое число тенге). Кассир назвал сумму **$${baseSum}$ тенге**. Могла ли получиться такая сумма без ошибки?`,
      options: ['Да, сумма верная', 'Нет, кассир ошибся'],
      answer: ok ? 'Да, сумма верная' : 'Нет, кассир ошибся',
      hint: `Общая стоимость $${qty}$ одинаковых товаров обязана делиться на $${qty}$! Проверь сумму цифр числа $${baseSum}$.`,
      steps: [
        `Сумма цифр числа $${baseSum}$ равна $${dSum}$.`,
        ok
          ? `$${dSum}$ делится на $${qty}$ → такая сумма возможна (**да**).`
          : `$${dSum}$ не делится на $${qty}$ → цена не может быть целой (**кассир ошибся**).`,
      ],
      skillLabel: 'Проверка чека (признак)',
    };
  }

  // Наименьшее трёхзначное число из цифр, кратное 5
  const d1 = rng.int(1, 4);
  const d2 = rng.pick([6, 7, 8, 9]);
  const shown = rng.shuffle([5, d1, d2]);
  const ans = d1 * 100 + d2 * 10 + 5;
  return {
    signature: `q1_rule::build_div5::${d1}-${d2}`,
    kind: 'input',
    prompt: `Из цифр **$${shown.join(',\\; ')}$** (каждую по одному разу) составь **наименьшее** трёхзначное число, которое делится на **$5$**:`,
    answer: String(ans),
    placeholder: 'Число...',
    hint: 'Чтобы число делилось на $5$, на последнее место обязательно поставь $5$, а первые две цифры расположи по возрастанию.',
    steps: [
      `Последняя цифра обязана быть $5$.`,
      `Из оставшихся цифр $${d1}$ и $${d2}$ для наименьшего числа ставим сначала $${d1}$, потом $${d2}$ → **$${ans}$**.`,
    ],
    skillLabel: 'Конструирование по признаку',
  };
}

/* ============================================================================
   12. Степень натурального числа
   ============================================================================ */
function genPowers(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    const mode = rng.int(0, 3);

    if (mode === 0) {
      const exp = rng.int(0, 1) === 0 ? 2 : 3;
      const base = exp === 2 ? rng.int(2, 11) : rng.int(2, 5);
      const ans = Math.pow(base, exp);
      const expanded = Array.from({ length: exp }, () => base).join(' \\cdot ');
      return {
        signature: `q1_pow::calc::${base}-${exp}`,
        kind: 'input',
        prompt: `Вычисли значение степени: $$${base}^{${exp}}$$`,
        answer: String(ans),
        placeholder: 'Ответ...',
        hint: `Умножь число $${base}$ само на себя $${exp}$ раза (не умножай $${base}$ на $${exp}$!).`,
        steps: [`$${base}^{${exp}} = ${expanded} = ${ans}$.`],
        skillLabel: 'Квадрат и куб числа',
      };
    }

    if (mode === 1) {
      const base = rng.int(3, 9);
      const exp = rng.int(3, 6);
      const prodStr = Array.from({ length: exp }, () => base).join(' \\cdot ');
      const right = `$${base}^{${exp}}$`;
      const wrong1 = `$${exp}^{${base}}$`;
      const wrong2 = `$${base} \\cdot ${exp}$`;
      const wrong3 = `$${base}^{${exp - 1}}$`;
      return {
        signature: `q1_pow::rewrite::${base}-${exp}`,
        kind: 'choice',
        prompt: `Запиши произведение в виде степени: $$${prodStr}$$`,
        options: rng.shuffle([right, wrong1, wrong2, wrong3]),
        answer: right,
        hint: 'В основание запиши повторяющийся множитель, а в показатель (сверху) — сколько раз он повторился.',
        steps: [`Число $${base}$ умножили само на себя $${exp}$ раз → **$${base}^{${exp}}$**.`],
        skillLabel: 'Запись степени',
      };
    }

    if (mode === 2) {
      const base = rng.pick([3, 4, 5, 6, 7]);
      const right = `$${base}^2 = ${base * base}$`;
      const w1 = `$${base}^2 = ${base * 2}$`;
      const w2 = `$2^3 = 6$`;
      const w3 = `$${base - 1}^3 = ${(base - 1) * 3}$`;
      return {
        signature: `q1_pow::spot_trap::${base}`,
        kind: 'choice',
        prompt: 'Выбери **единственно верное** равенство (не попадись на умножение основания на показатель!):',
        options: rng.shuffle([right, w1, w2, w3]),
        answer: right,
        hint: 'Квадрат — это $a \\cdot a$, а куб — это $a \\cdot a \\cdot a$.',
        steps: [`$${base}^2 = ${base} \\cdot ${base} = ${base * base}$.`],
        skillLabel: 'Поймай ловушку степени',
      };
    }

    const a = rng.int(4, 12);
    const area = a * a;
    return {
      signature: `q1_pow::sq_area::${a}`,
      kind: 'input',
      prompt: `Сторона квадратной плитки равна **$${a}$ см**. Найди её площадь (в $\\text{см}^2$) по формуле $S = a^2$:`,
      answer: String(area),
      placeholder: 'см²...',
      hint: `Возведи сторону $${a}$ в квадрат: $${a} \\cdot ${a}$.`,
      steps: [`$S = ${a}^2 = ${a} \\cdot ${a} = ${area}$ $\\text{см}^2$.`],
      skillLabel: 'Квадрат в геометрии',
    };
  }

  if (diff === 'standard') {
    const mode = rng.int(0, 3);

    if (mode === 0) {
      const a = rng.int(3, 8);
      const b = rng.int(2, a - 1);
      const isAdd = rng.int(0, 1) === 0;
      const op = isAdd ? '+' : '-';
      const ans = isAdd ? a * a + b * b : a * a - b * b;
      return {
        signature: `q1_pow::sum_diff::${a}-${op}-${b}`,
        kind: 'input',
        prompt: `Вычисли значение выражения: $$${a}^2 ${op} ${b}^2$$`,
        answer: String(ans),
        placeholder: 'Ответ...',
        hint: 'Сначала возведи каждое число в квадрат, затем выполни действие.',
        steps: [
          `$${a}^2 = ${a * a}$, $${b}^2 = ${b * b}$.`,
          `$${a * a} ${op} ${b * b} = ${ans}$.`,
        ],
        skillLabel: 'Сумма и разность квадратов',
      };
    }

    if (mode === 1) {
      const isCube = rng.int(0, 1) === 1;
      const x = isCube ? rng.int(2, 5) : rng.int(4, 12);
      const exp = isCube ? 3 : 2;
      const val = Math.pow(x, exp);
      return {
        signature: `q1_pow::find_base::${x}-${exp}`,
        kind: 'input',
        prompt: `Найди натуральное число $x$, если $$x^{${exp}} = ${val}$$`,
        answer: String(x),
        placeholder: 'x = ...',
        hint: `Какое число нужно умножить само на себя $${exp}$ раза, чтобы получить $${val}$?`,
        steps: [`$${x}^{${exp}} = ${val}$, значит $x = ${x}$.`],
        skillLabel: 'Поиск основания степени',
      };
    }

    if (mode === 2) {
      const pairs: [number, number][] = [
        [2, 3],
        [2, 4],
        [2, 5],
        [3, 4],
        [2, 6],
        [1, 5],
      ];
      const [a, b] = rng.pick(pairs);
      const v1 = Math.pow(a, b);
      const v2 = Math.pow(b, a);
      const sign = v1 < v2 ? '<' : v1 > v2 ? '>' : '=';
      return {
        signature: `q1_pow::cmp::${a}-${b}`,
        kind: 'choice',
        prompt: `Сравни значения степеней: $$${a}^{${b}} \\;\\square\\; ${b}^{${a}}$$`,
        options: ['<', '=', '>'],
        answer: sign,
        hint: `Вычисли отдельно $${a}^{${b}}$ и $${b}^{${a}}$ — степени не перестановочны!`,
        steps: [
          `$${a}^{${b}} = ${v1}$, а $${b}^{${a}} = ${v2}$.`,
          `$${v1} ${sign} ${v2}$ → ответ **$${sign}$**.`,
        ],
        skillLabel: 'Сравнение степеней',
      };
    }

    const a = rng.int(2, 6);
    const vol = a * a * a;
    return {
      signature: `q1_pow::cube_vol::${a}`,
      kind: 'input',
      prompt: `Ребро кубической коробки равно **$${a}$ см**. Найди её объём (в $\\text{см}^3$) по формуле $V = a^3$:`,
      answer: String(vol),
      placeholder: 'см³...',
      hint: `Умножь $${a} \\cdot ${a} \\cdot ${a}$.`,
      steps: [`$V = ${a}^3 = ${a} \\cdot ${a} \\cdot ${a} = ${vol}$ $\\text{см}^3$.`],
      skillLabel: 'Куб в геометрии',
    };
  }

  // pro (4 механики)
  const mode = rng.int(0, 3);

  if (mode === 0) {
    const base = rng.pick([2, 3, 5, 10]);
    const exp =
      base === 2 ? rng.int(4, 7) : base === 3 ? rng.int(3, 4) : rng.int(3, 4);
    const val = Math.pow(base, exp);
    return {
      signature: `q1_pow::find_exp::${base}-${exp}`,
      kind: 'input',
      prompt: `Найди показатель степени $n$, если $$${base}^n = ${val}$$`,
      answer: String(exp),
      placeholder: 'n = ...',
      hint: `Посчитай, сколько раз нужно перемножить число $${base}$, чтобы получить $${val}$.`,
      steps: [
        `$${Array.from({ length: exp }, () => base).join(' \\cdot ')} = ${val}$.`,
        `Множителей ровно $${exp}$, значит $n = ${exp}$.`,
      ],
      skillLabel: 'Поиск показателя степени',
    };
  }

  if (mode === 1) {
    const a = rng.int(2, 5);
    const b = rng.int(2, 4);
    const k = rng.int(2, 5);
    const ans = k * a * a + b * b * b;
    return {
      signature: `q1_pow::order_ops::${k}-${a}-${b}`,
      kind: 'input',
      prompt: `Вычисли (степень выполняется раньше умножения!): $$${k} \\cdot ${a}^2 + ${b}^3$$`,
      answer: String(ans),
      placeholder: 'Ответ...',
      hint: `Сначала посчитай $${a}^2$ и $${b}^3$, затем умножь на $${k}$ и сложи.`,
      steps: [
        `$${a}^2 = ${a * a}$, $${b}^3 = ${b * b * b}$.`,
        `$${k} \\cdot ${a * a} + ${b * b * b} = ${k * a * a} + ${b * b * b} = ${ans}$.`,
      ],
      skillLabel: 'Порядок действий со степенями',
    };
  }

  if (mode === 2) {
    // Последняя цифра степени (без калькулятора)
    if (rng.int(0, 1) === 0) {
      const base = rng.pick([5, 6, 10, 15, 26]);
      const exp = rng.int(4, 9);
      const last = base % 10;
      return {
        signature: `q1_pow::last_digit_const::${base}-${exp}`,
        kind: 'input',
        prompt: `Не вычисляя целиком, определи: **какой цифрой оканчивается** значение степени $$${base}^{${exp}}$$`,
        answer: String(last),
        placeholder: 'Одна цифра...',
        hint: `Посмотри на последнюю цифру числа $${base}$: что происходит, когда её умножают саму на себя?`,
        steps: [
          `При умножении чисел, оканчивающихся на $${last}$, последняя цифра всегда остаётся **$${last}$**!`,
        ],
        skillLabel: 'Последняя цифра степени',
      };
    }

    const base = rng.pick([13, 14, 17, 18, 19, 23, 27, 28]);
    const u = base % 10;
    const ans = (u * u) % 10;
    return {
      signature: `q1_pow::last_digit_sq::${base}`,
      kind: 'input',
      prompt: `Какой **последней цифрой** оканчивается квадрат числа **$${base}^2$**?`,
      answer: String(ans),
      placeholder: 'Одна цифра...',
      hint: `Последняя цифра зависит только от последней цифры числа $${base}$ — возведи в квадрат цифру $${u}$!`,
      steps: [
        `Последняя цифра числа $${base}$ — это $${u}$.`,
        `$${u}^2 = ${u * u}$, значит $${base}^2$ оканчивается на **$${ans}$**.`,
      ],
      skillLabel: 'Последняя цифра квадрата',
    };
  }

  // Уравнение со степенью: x^2 + b = c
  const x = rng.int(3, 10);
  const b = rng.int(6, 25);
  const c = x * x + b;
  return {
    signature: `q1_pow::eq_sq::${x}-${b}`,
    kind: 'input',
    prompt: `Найди натуральный корень уравнения: $$x^2 + ${b} = ${c}$$`,
    answer: String(x),
    placeholder: 'x = ...',
    hint: `Сначала найди $x^2 = ${c} - ${b}$, а затем подбери натуральное $x$.`,
    steps: [
      `$x^2 = ${c} - ${b} = ${x * x}$.`,
      `Так как $${x}^2 = ${x * x}$, то $x = ${x}$.`,
    ],
    skillLabel: 'Уравнение с квадратом',
  };
}

/* ============================================================================
   13. Разложение составных чисел на простые множители
   ============================================================================ */
function genFactorization(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    const mode = rng.int(0, 3);

    if (mode === 0) {
      const presets = [
        { n: 18, right: '2 · 3 · 3', wrong: ['2 · 9', '3 · 6', '2 · 2 · 3'] },
        { n: 24, right: '2 · 2 · 2 · 3', wrong: ['4 · 6', '2 · 12', '2 · 3 · 3'] },
        { n: 30, right: '2 · 3 · 5', wrong: ['5 · 6', '3 · 10', '2 · 3 · 3'] },
        { n: 36, right: '2 · 2 · 3 · 3', wrong: ['4 · 9', '6 · 6', '2 · 2 · 2 · 3'] },
        { n: 45, right: '3 · 3 · 5', wrong: ['5 · 9', '3 · 15', '3 · 5 · 5'] },
        { n: 60, right: '2 · 2 · 3 · 5', wrong: ['6 · 10', '4 · 15', '2 · 3 · 5'] },
      ];
      const p = rng.pick(presets);
      return {
        signature: `q1_fact::pick_fact::${p.n}`,
        kind: 'choice',
        prompt: `Выбери **верное разложение** числа **$${p.n}$** на **простые** множители:`,
        options: rng.shuffle([p.right, ...p.wrong]),
        answer: p.right,
        hint: 'Все множители должны быть простыми числами, а их произведение должно равняться исходному числу.',
        steps: [
          `Делим $${p.n}$ на простые числа ($2, 3, 5\\dots$).`,
          `Получаем: $${p.n} = ${p.right}$.`,
        ],
        skillLabel: 'Разложение на простые',
      };
    }

    if (mode === 1) {
      const pool = [18, 24, 28, 30, 36, 40, 42, 45, 50, 60];
      const n = rng.pick(pool);
      const factors = primeFactorize(n);
      return {
        signature: `q1_fact::restore_plain::${n}`,
        kind: 'input',
        prompt: `Какое число имеет разложение на простые множители $$${factors.join(' \\cdot ')}$$`,
        answer: String(n),
        placeholder: 'Число...',
        hint: 'Перемножь все простые множители по порядку.',
        steps: [`$${factors.join(' \\cdot ')} = ${n}$.`],
        skillLabel: 'Сборка числа из множителей',
      };
    }

    if (mode === 2) {
      const pool = [28, 30, 42, 45, 50, 60, 70, 75];
      const n = rng.pick(pool);
      const factors = primeFactorize(n);
      const missing = factors[factors.length - 1];
      const rest = factors.slice(0, -1);
      return {
        signature: `q1_fact::missing_prime::${n}`,
        kind: 'input',
        prompt: `Какой простой множитель спрятан под звёздочкой $*$? $$${n} = ${rest.join(' \\cdot ')} \\cdot *$$`,
        answer: String(missing),
        placeholder: '* = ...',
        hint: `Перемножь известные множители ($${rest.join(' \\cdot ')} = ${n / missing}$) и раздели $${n}$ на это произведение.`,
        steps: [
          `Произведение известных множителей: $${n / missing}$.`,
          `$* = ${n} : ${n / missing} = ${missing}$.`,
        ],
        skillLabel: 'Поиск пропущенного множителя',
      };
    }

    const pool = [16, 18, 24, 27, 30, 32, 36, 45, 48, 60];
    const n = rng.pick(pool);
    const factors = primeFactorize(n);
    return {
      signature: `q1_fact::count_all::${n}`,
      kind: 'input',
      prompt: `Сколько **всего** простых множителей (с учётом повторений) в разложении числа **$${n}$**?`,
      answer: String(factors.length),
      placeholder: 'Количество...',
      hint: `Разложи $${n}$ на простые множители и пересчитай их все.`,
      steps: [
        `$${n} = ${factors.join(' \\cdot ')}$.`,
        `Всего **$${factors.length}$** ${pluralRu(factors.length, 'множитель', 'множителя', 'множителей')}.`,
      ],
      skillLabel: 'Число простых множителей',
    };
  }

  if (diff === 'standard') {
    const mode = rng.int(0, 3);

    if (mode === 0) {
      const pool = [28, 35, 42, 44, 52, 55, 65, 66, 70, 78, 84, 91];
      const n = rng.pick(pool);
      const factors = primeFactorize(n);
      const largest = factors[factors.length - 1];
      return {
        signature: `q1_fact::max_prime::${n}`,
        kind: 'input',
        prompt: `Разложи число **$${n}$** на простые множители и запиши его **наибольший простой делитель**:`,
        answer: String(largest),
        placeholder: 'Простое число...',
        hint: `Дели $${n}$ на $2, 3, 5, 7\\dots$ до получения простого остатка.`,
        steps: [
          `Разложение: $${n} = ${factors.join(' \\cdot ')}$.`,
          `Наибольший простой множитель — **$${largest}$**.`,
        ],
        skillLabel: 'Наибольший простой делитель',
      };
    }

    if (mode === 1) {
      const pool = [24, 32, 40, 48, 56, 64, 72, 80, 96];
      const n = rng.pick(pool);
      const factors = primeFactorize(n);
      const twos = factors.filter((f) => f === 2).length;
      return {
        signature: `q1_fact::count_twos::${n}`,
        kind: 'input',
        prompt: `Сколько раз множитель **$2$** встречается в разложении числа **$${n}$** на простые множители?`,
        answer: String(twos),
        placeholder: 'Количество...',
        hint: `Дели число $${n}$ на $2$, пока результат остаётся чётным!`,
        steps: [
          `$${n} = ${factors.join(' \\cdot ')}$.`,
          `Двойка встречается **$${twos}$** ${pluralRu(twos, 'раз', 'раза', 'раз')}.`,
        ],
        skillLabel: 'Степень двойки в разложении',
      };
    }

    if (mode === 2) {
      const p = pickPerson(rng);
      const cases = [
        { n: 36, written: '2 \\cdot 2 \\cdot 9', bad: '9', fix: '3 · 3' },
        { n: 40, written: '5 \\cdot 8', bad: '8', fix: '2 · 2 · 2' },
        { n: 42, written: '6 \\cdot 7', bad: '6', fix: '2 · 3' },
        { n: 48, written: '3 \\cdot 16', bad: '16', fix: '2 · 2 · 2 · 2' },
      ];
      const c = rng.pick(cases);
      const right = `Число ${c.bad} составное — его надо разложить как ${c.fix}`;
      const w1 = 'Множители записаны в неверном порядке';
      const w2 = `Произведение не равно ${c.n}`;
      const w3 = 'Разложение полностью верное и законченное';
      return {
        signature: `q1_fact::spot_incomplete::${c.n}`,
        kind: 'choice',
        prompt: `${p.nom} ${p.v('разложил', 'разложила')} число **$${c.n}$** на простые множители так: $${c.n} = ${c.written}$. В чём ошибка?`,
        options: rng.shuffle([right, w1, w2, w3]),
        answer: right,
        hint: 'Проверь, все ли числа в произведении являются простыми!',
        steps: [
          `Произведение действительно равно $${c.n}$, но число $${c.bad}$ — **составное**.`,
          `Его нужно доразложить: $${c.bad} = ${c.fix}$.`,
        ],
        skillLabel: 'Поймай ошибку в разложении',
      };
    }

    // Проверка делимости по готовому разложению
    const shouldDiv = rng.int(0, 1) === 0;
    const d = shouldDiv
      ? rng.pick([6, 10, 12, 14, 15, 21, 35])
      : rng.pick([8, 9, 25, 16, 27]);
    const aStr = '2 \\cdot 2 \\cdot 3 \\cdot 5 \\cdot 7';
    return {
      signature: `q1_fact::div_from_fact::${d}`,
      kind: 'choice',
      prompt: `Дано разложение числа: $A = ${aStr}$. Не вычисляя $A$, определи: **делится ли $A$ на $${d}$**?`,
      options: ['Да, делится', 'Нет, не делится'],
      answer: shouldDiv ? 'Да, делится' : 'Нет, не делится',
      hint: `Разложи $${d}$ на простые множители и проверь, все ли они есть внутри $A$!`,
      steps: [
        `Разложение делителя: $${d} = ${primeFactorize(d).join(' \\cdot ')}$.`,
        shouldDiv
          ? `Все эти множители присутствуют в $A$ → **делится**.`
          : `В разложении $A$ не хватает нужного количества таких множителей → **не делится**.`,
      ],
      skillLabel: 'Делимость по разложению',
    };
  }

  // pro (4 механики)
  const mode = rng.int(0, 3);

  if (mode === 0) {
    const a = rng.int(1, 3);
    const b = rng.int(1, 2);
    const c = rng.int(0, 1);
    const val = Math.pow(2, a) * Math.pow(3, b) * Math.pow(5, c);
    return {
      signature: `q1_fact::restore_pows::${a}-${b}-${c}`,
      kind: 'input',
      prompt: `Найди число по его разложению на простые множители: $$${formatPrimePowers(a, b, c)}$$`,
      answer: String(val),
      placeholder: 'Число...',
      hint: 'Вычисли каждую степень и перемножь результаты.',
      steps: [
        `$2^{${a}} = ${Math.pow(2, a)}$, $3^{${b}} = ${Math.pow(3, b)}$${c > 0 ? ', множитель $5$' : ''}.`,
        `Произведение равно **$${val}$**.`,
      ],
      skillLabel: 'Синтез из степеней',
    };
  }

  if (mode === 1) {
    const a2 = rng.int(2, 4);
    const a3 = rng.int(1, 3);
    const a5 = rng.int(1, 2);
    const b2 = rng.int(1, a2 - 1);
    const b3 = rng.int(1, a3);
    const b5 = rng.int(0, a5 - 1);
    const q =
      Math.pow(2, a2 - b2) * Math.pow(3, a3 - b3) * Math.pow(5, a5 - b5);
    return {
      signature: `q1_fact::div_pows::${a2}${a3}${a5}-${b2}${b3}${b5}`,
      kind: 'input',
      prompt: `Найди частное $A : B$ (сокращай одинаковые множители!), если $$A = ${formatPrimePowers(a2, a3, a5)}, \\quad B = ${formatPrimePowers(b2, b3, b5)}$$`,
      answer: String(q),
      placeholder: 'Частное...',
      hint: 'Вычеркни из разложения $A$ все множители, которые входят в $B$, и перемножь оставшиеся!',
      steps: [
        `После сокращения общих множителей остаётся: $${formatPrimePowers(a2 - b2, a3 - b3, a5 - b5)}$.`,
        `Перемножаем оставшиеся множители: **$${q}$**.`,
      ],
      skillLabel: 'Деление по разложениям',
    };
  }

  if (mode === 2) {
    const pool = [36, 48, 60, 72, 84, 90, 100, 120, 140, 210];
    const n = rng.pick(pool);
    const factors = primeFactorize(n);
    const unique = Array.from(new Set(factors));
    return {
      signature: `q1_fact::distinct_primes::${n}`,
      kind: 'input',
      prompt: `Сколько **различных** простых делителей имеет число **$${n}$**? *(Повторяющиеся считаем один раз!)*`,
      answer: String(unique.length),
      placeholder: 'Количество...',
      hint: `Разложи $${n}$ на простые множители и посчитай, сколько разных простых чисел в нём участвует.`,
      steps: [
        `$${n} = ${factors.join(' \\cdot ')}$.`,
        `Различные простые делители: $${unique.join(', ')}$ — всего **$${unique.length}$**.`,
      ],
      skillLabel: 'Различные простые делители',
    };
  }

  const x = rng.int(2, 5);
  const tail = rng.pick([3, 5, 7, 15]);
  const n = Math.pow(2, x) * tail;
  const tailStr = primeFactorize(tail).join(' \\cdot ');
  return {
    signature: `q1_fact::missing_exp::${x}-${tail}`,
    kind: 'input',
    prompt: `Найди показатель степени $x$ в разложении числа на простые множители: $$${n} = 2^x \\cdot ${tailStr}$$`,
    answer: String(x),
    placeholder: 'x = ...',
    hint: `Раздели $${n}$ на $${tail}$ — получишь степень двойки!`,
    steps: [
      `Делим на известную часть: $${n} : ${tail} = ${Math.pow(2, x)}$.`,
      `Так как $2^{${x}} = ${Math.pow(2, x)}$, то $x = ${x}$.`,
    ],
    skillLabel: 'Поиск показателя в разложении',
  };
}

/* ============================================================================
   14. НОД. Взаимно простые числа. НОК
   ============================================================================ */
function genGcdLcm(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    const mode = rng.int(0, 3);

    if (mode === 0) {
      const g = rng.pick([4, 6, 8, 9, 12, 15]);
      const k1 = rng.pick([2, 3, 4]);
      const k2 = k1 === 2 ? rng.pick([3, 5]) : k1 === 3 ? rng.pick([4, 5]) : 5;
      const a = g * k1;
      const b = g * k2;
      const ans = gcd(a, b);
      return {
        signature: `q1_gl::gcd::${a}-${b}`,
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

    if (mode === 1) {
      const pairs: [number, number][] = [
        [4, 6],
        [6, 8],
        [6, 9],
        [8, 12],
        [9, 12],
        [10, 15],
        [4, 10],
      ];
      const [a, b] = rng.pick(pairs);
      const ans = lcm(a, b);
      return {
        signature: `q1_gl::lcm_easy::${a}-${b}`,
        kind: 'input',
        prompt: `Найди наименьшее общее кратное: $$\\text{НОК}(${a};\\; ${b})$$`,
        answer: String(ans),
        placeholder: 'НОК = ...',
        hint: `Проверяй кратные большего числа ($${b}, ${b * 2}, ${b * 3}\\dots$), пока не разделится на $${a}$.`,
        steps: [
          `Кратные $${b}$: $${b}, ${b * 2}, ${b * 3}\\dots$`,
          `Первое, делящееся на $${a}$ — **$${ans}$**.`,
        ],
        skillLabel: 'Нахождение НОК',
      };
    }

    if (mode === 2) {
      // НОД по готовым разложениям
      const e2a = rng.int(1, 3);
      const e3a = rng.int(1, 2);
      const e5a = rng.int(0, 1);
      const e2b = rng.int(1, 2);
      const e3b = rng.int(1, 2);
      const e7b = 1;
      const g2 = Math.min(e2a, e2b);
      const g3 = Math.min(e3a, e3b);
      const ans = Math.pow(2, g2) * Math.pow(3, g3);
      return {
        signature: `q1_gl::gcd_fact::${e2a}${e3a}${e5a}-${e2b}${e3b}`,
        kind: 'input',
        prompt: `Найди $\\text{НОД}(A; B)$ по готовым разложениям: $$A = ${formatPrimePowers(e2a, e3a, e5a)}, \\quad B = ${formatPrimePowers(e2b, e3b, 0, e7b)}$$`,
        answer: String(ans),
        placeholder: 'НОД = ...',
        hint: 'Выпиши общие простые множители с наименьшими показателями и перемножь их.',
        steps: [
          `Общая часть разложений: $${formatPrimePowers(g2, g3, 0)}$.`,
          `$\\text{НОД}(A; B) = ${ans}$.`,
        ],
        skillLabel: 'НОД по разложениям',
      };
    }

    const coprime = rng.pick([
      '8 и 15',
      '9 и 14',
      '10 и 21',
      '14 и 25',
      '15 и 16',
    ]);
    const wrong = rng
      .shuffle(['12 и 18', '14 и 21', '15 и 25', '18 и 24', '9 и 15'])
      .slice(0, 3);
    return {
      signature: `q1_gl::coprime_pick::${coprime}`,
      kind: 'choice',
      prompt: 'Какая пара чисел является **взаимно простой**?',
      options: rng.shuffle([coprime, ...wrong]),
      answer: coprime,
      hint: 'Взаимно простые числа имеют только один общий делитель — $1$ ($\\text{НОД} = 1$).',
      steps: [
        `У пары **${coprime}** нет общих делителей больше $1$.`,
        'У остальных пар есть общий делитель ($2, 3, 5$ или $7$).',
      ],
      skillLabel: 'Взаимно простые числа',
    };
  }

  if (diff === 'standard') {
    const mode = rng.int(0, 3);

    if (mode === 0) {
      const pairs: [number, number][] = [
        [12, 18],
        [14, 21],
        [15, 20],
        [16, 24],
        [18, 24],
        [12, 20],
        [15, 25],
      ];
      const [a, b] = rng.pick(pairs);
      const ans = lcm(a, b);
      return {
        signature: `q1_gl::lcm_med::${a}-${b}`,
        kind: 'input',
        prompt: `Найди наименьшее общее кратное: $$\\text{НОК}(${a};\\; ${b})$$`,
        answer: String(ans),
        placeholder: 'НОК = ...',
        hint: 'Разложи оба числа на простые множители, возьми разложение большего и домножь на недостающие множители второго.',
        steps: [
          `$${a} = ${primeFactorize(a).join(' \\cdot ')}$, $${b} = ${primeFactorize(b).join(' \\cdot ')}$.`,
          `$\\text{НОК}(${a}; ${b}) = ${ans}$.`,
        ],
        skillLabel: 'НОК двух чисел',
      };
    }

    if (mode === 1) {
      // НОК по готовым разложениям
      const e2a = rng.int(1, 2);
      const e3a = 1;
      const e2b = rng.int(1, 2);
      const e3b = rng.int(1, 2);
      const e5b = 1;
      const l2 = Math.max(e2a, e2b);
      const l3 = Math.max(e3a, e3b);
      const ans = Math.pow(2, l2) * Math.pow(3, l3) * 5;
      return {
        signature: `q1_gl::lcm_fact::${e2a}${e3a}-${e2b}${e3b}${e5b}`,
        kind: 'input',
        prompt: `Найди $\\text{НОК}(A; B)$ по разложениям: $$A = ${formatPrimePowers(e2a, e3a, 0)}, \\quad B = ${formatPrimePowers(e2b, e3b, e5b)}$$`,
        answer: String(ans),
        placeholder: 'НОК = ...',
        hint: 'Для НОК бери КАЖДЫЙ встретившийся простой множитель с наибольшей степенью!',
        steps: [
          `Собираем максимальные степени: $${formatPrimePowers(l2, l3, 1)}$.`,
          `$\\text{НОК}(A; B) = ${ans}$.`,
        ],
        skillLabel: 'НОК по разложениям',
      };
    }

    if (mode === 2) {
      const pairs: [number, number][] = [
        [5, 7],
        [7, 9],
        [8, 9],
        [8, 11],
        [7, 10],
        [9, 10],
        [5, 12],
        [7, 12],
      ];
      const [a, b] = rng.pick(pairs);
      const ans = a * b;
      return {
        signature: `q1_gl::coprime_lcm::${a}-${b}`,
        kind: 'input',
        prompt: `Числа **$${a}$** и **$${b}$** — взаимно простые. Найди их **$\\text{НОК}(${a}; ${b})$** устно:`,
        answer: String(ans),
        placeholder: 'НОК = ...',
        hint: 'НОК взаимно простых чисел всегда равно их произведению!',
        steps: [
          `Так как $\\text{НОД}(${a}; ${b}) = 1$, то $\\text{НОК}(${a}; ${b}) = ${a} \\cdot ${b} = ${ans}$.`,
        ],
        skillLabel: 'НОК взаимно простых',
      };
    }

    const g = rng.pick([4, 6, 8, 9, 12]);
    const mults = rng.shuffle([2, 3, 4, 5]).slice(0, 3).sort((x, y) => x - y);
    const [a, b, c] = mults.map((m) => m * g);
    const ans = gcd(gcd(a, b), c);
    return {
      signature: `q1_gl::gcd_three::${a}-${b}-${c}`,
      kind: 'input',
      prompt: `Найди наибольший общий делитель **трёх** чисел: $$\\text{НОД}(${a};\\; ${b};\\; ${c})$$`,
      answer: String(ans),
      placeholder: 'НОД = ...',
      hint: 'Найди наибольшее число, на которое делятся все три числа одновременно.',
      steps: [
        `Все три числа делятся на $${ans}$: $${a / ans}, ${b / ans}, ${c / ans}$ не имеют общего делителя больше $1$.`,
        `$\\text{НОД}(${a}; ${b}; ${c}) = ${ans}$.`,
      ],
      skillLabel: 'НОД трёх чисел',
    };
  }

  // pro (4 механики)
  const mode = rng.int(0, 3);

  if (mode === 0) {
    const [a, b] = rng.pick([
      [12, 18],
      [15, 20],
      [8, 12],
      [10, 15],
      [14, 21],
    ]);
    const ans = lcm(a, b);
    const stories = [
      `Первый автобус возвращается на остановку каждые **$${a}$ мин**, а второй — каждые **$${b}$ мин**. Через сколько минут они снова встретятся на остановке?`,
      `Два спортсмена бегут по кругу стадиона: первый пробегает круг за **$${a}$ с**, а второй — за **$${b}$ с**. Через сколько секунд они снова одновременно окажутся на линии старта?`,
    ];
    return {
      signature: `q1_gl::word_lcm::${a}-${b}`,
      kind: 'input',
      prompt: rng.pick(stories),
      answer: String(ans),
      placeholder: 'Время...',
      hint: `Нужно найти наименьшее число, которое делится и на $${a}$, и на $${b}$ — то есть $\\text{НОК}(${a}; ${b})$.`,
      steps: [
        `Задача сводится к нахождению $\\text{НОК}(${a}; ${b})$.`,
        `$\\text{НОК}(${a}; ${b}) = ${ans}$.`,
      ],
      skillLabel: 'Задача на НОК',
    };
  }

  if (mode === 1) {
    const g = rng.pick([6, 8, 9, 12, 15]);
    const a = g * rng.pick([3, 4]);
    const b = g * 5;
    const ans = gcd(a, b);
    return {
      signature: `q1_gl::word_gcd::${a}-${b}`,
      kind: 'input',
      prompt: `Для праздника купили **$${a}$ яблок** и **$${b}$ конфет**. Какое **наибольшее** число одинаковых подарков можно собрать, использовав всё без остатка?`,
      answer: String(ans),
      placeholder: 'Подарков...',
      hint: `Число подарков должно делить и $${a}$, и $${b}$ — найди $\\text{НОД}(${a}; ${b})$.`,
      steps: [
        `Ищем $\\text{НОД}(${a}; ${b}) = ${ans}$.`,
        `В каждом из $${ans}$ подарков будет по $${a / ans}$ ябл. и $${b / ans}$ конф.`,
      ],
      skillLabel: 'Задача на НОД',
    };
  }

  if (mode === 2) {
    const g = rng.pick([4, 6, 8, 9]);
    const k1 = rng.pick([2, 3]);
    const k2 = k1 === 2 ? rng.pick([3, 5]) : rng.pick([4, 5]);
    const a = g * k1;
    const b = g * k2;
    const prod = a * b;
    const ans = lcm(a, b);
    return {
      signature: `q1_gl::prod_rel::${prod}-${g}`,
      kind: 'input',
      prompt: `Произведение двух чисел равно **$${prod}$**, а их **$\\text{НОД} = ${g}$**. Найди их **$\\text{НОК}$** *(используй свойство $\\text{НОД} \\cdot \\text{НОК} = a \\cdot b$)*:`,
      answer: String(ans),
      placeholder: 'НОК = ...',
      hint: `Раздели произведение чисел ($${prod}$) на их НОД ($${g}$).`,
      steps: [`$\\text{НОК} = ${prod} : ${g} = ${ans}$.`],
      skillLabel: 'Связь НОД и НОК',
    };
  }

  const g = rng.pick([3, 4, 6, 8]);
  const k1 = rng.pick([2, 3]);
  const k2 = k1 === 2 ? rng.pick([3, 5]) : rng.pick([4, 5]);
  const a = g * k1;
  const b = g * k2;
  const L = lcm(a, b);
  return {
    signature: `q1_gl::find_b::${a}-${g}-${L}`,
    kind: 'input',
    prompt: `Первое число равно **$${a}$**. Известно, что $\\text{НОД}(${a}; b) = ${g}$, а $\\text{НОК}(${a}; b) = ${L}$. Найди второе число **$b$**:`,
    answer: String(b),
    placeholder: 'b = ...',
    hint: `Произведение чисел равно $\\text{НОД} \\cdot \\text{НОК} = ${g} \\cdot ${L}$. Раздели это на $${a}$!`,
    steps: [
      `$${a} \\cdot b = ${g} \\cdot ${L} = ${g * L}$.`,
      `$b = ${g * L} : ${a} = ${b}$.`,
    ],
    skillLabel: 'Поиск числа по НОД и НОК',
  };
}

export const Q1_DIVISIBILITY_GENERATORS: Record<string, GeneratorEntry> = {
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
};
import {
  pickKzRoute,
  pickPackItem,
  pickPerson,
  pickRectPlace,
  pickShopItem,
  pickTransport,
  pickTwoPeople,
  pluralRu,
} from './contexts';
import type {
  GeneratedTask,
  GeneratorEntry,
  MathRng,
  TaskDifficulty,
} from './types';

/* ============================================================================
   1. Натуральные числа и нуль
   ============================================================================ */
function genNatural(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    const mode = rng.int(0, 3);

    if (mode === 0) {
      const n = rng.int(12, 95);
      const candidates = [
        {
          label: '0',
          nat: false,
          reason: '$0$ не используют при счёте предметов — это не натуральное число.',
        },
        {
          label: '1',
          nat: true,
          reason: '$1$ — самое маленькое натуральное число.',
        },
        {
          label: String(n),
          nat: true,
          reason: `$${n}$ — целое положительное число для счёта предметов.`,
        },
        {
          label: `${rng.int(1, 8)},5`,
          nat: false,
          reason: 'Десятичные дроби не относятся к натуральным числам.',
        },
        {
          label: `\\frac{${rng.int(1, 3)}}{${rng.pick([4, 5, 7])}}`,
          nat: false,
          reason: 'Обыкновенные дроби не являются натуральными числами.',
        },
      ];
      const item = rng.pick(candidates);
      return {
        signature: `q1_nat::is_natural::${item.label}`,
        kind: 'choice',
        prompt: `Является ли число **$${item.label}$** натуральным?`,
        options: ['Да, натуральное', 'Нет, не натуральное'],
        answer: item.nat ? 'Да, натуральное' : 'Нет, не натуральное',
        hint: 'Натуральные числа — те, которыми считают предметы: $1, 2, 3, 4, \\dots$',
        steps: [item.reason],
        skillLabel: 'Понятие натурального числа',
      };
    }

    if (mode === 1) {
      const n = rng.int(14, 89);
      const wantEven = rng.int(0, 1) === 0;
      const ans = wantEven
        ? n % 2 === 0
          ? n + 2
          : n + 1
        : n % 2 === 1
          ? n + 2
          : n + 1;
      const word = wantEven ? 'чётное' : 'нечётное';
      return {
        signature: `q1_nat::next_parity::${wantEven ? 'e' : 'o'}-${n}`,
        kind: 'input',
        prompt: `Запиши наименьшее **${word}** натуральное число, которое строго больше числа **$${n}$**:`,
        answer: String(ans),
        placeholder: `Например: ${ans}`,
        hint: wantEven
          ? 'Чётные числа оканчиваются на $0, 2, 4, 6$ или $8$.'
          : 'Нечётные числа оканчиваются на $1, 3, 5, 7$ или $9$.',
        steps: [
          `Идём вправо от числа $${n}$: следующее число — $${n + 1}$.`,
          ans === n + 1
            ? `Число $${n + 1}$ уже ${word} — ответ **$${ans}$**.`
            : `Число $${n + 1}$ не подходит по чётности, берём следующее — **$${ans}$**.`,
        ],
        skillLabel: 'Чётные и нечётные числа',
      };
    }

    if (mode === 2) {
      const item = pickPackItem(rng);
      const total = rng.int(24, 159);
      const isEven = total % 2 === 0;
      return {
        signature: `q1_nat::split_two::${total}`,
        kind: 'choice',
        prompt: `Для школы привезли **$${total}$ ${item.genPl}**. Можно ли разделить их на **2 равные части** без остатка?`,
        options: ['Да, разделятся поровну', 'Нет, останется 1 лишний'],
        answer: isEven ? 'Да, разделятся поровну' : 'Нет, останется 1 лишний',
        hint: `Посмотри на последнюю цифру числа $${total}$ — на $2$ делятся только чётные числа.`,
        steps: [
          `Последняя цифра числа $${total}$ — **$${total % 10}$**.`,
          isEven
            ? `Число чётное: $${total} = ${total / 2} + ${total / 2}$ — делится поровну.`
            : `Число нечётное: поровну на $2$ не делится, останется $1$ лишний.`,
        ],
        skillLabel: 'Чётность в задаче',
      };
    }

    // Лишнее число среди 4
    const pickNonNat = rng.int(0, 1) === 0;
    if (pickNonNat) {
      const nats = rng.shuffle([1, 7, 14, 25, 48, 100]).slice(0, 3).map(String);
      const intruder = rng.pick(['0', '2,5', '0,8']);
      return {
        signature: `q1_nat::odd_out_nat::${intruder}-${nats[0]}`,
        kind: 'choice',
        prompt: 'Какое из этих чисел **НЕ является натуральным**?',
        options: rng.shuffle([intruder, ...nats]),
        answer: intruder,
        hint: 'Среди вариантов три натуральных числа и одно ненатуральное ($0$ или дробь).',
        steps: [
          `Числа $${nats.join(', ')}$ — натуральные.`,
          `Число **$${intruder}$** не используется при счёте целых предметов.`,
        ],
        skillLabel: 'Поиск лишнего числа',
      };
    }

    const evens = rng.shuffle([12, 24, 38, 50, 66, 84]).slice(0, 3);
    const odd = rng.pick([17, 29, 43, 55, 71, 93]);
    return {
      signature: `q1_nat::odd_out_par::${odd}-${evens[0]}`,
      kind: 'choice',
      prompt: 'Найди **лишнее** число по чётности (три числа чётные, а одно — нечётное):',
      options: rng.shuffle([odd, ...evens]).map(String),
      answer: String(odd),
      hint: 'Проверь последнюю цифру каждого числа.',
      steps: [
        `Числа $${evens.join(', ')}$ оканчиваются на чётную цифру.`,
        `Число **$${odd}$** оканчивается на $${odd % 10}$ — оно нечётное.`,
      ],
      skillLabel: 'Лишнее по чётности',
    };
  }

  if (diff === 'standard') {
    const mode = rng.int(0, 3);

    if (mode === 0) {
      const a = rng.int(18, 65);
      const gap = rng.int(5, 19);
      const b = a + gap + 1;
      return {
        signature: `q1_nat::between_count::${a}-${b}`,
        kind: 'input',
        prompt: `Сколько натуральных чисел расположено **строго между** числами **$${a}$** и **$${b}$** (не считая сами границы)?`,
        answer: String(gap),
        placeholder: 'Количество...',
        hint: 'Из большего числа вычти меньшее и ещё вычти $1$ (так как границы не входят).',
        steps: [
          `Разность границ: $${b} - ${a} = ${b - a}$.`,
          `Исключаем обе границы: $${b - a} - 1 = ${gap}$.`,
        ],
        skillLabel: 'Натуральный ряд',
      };
    }

    if (mode === 1) {
      const n = rng.int(15, 75);
      const ans = 2 * n;
      return {
        signature: `q1_nat::neighbors_sum::${n}`,
        kind: 'input',
        prompt: `Найди **сумму** двух соседей числа **$${n}$** в натуральном ряду (предыдущего и последующего):`,
        answer: String(ans),
        placeholder: 'Сумма...',
        hint: `Выпиши число перед $${n}$ ($${n - 1}$) и число после $${n}$ ($${n + 1}$) и сложи их.`,
        steps: [
          `Соседи числа $${n}$: это $${n - 1}$ и $${n + 1}$.`,
          `Складываем: $${n - 1} + ${n + 1} = ${ans}$ (всегда равно $2 \\cdot ${n}$).`,
        ],
        skillLabel: 'Соседи в натуральном ряду',
      };
    }

    if (mode === 2) {
      const p = pickPerson(rng);
      const a = rng.int(2, 9);
      const c = rng.int(1, 9);
      const orig = a * 100 + c;
      const shortNum = a * 10 + c;
      const diffVal = orig - shortNum;
      return {
        signature: `q1_nat::drop_zero::${orig}`,
        kind: 'input',
        prompt: `${p.nom} случайно ${p.v('стёр', 'стёрла')} цифру **$0$** в записи числа **$${orig}$** и ${p.v('получил', 'получила')} число **$${shortNum}$**. На сколько **уменьшилось** число?`,
        answer: String(diffVal),
        placeholder: 'На сколько...',
        hint: `Вычти получившееся число $${shortNum}$ из исходного $${orig}$.`,
        steps: [
          `Цифра $0$ держала разряд десятков, без неё сотни превратились в десятки.`,
          `$${orig} - ${shortNum} = ${diffVal}$.`,
        ],
        skillLabel: 'Роль нуля в записи числа',
      };
    }

    // Наименьшее или наибольшее трёхзначное число из 3 разных цифр (включая 0)
    const d1 = rng.int(1, 4);
    const d2 = rng.int(d1 + 1, 9);
    const wantMin = rng.int(0, 1) === 0;
    const digitsShown = rng.shuffle([0, d1, d2]);
    const ans = wantMin ? d1 * 100 + d2 : d2 * 100 + d1 * 10;
    return {
      signature: `q1_nat::build_num::${wantMin ? 'min' : 'max'}-${d1}-${d2}`,
      kind: 'input',
      prompt: `Из цифр **$${digitsShown.join(',\\; ')}$** (используя каждую по одному разу) составь **${wantMin ? 'наименьшее' : 'наибольшее'} трёхзначное** число:`,
      answer: String(ans),
      placeholder: 'Трёхзначное число...',
      hint: wantMin
        ? 'Трёхзначное число не может начинаться с нуля! Поставь первой самую маленькую ненулевую цифру, а затем $0$.'
        : 'Поставь цифры в порядке убывания слева направо.',
      steps: wantMin
        ? [
            `Первая цифра не может быть $0$, поэтому ставим наименьшую из оставшихся — $${d1}$.`,
            `На второе место ставим $0$, на третье — $${d2}$ → **$${ans}$**.`,
          ]
        : [
            `Располагаем цифры от большей к меньшей: $${d2}, ${d1}, 0$.`,
            `Получаем число **$${ans}$**.`,
          ],
      skillLabel: 'Конструирование чисел',
    };
  }

  // pro (4 механики)
  const mode = rng.int(0, 3);

  if (mode === 0) {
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
      signature: `q1_nat::place_digit::${num}-${chosen.name}`,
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

  if (mode === 1) {
    const h = rng.int(2, 8);
    const t = rng.int(2, 7);
    const u1 = rng.int(1, 4);
    const u2 = rng.int(6, 9);
    // h * u1 > h t u2 -> минимальная цифра вместо * это t + 1 (т.к. u1 < u2)
    const ans = t + 1;
    return {
      signature: `q1_nat::missing_star_cmp::${h}-${t}-${u1}-${u2}`,
      kind: 'input',
      prompt: `Какую **наименьшую цифру** можно поставить вместо звёздочки $*$, чтобы неравенство стало верным? $$${h}*${u1} > ${h}${t}${u2}$$`,
      answer: String(ans),
      placeholder: 'Цифра 0–9...',
      hint: `Сотни равны ($${h} = ${h}$), а единицы слева меньше ($${u1} < ${u2}$). Значит, цифра десятков слева должна быть **строго больше** $${t}$!`,
      steps: [
        `Если поставить $* = ${t}$, то $${h}${t}${u1} < ${h}${t}${u2}$ — не подходит.`,
        `Берём следующую цифру $* = ${ans}$: $${h}${ans}${u1} > ${h}${t}${u2}$ — верно!`,
      ],
      skillLabel: 'Поиск пропавшей цифры',
    };
  }

  if (mode === 2) {
    const mid = rng.int(8, 28);
    const sum = 3 * mid;
    const askMax = rng.int(0, 1) === 0;
    const ans = askMax ? mid + 1 : mid - 1;
    return {
      signature: `q1_nat::three_consec::${mid}-${askMax ? 'max' : 'min'}`,
      kind: 'input',
      prompt: `Сумма **трёх последовательных** натуральных чисел равна **$${sum}$**. Найди **${askMax ? 'наибольшее' : 'наименьшее'}** из этих чисел:`,
      answer: String(ans),
      placeholder: 'Число...',
      hint: `Раздели сумму $${sum}$ на $3$ — так ты сразу найдёшь среднее из трёх чисел!`,
      steps: [
        `Среднее из трёх последовательных чисел равно $${sum} : 3 = ${mid}$.`,
        `Значит, это числа $${mid - 1}, ${mid}, ${mid + 1}$. ${askMax ? 'Наибольшее' : 'Наименьшее'} — **$${ans}$**.`,
      ],
      skillLabel: 'Последовательные числа',
    };
  }

  // Количество чисел от a до b включительно (ловушка +1)
  const a = rng.int(12, 48);
  const count = rng.int(10, 26);
  const b = a + count - 1;
  const p = pickPerson(rng);
  return {
    signature: `q1_nat::pages_inclusive::${a}-${b}`,
    kind: 'input',
    prompt: `${p.nom} ${p.v('прочитал', 'прочитала')} в книге все страницы с **$${a}$-й по $${b}$-ю включительно**. Сколько всего страниц ${p.v('прочитал', 'прочитала')} ${p.nom}?`,
    answer: String(count),
    placeholder: 'Страниц...',
    hint: `Осторожно: сама $${a}$-я страница тоже прочитана! Формула: $${b} - ${a} + 1$.`,
    steps: [
      `Если просто вычесть $${b} - ${a} = ${b - a}$, то $${a}$-я страница не учтётся.`,
      `Прибавляем $1$: $${b} - ${a} + 1 = ${count}$ стр.`,
    ],
    skillLabel: 'Счёт границ включительно',
  };
}

/* ============================================================================
   2. Координатный луч. Сравнение. Двойное неравенство
   ============================================================================ */
function genCoordRay(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    const mode = rng.int(0, 3);

    if (mode === 0) {
      const start = rng.int(2, 6);
      const jump = rng.int(2, 5);
      const end = start + jump;
      return {
        signature: `q1_ray::jump_right::${start}-${jump}`,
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
        skillLabel: 'Движение вправо по лучу',
      };
    }

    if (mode === 1) {
      const start = rng.int(6, 11);
      const jump = rng.int(2, start - 1);
      const end = start - jump;
      return {
        signature: `q1_ray::jump_left::${start}-${jump}`,
        kind: 'input',
        prompt: `Точка $B(${start})$ сдвинулась по координатному лучу **влево** на $${jump}$ ед. отрезков. Запиши координату новой точки $C$:`,
        answer: String(end),
        placeholder: 'Координата...',
        hint: 'Движение влево (к нулю) означает вычитание.',
        steps: [
          `Из координаты $${start}$ вычитаем $${jump}$ шагов влево.`,
          `$${start} - ${jump} = ${end}$.`,
        ],
        visual: {
          kind: 'number_line',
          min: 0,
          max: Math.max(10, start + 1),
          points: [{ value: start, label: `B(${start})`, highlight: true }],
        },
        skillLabel: 'Движение влево по лучу',
      };
    }

    if (mode === 2) {
      const vals = rng.shuffle([5, 11, 18, 24, 31, 42, 56, 63]).slice(0, 4);
      const letters = ['A', 'B', 'C', 'D'];
      const pts = vals.map((v, i) => ({ v, label: `${letters[i]}(${v})` }));
      const askRight = rng.int(0, 1) === 0;
      const best = pts.reduce((acc, cur) =>
        askRight ? (cur.v > acc.v ? cur : acc) : cur.v < acc.v ? cur : acc
      );
      return {
        signature: `q1_ray::which_side::${askRight ? 'r' : 'l'}-${vals.join('_')}`,
        kind: 'choice',
        prompt: `Какая из этих точек лежит **${askRight ? 'правее всех' : 'левее всех'}** на координатном луче?`,
        options: pts.map((p) => p.label),
        answer: best.label,
        hint: askRight
          ? 'Правее всех лежит точка с самой большой координатой.'
          : 'Левее всех (ближе к нулю) лежит точка с самой маленькой координатой.',
        steps: [
          `Сравниваем координаты: $${vals.join(', ')}$.`,
          `${askRight ? 'Наибольшая' : 'Наименьшая'} координата у точки **$${best.label}$**.`,
        ],
        skillLabel: 'Расположение на луче',
      };
    }

    // Цена деления
    const scale = rng.pick([2, 3, 4, 5, 10]);
    const stepIdx = rng.int(3, 8);
    const ans = scale * stepIdx;
    return {
      signature: `q1_ray::step_scale::${scale}-${stepIdx}`,
      kind: 'input',
      prompt: `Цена одного деления на координатном луче равна **$${scale}$**. Какую координату имеет **$${stepIdx}$-я** отметка от нуля?`,
      answer: String(ans),
      placeholder: 'Координата...',
      hint: `Умножь цену одного деления ($${scale}$) на номер отметки ($${stepIdx}$).`,
      steps: [`$${scale} \\cdot ${stepIdx} = ${ans}$.`],
      skillLabel: 'Цена деления луча',
    };
  }

  if (diff === 'standard') {
    const mode = rng.int(0, 3);

    if (mode === 0) {
      const a = rng.int(3, 18);
      const dist = rng.int(5, 19);
      const b = a + dist;
      return {
        signature: `q1_ray::segment_dist::${a}-${b}`,
        kind: 'input',
        prompt: `Найди длину отрезка $AB$ (в единичных отрезках), если $A(${a})$ и $B(${b})$:`,
        answer: String(dist),
        placeholder: 'Длина...',
        hint: 'Из большей координаты (правой точки) вычти меньшую (левую точку).',
        steps: [
          `Точка $B(${b})$ лежит правее точки $A(${a})$.`,
          `Длина отрезка: $AB = ${b} - ${a} = ${dist}$.`,
        ],
        skillLabel: 'Расстояние на луче',
      };
    }

    if (mode === 1) {
      const a = rng.int(2, 16);
      const half = rng.int(3, 11);
      const b = a + 2 * half;
      const mid = a + half;
      return {
        signature: `q1_ray::midpoint::${a}-${b}`,
        kind: 'input',
        prompt: `Найди координату **середины** $M$ отрезка $AB$, если $A(${a})$ и $B(${b})$:`,
        answer: String(mid),
        placeholder: 'Координата M...',
        hint: `Сложи координаты концов ($${a} + ${b}$) и раздели пополам!`,
        steps: [
          `Находим полусумму координат: $(${a} + ${b}) : 2 = ${a + b} : 2 = ${mid}$.`,
          `Проверка: от $${a}$ до $${mid}$ ровно $${half}$, и от $${mid}$ до $${b}$ тоже $${half}$.`,
        ],
        skillLabel: 'Середина отрезка',
      };
    }

    if (mode === 2) {
      const x = rng.int(4, 24);
      const k = rng.int(3, 12);
      const end = x + k;
      return {
        signature: `q1_ray::missing_start::${x}-${k}`,
        kind: 'input',
        prompt: `Точку $A(*)$ передвинули по лучу **вправо на $${k}$** ед. отрезков и попали в точку $B(${end})$. Какая координата была у точки $A$ сначала?`,
        answer: String(x),
        placeholder: 'Координата A...',
        hint: `Сделай обратный шаг — вернись от $${end}$ влево на $${k}$.`,
        steps: [`Обратное движение влево: $${end} - ${k} = ${x}$.`],
        skillLabel: 'Обратная задача на луч',
      };
    }

    const a = rng.int(5, 20);
    const count = rng.int(4, 11);
    const b = a + count + 1;
    return {
      signature: `q1_ray::ineq_count::${a}-${b}`,
      kind: 'input',
      prompt: `Сколько **натуральных решений** имеет двойное неравенство $$${a} < x < ${b}$$`,
      answer: String(count),
      placeholder: 'Количество...',
      hint: `Знаки строгие ($<$), поэтому сами числа $${a}$ и $${b}$ не входят.`,
      steps: [
        `Подходят натуральные числа от $${a + 1}$ до $${b - 1}$.`,
        `Их количество: $${b} - ${a} - 1 = ${count}$.`,
      ],
      skillLabel: 'Решения неравенства',
    };
  }

  // pro (4 механики)
  const mode = rng.int(0, 3);

  if (mode === 0) {
    const a = rng.int(3, 12);
    const count = rng.int(3, 4);
    const b = a + count + 1;
    const sols = Array.from({ length: count }, (_, i) => a + 1 + i);
    const sum = sols.reduce((acc, v) => acc + v, 0);

    return {
      signature: `q1_ray::ineq_sum::${a}-${b}`,
      kind: 'input',
      prompt: `Найди **сумму** всех натуральных решений двойного неравенства $${a} < x < ${b}$:`,
      answer: String(sum),
      placeholder: 'Сумма...',
      hint: `Выпиши все натуральные числа строго между $${a}$ и $${b}$ (границы не входят) и сложи их.`,
      steps: [
        `Подходящие натуральные значения $x$: $${sols.join(', ')}$.`,
        `Складываем: $${sols.join(' + ')} = ${sum}$.`,
      ],
      skillLabel: 'Сумма решений неравенства',
    };
  }

  if (mode === 1) {
    const start = rng.int(5, 16);
    const k1 = rng.int(5, 14);
    const k2 = rng.int(3, start + k1 - 2);
    const end = start + k1 - k2;
    return {
      signature: `q1_ray::two_jumps::${start}-${k1}-${k2}`,
      kind: 'input',
      prompt: `Кузнечик сидел в точке $A(${start})$. Сначала он прыгнул **вправо на $${k1}$**, а потом **влево на $${k2}$** делений. В какой координате он оказался?`,
      answer: String(end),
      placeholder: 'Координата...',
      hint: `Прибавь прыжок вправо ($+${k1}$) и вычти прыжок влево ($-${k2}$).`,
      steps: [
        `После первого прыжка: $${start} + ${k1} = ${start + k1}$.`,
        `После второго прыжка: $${start + k1} - ${k2} = ${end}$.`,
      ],
      skillLabel: 'Два шага по лучу',
    };
  }

  if (mode === 2) {
    const a = rng.int(4, 14);
    const b = a + 4;
    const rightList = `${a + 1}, ${a + 2}, ${a + 3}`;
    const wrong1 = `${a}, ${a + 1}, ${a + 2}, ${a + 3}, ${b}`;
    const wrong2 = `${a}, ${a + 1}, ${a + 2}, ${a + 3}`;
    const wrong3 = `${a + 1}, ${a + 2}, ${a + 3}, ${b}`;
    const p = pickPerson(rng);

    return {
      signature: `q1_ray::spot_ineq::${a}-${b}`,
      kind: 'choice',
      prompt: `Четверо ребят выписали все натуральные решения неравенства **$${a} < x < ${b}$**. Выбери **единственно верный** ответ (без ловушки с границами!):`,
      options: rng.shuffle([rightList, wrong1, wrong2, wrong3]),
      answer: rightList,
      hint: `Оба знака строгие ($<$), значит ни $${a}$, ни $${b}$ в ответ входить не могут.`,
      steps: [
        `Границы $${a}$ и $${b}$ не подходят, так как $${a} < ${a}$ и $${b} < ${b}$ неверно.`,
        `Верный список (и ${p.nom} это подтверждает): **$${rightList}$**.`,
      ],
      skillLabel: 'Поймай ошибку в неравенстве',
    };
  }

  // Восстановление второго конца отрезка по середине
  const a = rng.int(2, 14);
  const half = rng.int(4, 12);
  const m = a + half;
  const b = m + half;
  return {
    signature: `q1_ray::sym_point::${a}-${m}`,
    kind: 'input',
    prompt: `Точка $M(${m})$ — **середина** отрезка $AB$. Известно, что $A(${a})$. Найди координату второго конца $B$:`,
    answer: String(b),
    placeholder: 'Координата B...',
    hint: `Найди расстояние от $A(${a})$ до середины $M(${m})$ и отложи столько же вправо от $M$.`,
    steps: [
      `Расстояние $AM = ${m} - ${a} = ${half}$.`,
      `Так как $M$ — середина, то $B$ правее на $${half}$: $${m} + ${half} = ${b}$.`,
    ],
    skillLabel: 'Конец отрезка по середине',
  };
}

/* ============================================================================
   3. Свойства арифметических действий над натуральными числами
   ============================================================================ */
function genProperties(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    const mode = rng.int(0, 3);

    if (mode === 0) {
      const u = rng.int(1, 9);
      const a = rng.int(1, 5) * 10 + u;
      const c = rng.int(1, 4) * 10 + (10 - u);
      const b = rng.int(14, 67);
      const roundSum = a + c;
      const ans = roundSum + b;

      return {
        signature: `q1_prop::group_add::${a}-${b}-${c}`,
        kind: 'input',
        prompt: `Вычисли удобным способом (сгруппируй круглую пару): $$${a} + ${b} + ${c}$$`,
        answer: String(ans),
        placeholder: 'Ответ...',
        hint: `Сначала сложи $${a}$ и $${c}$ — они дают круглое число!`,
        steps: [
          `Переставляем слагаемые: $(${a} + ${c}) + ${b}$.`,
          `$${a} + ${c} = ${roundSum}$.`,
          `$${roundSum} + ${b} = ${ans}$.`,
        ],
        skillLabel: 'Удобная группировка (+)',
      };
    }

    if (mode === 1) {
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
        signature: `q1_prop::group_mul::${p1}-${mid}-${p2}`,
        kind: 'input',
        prompt: `Вычисли рациональным способом: $$${p1} \\cdot ${mid} \\cdot ${p2}$$`,
        answer: String(ans),
        placeholder: 'Ответ...',
        hint: `Умножь сначала $${p1} \\cdot ${p2} = ${prod}$.`,
        steps: [
          `Применяем сочетательное свойство: $(${p1} \\cdot ${p2}) \\cdot ${mid}$.`,
          `$${p1} \\cdot ${p2} = ${prod}$, затем $${prod} \\cdot ${mid} = ${ans}$.`,
        ],
        skillLabel: 'Удобная группировка (·)',
      };
    }

    if (mode === 2) {
      const k = rng.int(3, 9);
      const a = rng.int(4, 12);
      const b = rng.int(3, 11);
      return {
        signature: `q1_prop::missing_star::${k}-${a}-${b}`,
        kind: 'input',
        prompt: `Какое число спрятано под звёздочкой $*$, чтобы равенство было верным? $$${k} \\cdot (${a} + *) = ${k} \\cdot ${a} + ${k} \\cdot ${b}$$`,
        answer: String(b),
        placeholder: '* = ...',
        hint: 'Вспомни распределительное свойство умножения: $k \\cdot (a + b) = k \\cdot a + k \\cdot b$.',
        steps: [
          `При раскрытии скобок множитель $${k}$ умножается на каждое слагаемое.`,
          `Раз во втором произведении стоит $${k} \\cdot ${b}$, то $* = ${b}$.`,
        ],
        skillLabel: 'Распределительный закон (*)',
      };
    }

    const k = rng.int(4, 9);
    const a = rng.int(3, 8);
    const b = rng.int(2, 7);
    const right = `$${k} \\cdot (${a} + ${b}) = ${k} \\cdot ${a} + ${k} \\cdot ${b}$`;
    const wrong1 = `$${k} \\cdot (${a} + ${b}) = ${k} \\cdot ${a} + ${b}$`;
    const wrong2 = `$${k} \\cdot (${a} + ${b}) = ${k} + ${a} \\cdot ${b}$`;
    const wrong3 = `$${k} \\cdot (${a} \\cdot ${b}) = (${k} \\cdot ${a}) + (${k} \\cdot ${b})$`;

    return {
      signature: `q1_prop::true_law::${k}-${a}-${b}`,
      kind: 'choice',
      prompt: 'Выбери **единственно верное** равенство по свойствам арифметических действий:',
      options: rng.shuffle([right, wrong1, wrong2, wrong3]),
      answer: right,
      hint: 'При умножении числа на сумму нужно умножить это число на КАЖДОЕ слагаемое в скобках.',
      steps: [
        `Верная запись распределительного свойства: ${right}.`,
        'В остальных вариантах потерян множитель или перепутаны знаки.',
      ],
      skillLabel: 'Проверка законов действий',
    };
  }

  if (diff === 'standard') {
    const mode = rng.int(0, 3);

    if (mode === 0) {
      const k = rng.int(12, 49);
      const a = rng.int(2, 8);
      const b = 10 - a;
      const ans = k * 10;
      return {
        signature: `q1_prop::dist_add::${k}-${a}`,
        kind: 'input',
        prompt: `Вычисли, вынеся общий множитель за скобки: $$${k} \\cdot ${a} + ${k} \\cdot ${b}$$`,
        answer: String(ans),
        placeholder: 'Ответ...',
        hint: `Вынеси общий множитель $${k}$ за скобки: $${k} \\cdot (${a} + ${b})$.`,
        steps: [
          `Выносим $${k}$: $${k} \\cdot (${a} + ${b}) = ${k} \\cdot 10 = ${ans}$.`,
        ],
        skillLabel: 'Вынесение множителя (+)',
      };
    }

    if (mode === 1) {
      const k = rng.int(14, 65);
      const b = rng.int(13, 39);
      const a = b + 10;
      const ans = k * 10;
      return {
        signature: `q1_prop::dist_sub::${k}-${a}-${b}`,
        kind: 'input',
        prompt: `Вычисли удобным способом: $$${k} \\cdot ${a} - ${k} \\cdot ${b}$$`,
        answer: String(ans),
        placeholder: 'Ответ...',
        hint: `Вынеси $${k}$ за скобки: $${k} \\cdot (${a} - ${b})$.`,
        steps: [
          `Выносим общий множитель: $${k} \\cdot (${a} - ${b}) = ${k} \\cdot 10 = ${ans}$.`,
        ],
        skillLabel: 'Вынесение множителя (−)',
      };
    }

    if (mode === 2) {
      // (a + b) - c где a - c = круглое (20, 30, 40...)
      const c = rng.int(14, 48);
      const roundDiff = rng.pick([20, 30, 40, 50]);
      const a = c + roundDiff;
      const b = rng.int(13, 47);
      const ans = roundDiff + b;
      return {
        signature: `q1_prop::sub_sum::${a}-${b}-${c}`,
        kind: 'input',
        prompt: `Вычисли рациональным способом (вычти из удобного слагаемого): $$(${a} + ${b}) - ${c}$$`,
        answer: String(ans),
        placeholder: 'Ответ...',
        hint: `Удобнее сначала вычесть $${c}$ из $${a}$ ($${a} - ${c} = ${roundDiff}$), а затем прибавить $${b}$.`,
        steps: [
          `Применяем свойство вычитания числа из суммы: $(${a} - ${c}) + ${b}$.`,
          `$${roundDiff} + ${b} = ${ans}$.`,
        ],
        skillLabel: 'Вычитание из суммы',
      };
    }

    const p = pickPerson(rng);
    const shop = pickShopItem(rng);
    const price = rng.pick(shop.prices);
    const n1 = rng.int(3, 7);
    const n2 = 10 - n1;
    const total = price * 10;
    return {
      signature: `q1_prop::shop_dist::${price}-${n1}`,
      kind: 'input',
      prompt: `${p.nom} ${p.v('купил', 'купила')} **$${n1}$ ${pluralRu(n1, shop.one, shop.few, shop.many)}** для себя и ещё **$${n2}$ ${pluralRu(n2, shop.one, shop.few, shop.many)}** для брата по цене **$${price}$ тенге** за штуку. Сколько всего тенге ${p.v('заплатил', 'заплатила')} ${p.nom}?`,
      answer: String(total),
      placeholder: 'тенге...',
      hint: `Сначала сложи количество покупок ($${n1} + ${n2} = 10$), а потом умножь на цену $${price}$ тг!`,
      steps: [
        `По распределительному свойству: $${price} \\cdot (${n1} + ${n2}) = ${price} \\cdot 10$.`,
        `Итого: **$${total}$ тенге**.`,
      ],
      skillLabel: 'Сюжет на группировку (тг)',
    };
  }

  // pro (4 механики)
  const mode = rng.int(0, 3);

  if (mode === 0) {
    const k = rng.int(12, 48);
    const use101 = rng.int(0, 1) === 0;
    const mult = use101 ? 101 : 99;
    const ans = k * mult;
    return {
      signature: `q1_prop::near100::${k}-${mult}`,
      kind: 'input',
      prompt: `Вычисли устно, представив $${mult} = 100 ${use101 ? '+ 1' : '- 1'}$: $$${k} \\cdot ${mult}$$`,
      answer: String(ans),
      placeholder: 'Ответ...',
      hint: use101
        ? `Умножь $${k}$ на $100$ и прибавь $${k}$.`
        : `Умножь $${k}$ на $100$ и вычти $${k}$.`,
      steps: [
        `$${k} \\cdot (100 ${use101 ? '+ 1' : '- 1'}) = ${k * 100} ${use101 ? '+' : '-'} ${k} = ${ans}$.`,
      ],
      skillLabel: 'Устный счёт ×99 / ×101',
    };
  }

  if (mode === 1) {
    const k = rng.int(13, 39);
    const target = rng.pick([10, 20]);
    const c = rng.int(5, 14);
    const a = rng.int(4, target + c - 3);
    const b = target + c - a;
    const ans = k * target;
    return {
      signature: `q1_prop::three_factor::${k}-${a}-${b}-${c}`,
      kind: 'input',
      prompt: `Вычисли, вынеся общий множитель за скобки: $$${k} \\cdot ${a} + ${k} \\cdot ${b} - ${k} \\cdot ${c}$$`,
      answer: String(ans),
      placeholder: 'Ответ...',
      hint: `Вынеси $${k}$ за скобки: $${k} \\cdot (${a} + ${b} - ${c})$.`,
      steps: [
        `$${k} \\cdot (${a} + ${b} - ${c}) = ${k} \\cdot ${target}$.`,
        `$${k} \\cdot ${target} = ${ans}$.`,
      ],
      skillLabel: 'Группировка 3 слагаемых',
    };
  }

  if (mode === 2) {
    const k = rng.int(3, 8);
    const a = rng.int(12, 35);
    const b = rng.int(4, 15);
    const leftBigger = rng.int(0, 1) === 0;
    const leftExpr = leftBigger
      ? `${k} \\cdot (${a} + ${b})`
      : `${k} \\cdot ${a} + ${b}`;
    const rightExpr = leftBigger
      ? `${k} \\cdot ${a} + ${b}`
      : `${k} \\cdot (${a} + ${b})`;
    const sign = leftBigger ? '>' : '<';
    return {
      signature: `q1_prop::cmp_no_calc::${k}-${a}-${b}-${sign}`,
      kind: 'choice',
      prompt: `Сравни выражения **без вычислений**: $$${leftExpr} \\;\\square\\; ${rightExpr}$$`,
      options: ['<', '=', '>'],
      answer: sign,
      hint: `Раскрой скобки в выражении $${k} \\cdot (${a} + ${b}) = ${k} \\cdot ${a} + ${k} \\cdot ${b}$ и сравни вторые слагаемые.`,
      steps: [
        `$${k} \\cdot (${a} + ${b}) = ${k} \\cdot ${a} + ${k} \\cdot ${b}$.`,
        `Так как $${k} \\cdot ${b} > ${b}$, то верный знак — **$${sign}$**.`,
      ],
      skillLabel: 'Сравнение без вычислений',
    };
  }

  // Поймай ошибку при раскрытии скобок: на сколько ошибся?
  const p = pickPerson(rng);
  const k = rng.int(3, 7);
  const a = rng.int(6, 15);
  const b = rng.int(4, 12);
  const errDiff = (k - 1) * b;
  return {
    signature: `q1_prop::spot_err_diff::${k}-${a}-${b}`,
    kind: 'input',
    prompt: `${p.nom} ${p.v('раскрыл', 'раскрыла')} скобки с ошибкой: $${k} \\cdot (${a} + ${b}) = ${k} \\cdot ${a} + ${b}$. На сколько **меньше** правильного получился результат?`,
    answer: String(errDiff),
    placeholder: 'На сколько...',
    hint: `Правильно было умножить $${b}$ на $${k}$ ($${k * b}$), а ${p.nom} ${p.v('оставил', 'оставила')} просто $${b}$. Найди разницу $${k * b} - ${b}$.`,
    steps: [
      `Правильное второе слагаемое: $${k} \\cdot ${b} = ${k * b}$.`,
      `Ошибка составила: $${k * b} - ${b} = ${errDiff}$.`,
    ],
    skillLabel: 'Поймай ошибку в скобках',
  };
}

/* ============================================================================
   4. Числовые и буквенные выражения. Упрощение выражений
   ============================================================================ */
function genExpressions(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    const mode = rng.int(0, 3);

    if (mode === 0) {
      const a = rng.int(2, 7);
      const b = rng.int(4, 20);
      const x = rng.int(2, 9);
      const isAdd = rng.int(0, 1) === 0 || a * x <= b;
      const ans = isAdd ? a * x + b : a * x - b;
      const op = isAdd ? '+' : '-';
      return {
        signature: `q1_expr::eval_linear::${a}-${op}-${b}-${x}`,
        kind: 'input',
        prompt: `Найди значение буквенного выражения $${a}x ${op} ${b}$ при $x = ${x}$:`,
        answer: String(ans),
        placeholder: 'Ответ...',
        hint: `Подставь число $${x}$ вместо буквы $x$: $${a} \\cdot ${x} ${op} ${b}$.`,
        steps: [
          `Подставляем $x = ${x}$: $${a} \\cdot ${x} ${op} ${b}$.`,
          `Сначала умножение: $${a} \\cdot ${x} = ${a * x}$, затем $${a * x} ${op} ${b} = ${ans}$.`,
        ],
        skillLabel: 'Значение выражения',
      };
    }

    if (mode === 1) {
      const a = rng.int(3, 9);
      const b = rng.int(2, 7);
      const right = `$${a + b}x$`;
      const wrong1 = `$${a * b}x$`;
      const wrong2 = `$${a + b}x^2$`;
      const wrong3 = `$${a + b}$`;
      return {
        signature: `q1_expr::combine_choice::${a}-${b}`,
        kind: 'choice',
        prompt: `Упрости буквенное выражение: $$${a}x + ${b}x$$`,
        options: rng.shuffle([right, wrong1, wrong2, wrong3]),
        answer: right,
        hint: 'Складывай только числа перед буквой, а саму букву $x$ оставь без изменений!',
        steps: [`$${a}x + ${b}x = (${a} + ${b})x = ${a + b}x$.`],
        skillLabel: 'Приведение подобных',
      };
    }

    if (mode === 2) {
      const p = pickPerson(rng);
      const shop = pickShopItem(rng);
      const k = rng.int(3, 7);
      const extra = rng.pick([200, 350, 450, 500]);
      const right = `$${k}x + ${extra}$`;
      const wrong1 = `$${k} + x + ${extra}$`;
      const wrong2 = `$${k}(x + ${extra})$`;
      const wrong3 = `$${extra}x + ${k}$`;
      return {
        signature: `q1_expr::write_expr::${k}-${extra}`,
        kind: 'choice',
        prompt: `Одна ${shop.one} стоит **$x$ тенге**. ${p.nom} ${p.v('купил', 'купила')} **$${k}$ ${pluralRu(k, shop.one, shop.few, shop.many)}** и ещё линейку за **$${extra}$ тенге**. Какое выражение задаёт стоимость всей покупки?`,
        options: rng.shuffle([right, wrong1, wrong2, wrong3]),
        answer: right,
        hint: `Умножь цену $x$ на количество $${k}$ и прибавь стоимость линейки $${extra}$.`,
        steps: [
          `Стоимость $${k}$ шт.: $${k}x$ тг.`,
          `Вся покупка с линейкой: **$${k}x + ${extra}$**.`,
        ],
        skillLabel: 'Составление выражения',
      };
    }

    // Числовое выражение со скобками
    const a = rng.int(4, 12);
    const b = rng.int(3, 9);
    const k = rng.int(2, 6);
    const c = rng.int(5, 25);
    const ans = (a + b) * k + c;
    return {
      signature: `q1_expr::order_ops::${a}-${b}-${k}-${c}`,
      kind: 'input',
      prompt: `Найди значение числового выражения: $$(${a} + ${b}) \\cdot ${k} + ${c}$$`,
      answer: String(ans),
      placeholder: 'Ответ...',
      hint: 'Сначала действие в скобках, потом умножение, и в конце сложение.',
      steps: [
        `Скобки: $${a} + ${b} = ${a + b}$.`,
        `Умножение: $${a + b} \\cdot ${k} = ${(a + b) * k}$.`,
        `Сложение: ${(a + b) * k} + ${c} = ${ans}$.`,
      ],
      skillLabel: 'Порядок действий',
    };
  }

  if (diff === 'standard') {
    const mode = rng.int(0, 3);

    if (mode === 0) {
      const a = rng.int(3, 9);
      const b = rng.int(2, 8);
      const x = rng.int(3, 12);
      const coeff = a + b;
      const ans = coeff * x;
      return {
        signature: `q1_expr::simp_eval::${a}-${b}-${x}`,
        kind: 'input',
        prompt: `Упрости выражение $${a}x + ${b}x$ и найди его значение при $x = ${x}$:`,
        answer: String(ans),
        placeholder: 'Ответ...',
        hint: `Сложи коэффициенты: $(${a} + ${b})x = ${coeff}x$, затем подставь $x = ${x}$.`,
        steps: [
          `Приводим подобные: $${a}x + ${b}x = ${coeff}x$.`,
          `Подставляем $x = ${x}$: $${coeff} \\cdot ${x} = ${ans}$.`,
        ],
        skillLabel: 'Упрощение и подстановка',
      };
    }

    if (mode === 1) {
      const a = rng.int(3, 11);
      const b = rng.int(2, 9);
      const total = a + b;
      return {
        signature: `q1_expr::missing_coeff::${a}-${b}`,
        kind: 'input',
        prompt: `Какое число спрятано под звёздочкой $*$, если $$* \\cdot x + ${b}x = ${total}x$$`,
        answer: String(a),
        placeholder: '* = ...',
        hint: `Какое число нужно прибавить к $${b}$, чтобы получить $${total}$?`,
        steps: [`$* = ${total} - ${b} = ${a}$.`],
        skillLabel: 'Поиск коэффициента (*)',
      };
    }

    if (mode === 2) {
      const k = rng.int(3, 8);
      const c = rng.int(2, 6);
      const right = `$${k}x + x = ${k + 1}x$`;
      const wrong1 = `$${k}x + x = ${k}x$`;
      const wrong2 = `$${k}x + ${c} = ${k + c}x$`;
      const wrong3 = `$${k}x - x = ${k}$`;
      return {
        signature: `q1_expr::spot_err::${k}-${c}`,
        kind: 'choice',
        prompt: 'Найди **единственно верное** упрощение (осторожно с ловушками!):',
        options: rng.shuffle([right, wrong1, wrong2, wrong3]),
        answer: right,
        hint: 'Помни: перед одинокой буквой $x$ всегда прячется коэффициент $1$ ($x = 1x$), а числа без букв нельзя складывать с $x$!',
        steps: [
          `$${k}x + 1x = ${k + 1}x$ — это верное упрощение.`,
          `В выражении $${k}x + ${c}$ слагаемые не подобные, их сложить нельзя.`,
        ],
        skillLabel: 'Поймай ошибку в упрощении',
      };
    }

    // Выражение с двумя переменными
    const a = rng.int(2, 6);
    const b = rng.int(2, 6);
    const x = rng.int(3, 9);
    const y = rng.int(2, 8);
    const ans = a * x + b * y;
    return {
      signature: `q1_expr::two_vars::${a}-${b}-${x}-${y}`,
      kind: 'input',
      prompt: `Вычисли значение выражения $${a}x + ${b}y$ при $x = ${x}$ и $y = ${y}$:`,
      answer: String(ans),
      placeholder: 'Ответ...',
      hint: `Подставь оба числа: $${a} \\cdot ${x} + ${b} \\cdot ${y}$.`,
      steps: [
        `$${a} \\cdot ${x} = ${a * x}$, $${b} \\cdot ${y} = ${b * y}$.`,
        `Сумма: $${a * x} + ${b * y} = ${ans}$.`,
      ],
      skillLabel: 'Две переменные',
    };
  }

  // pro (4 механики)
  const mode = rng.int(0, 3);

  if (mode === 0) {
    const a = rng.int(2, 5);
    const b = rng.int(2, 7);
    const c = rng.int(2, 6);
    const x = rng.int(2, 8);
    const totalCoeff = a + c;
    const constPart = a * b;
    const ans = totalCoeff * x + constPart;

    return {
      signature: `q1_expr::expand_add::${a}-${b}-${c}-${x}`,
      kind: 'input',
      prompt: `Раскрой скобки, упрости выражение $${a}(x + ${b}) + ${c}x$ и найди его значение при $x = ${x}$:`,
      answer: String(ans),
      placeholder: 'Ответ...',
      hint: `Раскрой скобки: $${a}x + ${constPart} + ${c}x$, затем сложи подобные с $x$.`,
      steps: [
        `Раскрываем скобки: $${a}x + ${constPart} + ${c}x = ${totalCoeff}x + ${constPart}$.`,
        `При $x = ${x}$: $${totalCoeff} \\cdot ${x} + ${constPart} = ${ans}$.`,
      ],
      skillLabel: 'Раскрытие скобок (+)',
    };
  }

  if (mode === 1) {
    const a = rng.int(4, 7);
    const c = rng.int(1, a - 2);
    const b = rng.int(2, 7);
    const x = rng.int(3, 9);
    const diffCoeff = a - c;
    const constPart = a * b;
    const ans = diffCoeff * x + constPart;
    return {
      signature: `q1_expr::expand_sub::${a}-${b}-${c}-${x}`,
      kind: 'input',
      prompt: `Упрости выражение $${a}(x + ${b}) - ${c}x$ и найди его значение при $x = ${x}$:`,
      answer: String(ans),
      placeholder: 'Ответ...',
      hint: `Сначала раскрой скобки ($${a}x + ${constPart}$), затем вычти $${c}x$.`,
      steps: [
        `$${a}x + ${constPart} - ${c}x = ${diffCoeff}x + ${constPart}$.`,
        `При $x = ${x}$: $${diffCoeff} \\cdot ${x} + ${constPart} = ${ans}$.`,
      ],
      skillLabel: 'Раскрытие скобок (−)',
    };
  }

  if (mode === 2) {
    // Математический фокус: x сокращается!
    const a = rng.int(2, 7);
    const b = rng.int(3, 9);
    const bigX = rng.pick([137, 459, 999, 2026]);
    const ans = a * b;
    return {
      signature: `q1_expr::const_trick::${a}-${b}-${bigX}`,
      kind: 'input',
      prompt: `Сначала **упрости** выражение $${a}(x + ${b}) - ${a}x$, а затем найди его значение при $x = ${bigX}$:`,
      answer: String(ans),
      placeholder: 'Ответ...',
      hint: `Не подставляй $${bigX}$ сразу! Раскрой скобки и посмотри, что случится с $${a}x - ${a}x$.`,
      steps: [
        `Раскрываем скобки: $${a}x + ${a * b} - ${a}x$.`,
        `$${a}x - ${a}x = 0$, остаётся просто **$${ans}$** — ответ вообще не зависит от $x$!`,
      ],
      skillLabel: 'Фокус с упрощением',
    };
  }

  const [p1, p2] = pickTwoPeople(rng);
  const k = rng.int(2, 4);
  const extra = rng.int(4, 15);
  const x = rng.int(5, 14);
  const ans = (1 + k) * x + extra;
  return {
    signature: `q1_expr::word_two::${k}-${extra}-${x}`,
    kind: 'input',
    prompt: `У ${p1.gen} было **$x$** наклеек, а у ${p2.gen} — в **$${k}$ раза больше и ещё $${extra}$**. Сколько наклеек у ребят вместе при $x = ${x}$?`,
    answer: String(ans),
    placeholder: 'Наклеек...',
    hint: `Запиши общее выражение: $x + (${k}x + ${extra}) = ${k + 1}x + ${extra}$ и подставь $x = ${x}$.`,
    steps: [
      `Составляем выражение: $x + ${k}x + ${extra} = ${k + 1}x + ${extra}$.`,
      `При $x = ${x}$: $${k + 1} \\cdot ${x} + ${extra} = ${ans}$.`,
    ],
    skillLabel: 'Текстовая задача с буквой',
  };
}

/* ============================================================================
   5. Уравнение. Корень уравнения. Решение уравнений
   ============================================================================ */
function genEquations(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    const mode = rng.int(0, 3);

    if (mode === 0) {
      const subKind = rng.int(0, 2);
      const x = rng.int(5, 34);
      if (subKind === 0) {
        const a = rng.int(11, 45);
        const rhs = x + a;
        return {
          signature: `q1_eq::add::${x}-${a}`,
          kind: 'input',
          prompt: `Реши уравнение: $$x + ${a} = ${rhs}$$`,
          answer: String(x),
          placeholder: 'x = ...',
          hint: `Чтобы найти неизвестное слагаемое, из суммы $${rhs}$ вычти $${a}$.`,
          steps: [`$x = ${rhs} - ${a} = ${x}$.`],
          skillLabel: 'Уравнение на сложение',
        };
      }
      if (subKind === 1) {
        const a = rng.int(9, 36);
        const rhs = rng.int(11, 42);
        const root = rhs + a;
        return {
          signature: `q1_eq::sub_minuend::${root}-${a}`,
          kind: 'input',
          prompt: `Реши уравнение: $$x - ${a} = ${rhs}$$`,
          answer: String(root),
          placeholder: 'x = ...',
          hint: `Чтобы найти уменьшаемое, сложи разность $${rhs}$ и вычитаемое $${a}$.`,
          steps: [`$x = ${rhs} + ${a} = ${root}$.`],
          skillLabel: 'Поиск уменьшаемого',
        };
      }
      // Ловушка: a - x = rhs
      const rhs = rng.int(12, 39);
      const a = rhs + x;
      return {
        signature: `q1_eq::sub_subtrahend::${a}-${x}`,
        kind: 'input',
        prompt: `Реши уравнение (не перепутай действие!): $$${a} - x = ${rhs}$$`,
        answer: String(x),
        placeholder: 'x = ...',
        hint: `Чтобы найти вычитаемое $x$, из уменьшаемого $${a}$ вычти разность $${rhs}$.`,
        steps: [`$x = ${a} - ${rhs} = ${x}$.`],
        skillLabel: 'Поиск вычитаемого',
      };
    }

    if (mode === 1) {
      if (rng.int(0, 1) === 0) {
        const k = rng.int(3, 9);
        const root = rng.int(4, 15);
        const rhs = k * root;
        return {
          signature: `q1_eq::mul::${k}-${root}`,
          kind: 'input',
          prompt: `Реши уравнение: $$${k} \\cdot x = ${rhs}$$`,
          answer: String(root),
          placeholder: 'x = ...',
          hint: `Раздели произведение $${rhs}$ на известный множитель $${k}$.`,
          steps: [`$x = ${rhs} : ${k} = ${root}$.`],
          skillLabel: 'Уравнение на умножение',
        };
      }
      const k = rng.int(3, 9);
      const q = rng.int(4, 14);
      const root = k * q;
      return {
        signature: `q1_eq::div::${k}-${q}`,
        kind: 'input',
        prompt: `Реши уравнение: $$x : ${k} = ${q}$$`,
        answer: String(root),
        placeholder: 'x = ...',
        hint: `Чтобы найти делимое $x$, умножь частное $${q}$ на делитель $${k}$.`,
        steps: [`$x = ${q} \\cdot ${k} = ${root}$.`],
        skillLabel: 'Уравнение на деление',
      };
    }

    if (mode === 2) {
      const k = rng.int(2, 6);
      const trueRoot = rng.int(3, 12);
      const b = rng.int(4, 18);
      const rhs = k * trueRoot + b;
      const isRight = rng.int(0, 1) === 0;
      const cand = isRight ? trueRoot : trueRoot + rng.pick([-2, -1, 1, 2]);
      const checkVal = k * cand + b;
      return {
        signature: `q1_eq::is_root::${k}-${b}-${cand}-${rhs}`,
        kind: 'choice',
        prompt: `Является ли число **$${cand}$** корнем уравнения $${k}x + ${b} = ${rhs}$?`,
        options: ['Да, является', 'Нет, не является'],
        answer: isRight ? 'Да, является' : 'Нет, не является',
        hint: `Подставь $${cand}$ вместо $x$ и проверь, совпадёт ли левая часть с $${rhs}$.`,
        steps: [
          `Подставляем $x = ${cand}$: $${k} \\cdot ${cand} + ${b} = ${checkVal}$.`,
          isRight
            ? `$${checkVal} = ${rhs}$ — равенство верное, значит **да**.`
            : `$${checkVal} \\ne ${rhs}$ — равенство неверное, значит **нет**.`,
        ],
        skillLabel: 'Проверка корня',
      };
    }

    const p = pickPerson(rng);
    const a = rng.int(12, 35);
    const res = rng.int(45, 90);
    const right = `$x + ${a} = ${res}$`;
    const wrong1 = `$x - ${a} = ${res}$`;
    const wrong2 = `$${a} \\cdot x = ${res}$`;
    const wrong3 = `$x + ${res} = ${a}$`;
    return {
      signature: `q1_eq::pick_model::${a}-${res}`,
      kind: 'choice',
      prompt: `${p.nom} ${p.v('задумал', 'задумала')} число $x$, ${p.v('прибавил', 'прибавила')} к нему **$${a}$** и ${p.v('получил', 'получила')} **$${res}$**. Какое уравнение соответствует задаче?`,
      options: rng.shuffle([right, wrong1, wrong2, wrong3]),
      answer: right,
      hint: 'Запиши действия над задуманным числом $x$ по порядку.',
      steps: [`К $x$ прибавили $${a}$ и получили $${res}$ → ${right}.`],
      skillLabel: 'Уравнение по условию',
    };
  }

  if (diff === 'standard') {
    const mode = rng.int(0, 3);

    if (mode === 0) {
      const k = rng.int(2, 7);
      const x = rng.int(4, 16);
      const b = rng.int(5, 25);
      const isAdd = rng.int(0, 1) === 0 || k * x <= b;
      const rhs = isAdd ? k * x + b : k * x - b;
      const op = isAdd ? '+' : '-';
      return {
        signature: `q1_eq::two_step::${k}-${op}-${b}-${x}`,
        kind: 'input',
        prompt: `Реши уравнение в два шага: $$${k}x ${op} ${b} = ${rhs}$$`,
        answer: String(x),
        placeholder: 'x = ...',
        hint: `Сначала найди $${k}x = ${rhs} ${isAdd ? '-' : '+'} ${b}$, а потом раздели на $${k}$.`,
        steps: [
          `Шаг 1: $${k}x = ${rhs} ${isAdd ? '-' : '+'} ${b} = ${k * x}$.`,
          `Шаг 2: $x = ${k * x} : ${k} = ${x}$.`,
        ],
        skillLabel: 'Уравнение в 2 шага',
      };
    }

    if (mode === 1) {
      const a = rng.int(3, 8);
      const b = rng.int(2, 6);
      const x = rng.int(3, 14);
      const coeff = a + b;
      const rhs = coeff * x;
      return {
        signature: `q1_eq::combine_first::${a}-${b}-${x}`,
        kind: 'input',
        prompt: `Сначала упрости левую часть, затем реши уравнение: $$${a}x + ${b}x = ${rhs}$$`,
        answer: String(x),
        placeholder: 'x = ...',
        hint: `Сложи подобные слагаемые: $${a}x + ${b}x = ${coeff}x$, затем раздели $${rhs}$ на $${coeff}$.`,
        steps: [
          `Упрощаем: $${coeff}x = ${rhs}$.`,
          `Делим: $x = ${rhs} : ${coeff} = ${x}$.`,
        ],
        skillLabel: 'Уравнение с подобными',
      };
    }

    if (mode === 2) {
      // Найти параметр a по известному корню x
      const x = rng.int(6, 22);
      const a = rng.int(8, 35);
      const rhs = x + a;
      return {
        signature: `q1_eq::find_param::${x}-${a}`,
        kind: 'input',
        prompt: `Известно, что число **$x = ${x}$** — корень уравнения $x + a = ${rhs}$. Найди значение числа **$a$**:`,
        answer: String(a),
        placeholder: 'a = ...',
        hint: `Подставь $x = ${x}$ в уравнение — получишь $${x} + a = ${rhs}$.`,
        steps: [
          `Подставляем $x = ${x}$: $${x} + a = ${rhs}$.`,
          `Находим $a = ${rhs} - ${x} = ${a}$.`,
        ],
        skillLabel: 'Поиск параметра по корню',
      };
    }

    const p = pickPerson(rng);
    const k = rng.int(2, 6);
    const x = rng.int(4, 15);
    const b = rng.int(5, 20);
    const rhs = k * x + b;
    return {
      signature: `q1_eq::word_guess::${k}-${x}-${b}`,
      kind: 'input',
      prompt: `${p.nom} ${p.v('задумал', 'задумала')} число, ${p.v('умножил', 'умножила')} его на **$${k}$**, ${p.v('прибавил', 'прибавила')} **$${b}$** и ${p.v('получил', 'получила')} **$${rhs}$**. Какое число ${p.v('задумал', 'задумала')} ${p.nom}?`,
      answer: String(x),
      placeholder: 'Задуманное число...',
      hint: `Составь уравнение $${k}x + ${b} = ${rhs}$ и иди с конца обратными действиями.`,
      steps: [
        `Уравнение: $${k}x + ${b} = ${rhs}$.`,
        `$${k}x = ${rhs} - ${b} = ${k * x}$ → $x = ${k * x} : ${k} = ${x}$.`,
      ],
      skillLabel: 'Задача «Угадай число»',
    };
  }

  // pro (4 механики)
  const mode = rng.int(0, 3);

  if (mode === 0) {
    const a = rng.int(2, 6);
    const b = rng.int(3, 12);
    const x = rng.int(3, 14);
    const rhs = a * (x + b);
    return {
      signature: `q1_eq::brackets_mul::${a}-${b}-${x}`,
      kind: 'input',
      prompt: `Реши уравнение со скобками: $$${a} \\cdot (x + ${b}) = ${rhs}$$`,
      answer: String(x),
      placeholder: 'x = ...',
      hint: `Сначала найди всю скобку $(x + ${b})$, разделив $${rhs}$ на $${a}$.`,
      steps: [
        `$x + ${b} = ${rhs} : ${a} = ${x + b}$.`,
        `$x = ${x + b} - ${b} = ${x}$.`,
      ],
      skillLabel: 'Уравнение со скобками',
    };
  }

  if (mode === 1) {
    const x = rng.int(4, 18);
    const a = rng.int(5, 16);
    const c = rng.int(6, 22);
    const m = x + a + c;
    return {
      signature: `q1_eq::brackets_sub::${m}-${a}-${c}`,
      kind: 'input',
      prompt: `Реши уравнение (найди сначала значение скобки!): $$${m} - (x + ${a}) = ${c}$$`,
      answer: String(x),
      placeholder: 'x = ...',
      hint: `Вся скобка $(x + ${a})$ — это вычитаемое: найди её как $${m} - ${c}$.`,
      steps: [
        `Находим скобку: $x + ${a} = ${m} - ${c} = ${x + a}$.`,
        `Находим $x$: $x = ${x + a} - ${a} = ${x}$.`,
      ],
      skillLabel: 'Вычитание скобки',
    };
  }

  if (mode === 2) {
    const [p1, p2] = pickTwoPeople(rng);
    const x = rng.int(6, 22);
    const k = rng.int(2, 5);
    const total = (k + 1) * x;
    return {
      signature: `q1_eq::word_parts::${k}-${x}`,
      kind: 'input',
      prompt: `У ${p1.gen} и ${p2.gen} вместе **$${total}$** значков, причём у ${p2.gen} их в **$${k}$ раза больше**, чем у ${p1.gen}. Сколько значков у ${p1.gen}?`,
      answer: String(x),
      placeholder: 'Значков...',
      hint: `Обозначь количество у ${p1.gen} через $x$, тогда у ${p2.gen} — $${k}x$. Составь уравнение $x + ${k}x = ${total}$.`,
      steps: [
        `Составляем уравнение: $x + ${k}x = ${total}$, то есть $${k + 1}x = ${total}$.`,
        `$x = ${total} : ${k + 1} = ${x}$ значков.`,
      ],
      skillLabel: 'Задача на части (уравнением)',
    };
  }

  // Поймай ошибку в первом шаге решения
  const a = rng.int(40, 85);
  const b = rng.int(12, 32);
  const p = pickPerson(rng);
  const right = `$x = ${a} - ${b}$`;
  const wrong1 = `$x = ${a} + ${b}$`;
  const wrong2 = `$x = ${b} - ${a}$`;
  const wrong3 = `$x = ${a} : ${b}$`;
  return {
    signature: `q1_eq::spot_step::${a}-${b}`,
    kind: 'choice',
    prompt: `${p.nom} решает уравнение **$${a} - x = ${b}$** и ${p.v('написал', 'написала')} $x = ${a} + ${b}$. Каким должен быть **правильный** шаг?`,
    options: rng.shuffle([right, wrong1, wrong2, wrong3]),
    answer: right,
    hint: 'Вспомни правило: неизвестное вычитаемое = уменьшаемое минус разность.',
    steps: [
      `Уменьшаемое — $${a}$, разность — $${b}$, значит $x = ${a} - ${b} = ${a - b}$.`,
    ],
    skillLabel: 'Поймай ошибку в уравнении',
  };
}

/* ============================================================================
   6. Формулы. Решение текстовых задач
   ============================================================================ */
function genFormulas(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    const mode = rng.int(0, 3);

    if (mode === 0) {
      const tr = pickTransport(rng);
      const v = rng.pick(tr.speeds);
      const t = rng.int(2, 6);
      const s = v * t;
      return {
        signature: `q1_form::dist_s::${v}-${t}`,
        kind: 'input',
        prompt: `${tr.nom} движется со скоростью **$${v}$ км/ч** в течение **$${t}$ ч**. Какое расстояние (в км) он ${tr.verbPast}? *(Формула $S = v \\cdot t$)*`,
        answer: String(s),
        placeholder: 'км...',
        hint: 'Умножь скорость $v$ на время $t$.',
        steps: [`$S = v \\cdot t = ${v} \\cdot ${t} = ${s}$ км.`],
        skillLabel: 'Формула пути S = v · t',
      };
    }

    if (mode === 1) {
      const place = pickRectPlace(rng);
      const a = rng.int(6, 18);
      const b = rng.int(4, 14);
      const p = 2 * (a + b);
      return {
        signature: `q1_form::rect_p::${a}-${b}`,
        kind: 'input',
        prompt: `Найди **периметр** прямоугольного ${place.genSg} (в ${place.unit}) со сторонами **$${a}$ ${place.unit}** и **$${b}$ ${place.unit}** *(формула $P = 2(a + b)$)*:`,
        answer: String(p),
        placeholder: `${place.unit}...`,
        hint: `Сложи длину и ширину ($${a} + ${b}$) и умножь сумму на $2$.`,
        steps: [
          `$a + b = ${a} + ${b} = ${a + b}$ ${place.unit}.`,
          `$P = 2 \\cdot ${a + b} = ${p}$ ${place.unit}.`,
        ],
        skillLabel: 'Периметр прямоугольника',
      };
    }

    if (mode === 2) {
      const place = pickRectPlace(rng);
      const a = rng.int(5, 16);
      const b = rng.int(3, 12);
      const s = a * b;
      return {
        signature: `q1_form::rect_s::${a}-${b}`,
        kind: 'input',
        prompt: `Найди **площадь** прямоугольного ${place.genSg} (в $\\text{${place.unit}}^2$) длиной **$${a}$ ${place.unit}** и шириной **$${b}$ ${place.unit}**:`,
        answer: String(s),
        placeholder: `${place.unit}²...`,
        hint: 'Площадь прямоугольника равна произведению сторон: $S = a \\cdot b$.',
        steps: [`$S = ${a} \\cdot ${b} = ${s}$ $\\text{${place.unit}}^2$.`],
        skillLabel: 'Площадь прямоугольника',
      };
    }

    const p = pickPerson(rng);
    const shop = pickShopItem(rng);
    const price = rng.pick(shop.prices);
    const n = rng.int(3, 8);
    const cost = price * n;
    return {
      signature: `q1_form::cost::${price}-${n}`,
      kind: 'input',
      prompt: `${p.nom} ${p.v('купил', 'купила')} **$${n}$ ${pluralRu(n, shop.one, shop.few, shop.many)}** по цене **$${price}$ тенге**. Найди стоимость всей покупки по формуле $C = a \\cdot n$:`,
      answer: String(cost),
      placeholder: 'тенге...',
      hint: `Умножь цену одной штуки ($${price}$) на количество ($${n}$).`,
      steps: [`$C = ${price} \\cdot ${n} = ${cost}$ тенге.`],
      skillLabel: 'Формула стоимости',
    };
  }

  if (diff === 'standard') {
    const mode = rng.int(0, 3);

    if (mode === 0) {
      const tr = pickTransport(rng);
      const v = rng.pick(tr.speeds);
      const t = rng.int(3, 7);
      const s = v * t;
      return {
        signature: `q1_form::find_t::${s}-${v}`,
        kind: 'input',
        prompt: `${tr.nom} ${tr.verbPast} **$${s}$ км** со скоростью **$${v}$ км/ч**. Сколько часов он был в пути?`,
        answer: String(t),
        placeholder: 'часов...',
        hint: 'Из формулы $S = v \\cdot t$ вырази время: $t = S : v$.',
        steps: [`$t = S : v = ${s} : ${v} = ${t}$ ч.`],
        skillLabel: 'Нахождение времени',
      };
    }

    if (mode === 1) {
      const [cityA, cityB] = pickKzRoute(rng);
      const v = rng.pick([55, 60, 65, 70, 75, 80, 85, 90]);
      const t = rng.int(3, 6);
      const s = v * t;
      return {
        signature: `q1_form::find_v::${s}-${t}`,
        kind: 'input',
        prompt: `Расстояние между ${cityA} и ${cityB} в **$${s}$ км** автобус проехал за **$${t}$ ч**. С какой средней скоростью (в км/ч) он ехал?`,
        answer: String(v),
        placeholder: 'км/ч...',
        hint: 'Вырази скорость из формулы пути: $v = S : t$.',
        steps: [`$v = S : t = ${s} : ${t} = ${v}$ км/ч.`],
        skillLabel: 'Нахождение скорости',
      };
    }

    if (mode === 2) {
      const a = rng.int(6, 18);
      const b = rng.int(4, 15);
      const p = 2 * (a + b);
      return {
        signature: `q1_form::side_from_p::${p}-${a}`,
        kind: 'input',
        prompt: `Периметр прямоугольника равен **$${p}$ см**, а его длина — **$${a}$ см**. Найди **ширину** прямоугольника (в см):`,
        answer: String(b),
        placeholder: 'см...',
        hint: `Раздели периметр $${p}$ на $2$ (получишь полупериметр $a + b$), а затем вычти длину $${a}$.`,
        steps: [
          `Полупериметр: $a + b = ${p} : 2 = ${a + b}$ см.`,
          `Ширина: $b = ${a + b} - ${a} = ${b}$ см.`,
        ],
        skillLabel: 'Сторона по периметру',
      };
    }

    const a = rng.int(5, 16);
    const b = rng.int(4, 14);
    const s = a * b;
    return {
      signature: `q1_form::side_from_s::${s}-${a}`,
      kind: 'input',
      prompt: `Площадь прямоугольного участка равна **$${s}$ $\\text{м}^2$**, а его длина — **$${a}$ м**. Чему равна **ширина** участка (в м)?`,
      answer: String(b),
      placeholder: 'м...',
      hint: 'Из формулы $S = a \\cdot b$ вырази ширину: $b = S : a$.',
      steps: [`$b = S : a = ${s} : ${a} = ${b}$ м.`],
      skillLabel: 'Сторона по площади',
    };
  }

  // pro (4 механики)
  const mode = rng.int(0, 3);

  if (mode === 0) {
    const [cityA, cityB] = pickKzRoute(rng);
    const v1 = rng.pick([50, 55, 60, 65, 70]);
    const v2 = rng.pick([45, 50, 60, 75, 80]);
    const t = rng.int(2, 5);
    const s = (v1 + v2) * t;
    return {
      signature: `q1_form::meet_s::${v1}-${v2}-${t}`,
      kind: 'input',
      prompt: `Из двух городов навстречу друг другу одновременно выехали две машины со скоростями **$${v1}$ км/ч** и **$${v2}$ км/ч** и встретились через **$${t}$ ч**. Найди расстояние между ${cityA} и ${cityB} в этой задаче (в км):`,
      answer: String(s),
      placeholder: 'км...',
      hint: `Найди скорость сближения $v_{\\text{сбл}} = ${v1} + ${v2}$ и умножь на время $${t}$.`,
      steps: [
        `Скорость сближения: $${v1} + ${v2} = ${v1 + v2}$ км/ч.`,
        `Расстояние: $${v1 + v2} \\cdot ${t} = ${s}$ км.`,
      ],
      skillLabel: 'Встречное движение (путь)',
    };
  }

  if (mode === 1) {
    const v1 = rng.pick([50, 55, 60, 65]);
    const v2 = rng.pick([45, 55, 60, 70]);
    const t = rng.int(2, 6);
    const s = (v1 + v2) * t;
    return {
      signature: `q1_form::meet_t::${s}-${v1}-${v2}`,
      kind: 'input',
      prompt: `Расстояние между двумя станциями **$${s}$ км**. Навстречу друг другу одновременно вышли два поезда со скоростями **$${v1}$ км/ч** и **$${v2}$ км/ч**. Через сколько часов они встретятся?`,
      answer: String(t),
      placeholder: 'часов...',
      hint: `Сложи скорости поездов ($${v1} + ${v2}$) и раздели всё расстояние $${s}$ на скорость сближения.`,
      steps: [
        `Скорость сближения: $${v1} + ${v2} = ${v1 + v2}$ км/ч.`,
        `Время до встречи: $${s} : ${v1 + v2} = ${t}$ ч.`,
      ],
      skillLabel: 'Время до встречи',
    };
  }

  if (mode === 2) {
    const side = rng.int(4, 15);
    const perim = 4 * side;
    const area = side * side;
    return {
      signature: `q1_form::sq_area_from_p::${perim}`,
      kind: 'input',
      prompt: `Периметр **квадрата** равен **$${perim}$ см**. Найди его **площадь** (в $\\text{см}^2$):`,
      answer: String(area),
      placeholder: 'см²...',
      hint: `Сначала найди сторону квадрата ($a = ${perim} : 4$), а затем возведи её в квадрат ($S = a \\cdot a$).`,
      steps: [
        `Сторона квадрата: $a = ${perim} : 4 = ${side}$ см.`,
        `Площадь: $S = ${side} \\cdot ${side} = ${area}$ $\\text{см}^2$.`,
      ],
      skillLabel: 'Площадь квадрата по периметру',
    };
  }

  // Движение в противоположных направлениях
  const v1 = rng.pick([12, 14, 15, 16, 18]);
  const v2 = rng.pick([10, 12, 13, 15, 17]);
  const t = rng.int(2, 5);
  const dist = (v1 + v2) * t;
  return {
    signature: `q1_form::opposite_dir::${v1}-${v2}-${t}`,
    kind: 'input',
    prompt: `Из одного аула в **противоположных направлениях** одновременно выехали два велосипедиста со скоростями **$${v1}$ км/ч** и **$${v2}$ км/ч**. Какое расстояние (в км) будет между ними через **$${t}$ ч**?`,
    answer: String(dist),
    placeholder: 'км...',
    hint: `При движении в разные стороны скорости складываются (скорость удаления $v_1 + v_2$).`,
    steps: [
      `Скорость удаления: $${v1} + ${v2} = ${v1 + v2}$ км/ч.`,
      `Через $${t}$ ч между ними будет $${v1 + v2} \\cdot ${t} = ${dist}$ км.`,
    ],
    skillLabel: 'Движение в разные стороны',
  };
}

/* ============================================================================
   7. Последовательности из натуральных чисел
   ============================================================================ */
function genSequences(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    const mode = rng.int(0, 3);

    if (mode === 0) {
      const start = rng.int(2, 15);
      const step = rng.int(3, 9);
      const seq = [0, 1, 2, 3].map((i) => start + i * step);
      const ans = start + 4 * step;
      return {
        signature: `q1_seq::add_next::${start}-${step}`,
        kind: 'input',
        prompt: `Найди закономерность и запиши следующее число последовательности: $$${seq.join(',\\; ')},\\; \\dots$$`,
        answer: String(ans),
        placeholder: 'Следующее число...',
        hint: `Посмотри, на сколько каждое следующее число больше предыдущего: $${seq[1]} - ${seq[0]} = ${step}$.`,
        steps: [
          `Каждый шаг прибавляем $${step}$.`,
          `Следующее число: $${seq[3]} + ${step} = ${ans}$.`,
        ],
        skillLabel: 'Возрастающий ряд (+)',
      };
    }

    if (mode === 1) {
      const step = rng.int(3, 9);
      const ans = rng.int(2, 16);
      const seq = [4, 3, 2, 1].map((i) => ans + i * step);
      return {
        signature: `q1_seq::sub_next::${seq[0]}-${step}`,
        kind: 'input',
        prompt: `Запиши следующее число **убывающей** последовательности: $$${seq.join(',\\; ')},\\; \\dots$$`,
        answer: String(ans),
        placeholder: 'Следующее число...',
        hint: `Найди, на сколько уменьшается каждый шаг: $${seq[0]} - ${seq[1]} = ${step}$.`,
        steps: [
          `Каждый шаг вычитаем $${step}$.`,
          `Следующее число: $${seq[3]} - ${step} = ${ans}$.`,
        ],
        skillLabel: 'Убывающий ряд (−)',
      };
    }

    if (mode === 2) {
      const start = rng.int(4, 18);
      const step = rng.int(4, 11);
      const seq = [0, 1, 2, 3, 4].map((i) => start + i * step);
      const ans = seq[2];
      return {
        signature: `q1_seq::missing_mid::${start}-${step}`,
        kind: 'input',
        prompt: `Какое число пропущено на месте звёздочки $*$? $$${seq[0]},\\; ${seq[1]},\\; *,\\; ${seq[3]},\\; ${seq[4]}$$`,
        answer: String(ans),
        placeholder: '* = ...',
        hint: `Найди шаг между первыми двумя числами ($${seq[1]} - ${seq[0]} = ${step}$) и прибавь его к $${seq[1]}$.`,
        steps: [
          `Шаг последовательности: $+${step}$.`,
          `$* = ${seq[1]} + ${step} = ${ans}$ (проверка: $${ans} + ${step} = ${seq[3]}$).`,
        ],
        skillLabel: 'Поиск пропуска в ряду',
      };
    }

    const start = rng.int(3, 12);
    const step = rng.int(4, 8);
    const seq = [0, 1, 2, 3].map((i) => start + i * step);
    const right = `Прибавлять ${step}`;
    const wrong1 = `Прибавлять ${step + 1}`;
    const wrong2 = `Умножать на 2`;
    const wrong3 = `Вычитать ${step}`;
    return {
      signature: `q1_seq::pick_rule::${start}-${step}`,
      kind: 'choice',
      prompt: `По какому правилу составлена последовательность **$${seq.join(',\\; ')},\\; \\dots$**?`,
      options: rng.shuffle([right, wrong1, wrong2, wrong3]),
      answer: right,
      hint: `Вычти первое число из второго: $${seq[1]} - ${seq[0]}$.`,
      steps: [`Разность соседних членов постоянна и равна $${step}$ → правило: **${right}**.`],
      skillLabel: 'Определение правила ряда',
    };
  }

  if (diff === 'standard') {
    const mode = rng.int(0, 3);

    if (mode === 0) {
      const start = rng.int(1, 5);
      const q = rng.pick([2, 3]);
      const seq = [0, 1, 2, 3].map((i) => start * Math.pow(q, i));
      const ans = start * Math.pow(q, 4);
      return {
        signature: `q1_seq::mul_next::${start}-${q}`,
        kind: 'input',
        prompt: `Определи правило и найди следующее число ряда: $$${seq.join(',\\; ')},\\; \\dots$$`,
        answer: String(ans),
        placeholder: 'Следующее число...',
        hint: 'Проверь, во сколько раз каждое следующее число больше предыдущего.',
        steps: [
          `Каждое следующее число в $${q}$ раза больше предыдущего.`,
          `$${seq[3]} \\cdot ${q} = ${ans}$.`,
        ],
        skillLabel: 'Умножение в ряду',
      };
    }

    if (mode === 1) {
      const start = rng.int(2, 12);
      const step = rng.int(3, 8);
      const n = rng.int(6, 9);
      const ans = start + (n - 1) * step;
      return {
        signature: `q1_seq::nth_term::${start}-${step}-${n}`,
        kind: 'input',
        prompt: `Первое число ряда равно **$${start}$**, а каждое следующее на **$${step}$ больше** предыдущего. Найди **$${n}$-е** число этого ряда:`,
        answer: String(ans),
        placeholder: 'Число...',
        hint: `От $1$-го до $${n}$-го числа ровно $${n - 1}$ шагов по $+${step}$!`,
        steps: [
          `Количество шагов до $${n}$-го члена: $${n} - 1 = ${n - 1}$.`,
          `Вычисляем: $${start} + ${n - 1} \\cdot ${step} = ${start} + ${(n - 1) * step} = ${ans}$.`,
        ],
        skillLabel: 'Поиск n-го члена ряда',
      };
    }

    if (mode === 2) {
      // Поймай ошибку в ряду (1 испорченное число из 5)
      const start = rng.int(3, 12);
      const step = rng.int(4, 9);
      const seq = [0, 1, 2, 3, 4].map((i) => start + i * step);
      const badIdx = rng.int(1, 3);
      const origVal = seq[badIdx];
      const badVal = origVal + rng.pick([1, 2]);
      const corrupted = seq.map((v, i) => (i === badIdx ? badVal : v));
      const distractors = corrupted.filter((_, i) => i !== badIdx).slice(0, 3);
      return {
        signature: `q1_seq::odd_one::${start}-${step}-${badIdx}`,
        kind: 'choice',
        prompt: `В последовательности допущена **одна ошибка**: $$${corrupted.join(',\\; ')}$$ Какое число здесь лишнее (нарушает правило)?`,
        options: rng.shuffle([badVal, ...distractors]).map(String),
        answer: String(badVal),
        hint: `Посмотри на шаг между большинством соседних чисел (он равен $+${step}$).`,
        steps: [
          `Правильный ряд с шагом $+${step}$: $${seq.join(', ')}$.`,
          `Вместо $${origVal}$ ошибочно записано **$${badVal}$**.`,
        ],
        skillLabel: 'Поймай ошибку в ряду',
      };
    }

    // Деление пополам или на 3
    const q = rng.pick([2, 3]);
    const ans = q === 2 ? rng.int(3, 11) : rng.int(2, 5);
    const seq = [4, 3, 2, 1].map((i) => ans * Math.pow(q, i));
    return {
      signature: `q1_seq::div_next::${ans}-${q}`,
      kind: 'input',
      prompt: `Найди правило убывания и запиши следующее число: $$${seq.join(',\\; ')},\\; \\dots$$`,
      answer: String(ans),
      placeholder: 'Следующее число...',
      hint: `Раздели первое число на второе — во сколько раз числа уменьшаются?`,
      steps: [
        `Каждое следующее число в $${q}$ раза меньше предыдущего (делим на $${q}$).`,
        `$${seq[3]} : ${q} = ${ans}$.`,
      ],
      skillLabel: 'Деление в ряду',
    };
  }

  // pro (4 механики)
  const mode = rng.int(0, 3);

  if (mode === 0) {
    const start = rng.int(1, 8);
    const d0 = rng.int(2, 4);
    const seq = [start];
    for (let i = 0; i < 4; i++) {
      seq.push(seq[seq.length - 1] + d0 + i);
    }
    const nextStep = d0 + 4;
    const ans = seq[seq.length - 1] + nextStep;
    return {
      signature: `q1_seq::grow_step::${start}-${d0}`,
      kind: 'input',
      prompt: `Найди хитрую закономерность и запиши следующее число: $$${seq.join(',\\; ')},\\; \\dots$$`,
      answer: String(ans),
      placeholder: 'Число...',
      hint: `Выпиши разности между соседними числами: $+${d0}, +${d0 + 1}, +${d0 + 2}, +${d0 + 3}\\dots$`,
      steps: [
        `Шаги растут каждый раз на $1$: $+${d0}, +${d0 + 1}, +${d0 + 2}, +${d0 + 3}$.`,
        `Следующий шаг равен $+${nextStep}$: $${seq[4]} + ${nextStep} = ${ans}$.`,
      ],
      skillLabel: 'Растущий шаг',
    };
  }

  if (mode === 1) {
    // Чередующееся правило +a, -b
    const a = rng.int(5, 9);
    const b = rng.int(2, a - 2);
    const t0 = rng.int(4, 15);
    const t1 = t0 + a;
    const t2 = t1 - b;
    const t3 = t2 + a;
    const t4 = t3 - b;
    const ans = t4 + a;
    return {
      signature: `q1_seq::alternating::${t0}-${a}-${b}`,
      kind: 'input',
      prompt: `В этом ряду два действия чередуются. Найди следующее число: $$${t0},\\; ${t1},\\; ${t2},\\; ${t3},\\; ${t4},\\; \\dots$$`,
      answer: String(ans),
      placeholder: 'Число...',
      hint: `Посмотри на шаги по очереди: $+${a}$, затем $-${b}$, снова $+${a}$, $-${b}\\dots$`,
      steps: [
        `Действия чередуются: $+${a}, -${b}, +${a}, -${b}$.`,
        `Следующее действие $+${a}$: $${t4} + ${a} = ${ans}$.`,
      ],
      skillLabel: 'Чередующееся правило',
    };
  }

  if (mode === 2) {
    // Умножь на 2 и прибавь k
    const t0 = rng.int(1, 4);
    const k = rng.int(1, 3);
    const t1 = 2 * t0 + k;
    const t2 = 2 * t1 + k;
    const t3 = 2 * t2 + k;
    const ans = 2 * t3 + k;
    return {
      signature: `q1_seq::double_plus::${t0}-${k}`,
      kind: 'input',
      prompt: `Найди правило (здесь сразу два действия в каждом шаге!) и запиши следующее число: $$${t0},\\; ${t1},\\; ${t2},\\; ${t3},\\; \\dots$$`,
      answer: String(ans),
      placeholder: 'Число...',
      hint: `Попробуй умножить каждое число на $2$ и посмотреть, сколько не хватает до следующего.`,
      steps: [
        `Правило: умножить на $2$ и прибавить $${k}$ ($${t0} \\cdot 2 + ${k} = ${t1}$, $${t1} \\cdot 2 + ${k} = ${t2}$).`,
        `Следующее число: $${t3} \\cdot 2 + ${k} = ${ans}$.`,
      ],
      skillLabel: 'Двойное правило (·2 + k)',
    };
  }

  // Ряд типа Фибоначчи
  const t0 = rng.int(1, 5);
  const t1 = rng.int(2, 6);
  const t2 = t0 + t1;
  const t3 = t1 + t2;
  const t4 = t2 + t3;
  const ans = t3 + t4;
  return {
    signature: `q1_seq::fib_like::${t0}-${t1}`,
    kind: 'input',
    prompt: `Найди закономерность (подсказка: складывай пары соседних чисел!) и запиши следующее число: $$${t0},\\; ${t1},\\; ${t2},\\; ${t3},\\; ${t4},\\; \\dots$$`,
    answer: String(ans),
    placeholder: 'Число...',
    hint: `Каждое число, начиная с третьего, равно сумме двух предыдущих!`,
    steps: [
      `Проверяем: $${t0} + ${t1} = ${t2}$, $${t1} + ${t2} = ${t3}$, $${t2} + ${t3} = ${t4}$.`,
      `Следующее число: $${t3} + ${t4} = ${ans}$.`,
    ],
    skillLabel: 'Ряд сумм (Фибоначчи)',
  };
}

export const Q1_ARITHMETIC_GENERATORS: Record<string, GeneratorEntry> = {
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
};
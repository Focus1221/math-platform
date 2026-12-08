import { gcd } from '@/lib/math/utils';
import { pickDivisibleObject, pickPerson, pluralRu } from './contexts';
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

function formatReducedPlain(n: number, d: number): string {
  const [rn, rd] = reduceFrac(n, d);
  return rd === 1 ? String(rn) : `${rn}/${rd}`;
}

function formatMixedPlain(n: number, d: number): string {
  const [rn, rd] = reduceFrac(n, d);
  if (rd === 1) return String(rn);
  if (rn < rd) return `${rn}/${rd}`;
  return `${Math.floor(rn / rd)} ${rn % rd}/${rd}`;
}

function formatMixedLatex(n: number, d: number): string {
  const [rn, rd] = reduceFrac(n, d);
  if (rd === 1) return String(rn);
  if (rn < rd) return `\\frac{${rn}}{${rd}}`;
  return `${Math.floor(rn / rd)}\\frac{${rn % rd}}{${rd}}`;
}

function buildReducedForms(n: number, d: number): string[] {
  const [rn, rd] = reduceFrac(n, d);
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

function buildAllFracForms(n: number, d: number): string[] {
  const set = new Set<string>(buildReducedForms(n, d));
  if (n % d !== 0) {
    set.add(`${n}/${d}`);
    if (n > d) {
      set.add(`${Math.floor(n / d)} ${n % d}/${d}`);
    }
  }
  return Array.from(set);
}

/* ============================================================================
   15. Обыкновенная дробь. Чтение и запись
   ============================================================================ */
function genFracIntro(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    const mode = rng.int(0, 3);

    if (mode === 0) {
      const d = rng.pick([3, 4, 5, 6, 7, 8, 9, 10]);
      const n = rng.int(1, d - 1);
      return {
        signature: `q1_fi::read_bar::${n}-${d}`,
        kind: 'input',
        prompt: `Какая часть полоски **закрашена**? Запиши ответ обыкновенной дробью (например, \`3/5\`):`,
        answer: `${n}/${d}`,
        acceptedAnswers: buildAllFracForms(n, d),
        placeholder: 'a/b',
        hint: 'В знаменатель (снизу) запиши общее число равных частей, в числитель (сверху) — сколько закрашено.',
        steps: [
          `Всего равных частей: $${d}$ (знаменатель).`,
          `Закрашено: $${n}$ (числитель) → дробь **$\\frac{${n}}{${d}}$**.`,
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

    if (mode === 1) {
      const obj = pickDivisibleObject(rng);
      const d = rng.pick([5, 6, 7, 8, 9, 10, 12]);
      const taken = rng.int(1, d - 1);
      const left = d - taken;
      return {
        signature: `q1_fi::word_left::${taken}-${d}`,
        kind: 'input',
        prompt: `${obj.accSg} разделили на **$${d}$** равных частей и ${obj.actionPastPl} **$${taken}$ ${pluralRu(taken, obj.pieceOne, obj.pieceFew, obj.pieceMany)}**. Какая часть ${obj.genSg} **${obj.verbRemain}**?`,
        answer: `${left}/${d}`,
        acceptedAnswers: buildAllFracForms(left, d),
        placeholder: 'a/b',
        hint: `Сначала найди, сколько частей осталось: $${d} - ${taken}$.`,
        steps: [
          `Осталось частей: $${d} - ${taken} = ${left}$ из $${d}$.`,
          `Это составляет **$\\frac{${left}}{${d}}$** ${obj.genSg}.`,
        ],
        skillLabel: 'Оставшаяся доля',
      };
    }

    if (mode === 2) {
      const d = rng.pick([5, 7, 8, 9, 11, 12]);
      const n = rng.int(2, d - 1);
      const askDen = rng.int(0, 1) === 0;
      const right = askDen
        ? `На сколько равных частей разделили целое (${d})`
        : `Сколько таких равных частей взяли (${n})`;
      const wrong1 = askDen
        ? `Сколько равных частей взяли (${d})`
        : `На сколько равных частей разделили целое (${n})`;
      const wrong2 = `Разность между числителем и знаменателем`;
      const wrong3 = `Сколько целых предметов было изначально`;
      return {
        signature: `q1_fi::meaning::${askDen ? 'den' : 'num'}-${n}-${d}`,
        kind: 'choice',
        prompt: `Что показывает **${askDen ? 'знаменатель' : 'числитель'}** дроби **$\\frac{${n}}{${d}}$**?`,
        options: rng.shuffle([right, wrong1, wrong2, wrong3]),
        answer: right,
        hint: 'Знаменатель (снизу) — на сколько делим, числитель (сверху) — сколько берём.',
        steps: [`В дроби $\\frac{${n}}{${d}}$ ${askDen ? 'знаменатель' : 'числитель'} показывает: ${right.toLowerCase()}.`],
        skillLabel: 'Смысл числителя и знаменателя',
      };
    }

    const d = rng.pick([5, 7, 8, 9, 11, 13]);
    const coprimes = Array.from({ length: d - 1 }, (_, i) => i + 1).filter(
      (x) => gcd(x, d) === 1
    );
    const n = rng.pick(coprimes);
    return {
      signature: `q1_fi::div_to_frac::${n}-${d}`,
      kind: 'input',
      prompt: `Запиши частное **$${n} : ${d}$** в виде обыкновенной дроби:`,
      answer: `${n}/${d}`,
      placeholder: 'a/b',
      hint: 'Черта дроби заменяет знак деления: делимое идёт в числитель, делитель — в знаменатель.',
      steps: [`$${n} : ${d} = \\frac{${n}}{${d}}$.`],
      skillLabel: 'Деление как дробь',
    };
  }

  if (diff === 'standard') {
    const mode = rng.int(0, 3);

    if (mode === 0) {
      const variants = [
        { unit: 'метра', total: 100, val: rng.pick([10, 20, 25, 40, 50, 75]), small: 'см' },
        { unit: 'часа', total: 60, val: rng.pick([10, 15, 20, 30, 45]), small: 'мин' },
        { unit: 'килограмма', total: 1000, val: rng.pick([100, 200, 250, 500, 750]), small: 'г' },
        { unit: 'суток', total: 24, val: rng.pick([3, 4, 6, 8, 12, 18]), small: 'ч' },
      ];
      const v = rng.pick(variants);
      const reduced = formatReducedPlain(v.val, v.total);
      return {
        signature: `q1_fi::unit_part::${v.val}-${v.total}`,
        kind: 'input',
        prompt: `Какую часть **${v.unit}** составляют **$${v.val}$ ${v.small}**? *(Запиши несократимой дробью, напр. \`1/4\`)*`,
        answer: reduced,
        acceptedAnswers: buildAllFracForms(v.val, v.total),
        placeholder: 'a/b',
        hint: `В одном целом ровно $${v.total}$ ${v.small}. Составь дробь $\\frac{${v.val}}{${v.total}}$ и сократи её.`,
        steps: [
          `Составляем дробь: $\\frac{${v.val}}{${v.total}}$.`,
          `Сокращаем на $${gcd(v.val, v.total)}$ → **$${reduced}$**.`,
        ],
        skillLabel: 'Доли величин',
      };
    }

    if (mode === 1) {
      const a = rng.int(3, 9);
      const b = rng.int(4, 11);
      const total = a + b;
      const reduced = formatReducedPlain(a, total);
      return {
        signature: `q1_fi::part_of_group::${a}-${b}`,
        kind: 'input',
        prompt: `В вазе лежат **$${a}$ красных** и **$${b}$ зелёных** яблок. Какую часть **всех** яблок составляют красные?`,
        answer: `${a}/${total}`,
        acceptedAnswers: buildAllFracForms(a, total),
        placeholder: 'a/b',
        hint: `Сначала найди общее количество яблок ($${a} + ${b}$) — именно оно пойдёт в знаменатель!`,
        steps: [
          `Всего яблок: $${a} + ${b} = ${total}$.`,
          `Доля красных: **$\\frac{${a}}{${total}}$**${reduced !== `${a}/${total}` ? ` (или $${reduced}$)` : ''}.`,
        ],
        skillLabel: 'Часть от всей группы',
      };
    }

    if (mode === 2) {
      const d = rng.pick([4, 5, 6, 7, 8, 9]);
      const unit = rng.int(4, 15);
      const total = d * unit;
      const p = pickPerson(rng);
      return {
        signature: `q1_fi::whole_from_unit::${d}-${unit}`,
        kind: 'input',
        prompt: `${p.nom} ${p.v('прочитал', 'прочитала')} **$\\frac{1}{${d}}$** книги — это оказалось **$${unit}$ страниц**. Сколько всего страниц в книге?`,
        answer: String(total),
        placeholder: 'Страниц...',
        hint: `Если одна доля из $${d}$ равна $${unit}$, то вся книга состоит из $${d}$ таких долей!`,
        steps: [`Умножаем одну долю на количество частей: $${unit} \\cdot ${d} = ${total}$ стр.`],
        skillLabel: 'Целое по единичной доле',
      };
    }

    const d = rng.pick([4, 5, 6, 7, 8, 9, 10]);
    const shaded = rng.int(1, d - 1);
    const unshaded = d - shaded;
    return {
      signature: `q1_fi::unshaded_bar::${shaded}-${d}`,
      kind: 'input',
      prompt: `Внимательно к вопросу! Какая часть полоски осталась **НЕ закрашенной** (белой)?`,
      answer: `${unshaded}/${d}`,
      acceptedAnswers: buildAllFracForms(unshaded, d),
      placeholder: 'a/b',
      hint: `Посчитай именно белые клетки (их $${d} - ${shaded}$) и раздели на общее число клеток ($${d}$).`,
      steps: [
        `Всего клеток: $${d}$, закрашено: $${shaded}$, белых: $${d} - ${shaded} = ${unshaded}$.`,
        `Незакрашенная часть: **$\\frac{${unshaded}}{${d}}$**.`,
      ],
      visual: {
        kind: 'fraction_bar',
        numerator: shaded,
        denominator: d,
        label: 'Найди НЕ закрашенную часть',
      },
      skillLabel: 'Дополнение до целого (схема)',
    };
  }

  // pro (4 механики)
  const mode = rng.int(0, 3);

  if (mode === 0) {
    const d = rng.pick([4, 5, 6, 7, 8, 9]);
    const n = rng.int(2, d - 1);
    const unit = rng.int(3, 12);
    const total = d * unit;
    const ans = n * unit;
    const p = pickPerson(rng);
    return {
      signature: `q1_fi::frac_of_qty::${n}-${d}-${total}`,
      kind: 'input',
      prompt: `В книге **$${total}$ страниц**. ${p.nom} ${p.v('прочитал', 'прочитала')} **$\\frac{${n}}{${d}}$** всей книги. Сколько страниц ${p.v('прочитал', 'прочитала')} ${p.nom}?`,
      answer: String(ans),
      placeholder: 'Страниц...',
      hint: `Сначала найди $1$ долю ($${total} : ${d}$), а потом умножь на $${n}$.`,
      steps: [
        `Одна доля $\\frac{1}{${d}}$ равна $${total} : ${d} = ${unit}$ стр.`,
        `Берём $${n}$ долей: $${unit} \\cdot ${n} = ${ans}$ стр.`,
      ],
      skillLabel: 'Нахождение части числа',
    };
  }

  if (mode === 1) {
    const d = rng.pick([7, 8, 9, 10, 12, 15]);
    const a = rng.int(2, d - 2);
    const ans = d - a;
    return {
      signature: `q1_fi::complete_whole::${a}-${d}`,
      kind: 'input',
      prompt: `Какое число нужно поставить вместо $*$, чтобы получилось ровно **$1$ целая**? $$\\frac{${a}}{${d}} + \\frac{*}{${d}} = 1$$`,
      answer: String(ans),
      placeholder: '* = ...',
      hint: `Одна целая равна $\\frac{${d}}{${d}}$. Сколько долей не хватает до $${d}$?`,
      steps: [`$1 = \\frac{${d}}{${d}}$, значит $* = ${d} - ${a} = ${ans}$.`],
      skillLabel: 'Дополнение дроби до 1',
    };
  }

  if (mode === 2) {
    const p = pickPerson(rng);
    const boys = rng.int(7, 13);
    let girls = rng.int(6, 12);
    if (girls === boys) girls = boys - 1;
    const total = boys + girls;
    const right = `$\\frac{${girls}}{${total}}$`;
    const w1 = `$\\frac{${girls}}{${boys}}$`;
    const w2 = `$\\frac{${boys}}{${girls}}$`;
    const w3 = `$\\frac{${boys}}{${total}}$`;
    return {
      signature: `q1_fi::spot_den_err::${boys}-${girls}`,
      kind: 'choice',
      prompt: `В кружке **$${boys}$ мальчиков** и **$${girls}$ девочек**. ${p.nom} ${p.v('написал', 'написала')}, что девочки составляют $\\frac{${girls}}{${boys}}$ кружка, но ошиб${p.v('ся', 'лась')}. Какой ответ **верный**?`,
      options: rng.shuffle([right, w1, w2, w3]),
      answer: right,
      hint: `В знаменателе должно стоять ОБЩЕЕ число ребят ($${boys} + ${girls} = ${total}$), а не число мальчиков!`,
      steps: [
        `Всего в кружке $${boys} + ${girls} = ${total}$ ребят.`,
        `Девочки составляют **$\\frac{${girls}}{${total}}$** кружка.`,
      ],
      skillLabel: 'Поймай ошибку в знаменателе',
    };
  }

  const variants = [
    { label: 'двух часов', total: 120, val: rng.pick([15, 20, 24, 30, 40, 45, 60]), unit: 'мин' },
    { label: 'двух метров', total: 200, val: rng.pick([20, 25, 40, 50, 75, 80]), unit: 'см' },
  ];
  const v = rng.pick(variants);
  const reduced = formatReducedPlain(v.val, v.total);
  return {
    signature: `q1_fi::two_units::${v.val}-${v.total}`,
    kind: 'input',
    prompt: `Какую часть **${v.label}** составляют **$${v.val}$ ${v.unit}**? *(Запиши несократимой дробью)*`,
    answer: reduced,
    acceptedAnswers: buildReducedForms(v.val, v.total),
    placeholder: 'a/b',
    hint: `Переведи ${v.label} в ${v.unit} ($${v.total}$ ${v.unit}), запиши дробь и сократи её.`,
    steps: [
      `В ${v.label} ровно $${v.total}$ ${v.unit}.`,
      `$\\frac{${v.val}}{${v.total}} = ${reduced}$ (сократили на $${gcd(v.val, v.total)}$).`,
    ],
    skillLabel: 'Перевод двойных величин',
  };
}

/* ============================================================================
   16. Основное свойство обыкновенной дроби
   ============================================================================ */
function genFracProperty(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    const mode = rng.int(0, 3);

    if (mode === 0) {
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
        signature: `q1_fp::reduce::${n}-${d}`,
        kind: 'input',
        prompt: `Сократи дробь до несократимой: $$\\frac{${n}}{${d}}$$`,
        answer: `${p}/${q}`,
        placeholder: 'a/b',
        hint: `Раздели и числитель, и знаменатель на их общий делитель $${k}$.`,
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

    if (mode === 1) {
      const q = rng.pick([3, 4, 5, 6, 7, 8, 9]);
      const p = rng.int(1, q - 1);
      const k = rng.int(2, 7);
      const targetDen = q * k;
      const ans = p * k;
      return {
        signature: `q1_fp::find_num::${p}-${q}-${k}`,
        kind: 'input',
        prompt: `Найди число $x$, при котором верно равенство: $$\\frac{${p}}{${q}} = \\frac{x}{${targetDen}}$$`,
        answer: String(ans),
        placeholder: 'x = ...',
        hint: `Во сколько раз увеличился знаменатель ($${targetDen} : ${q} = ${k}$), во столько же раз умножь числитель.`,
        steps: [
          `Дополнительный множитель: $${targetDen} : ${q} = ${k}$.`,
          `$x = ${p} \\cdot ${k} = ${ans}$.`,
        ],
        skillLabel: 'Поиск числителя',
      };
    }

    if (mode === 2) {
      const pairs = [
        [1, 2],
        [2, 3],
        [3, 4],
        [2, 5],
        [3, 5],
        [4, 7],
      ];
      const [p, q] = rng.pick(pairs);
      const k = rng.int(2, 5);
      const right = `$\\frac{${p * k}}{${q * k}}$`;
      const w1 = `$\\frac{${p + k}}{${q + k}}$`;
      const w2 = `$\\frac{${p * k}}{${q}}$`;
      const w3 = `$\\frac{${p}}{${q * k}}$`;
      return {
        signature: `q1_fp::pick_equiv::${p}-${q}-${k}`,
        kind: 'choice',
        prompt: `Какая из этих дробей **равна** дроби **$\\frac{${p}}{${q}}$**?`,
        options: rng.shuffle([right, w1, w2, w3]),
        answer: right,
        hint: 'Числитель и знаменатель нужно **умножить** на одно и то же число (прибавлять нельзя!).',
        steps: [
          `Умножаем верх и низ на $${k}$: $\\frac{${p} \\cdot ${k}}{${q} \\cdot ${k}} = \\frac{${p * k}}{${q * k}}$.`,
        ],
        skillLabel: 'Равные дроби',
      };
    }

    const irred = rng.pick(['3/7', '4/9', '5/12', '7/10', '8/15', '5/8']);
    const reds = rng
      .shuffle(['4/6', '6/9', '8/12', '10/15', '9/12', '6/10', '14/21'])
      .slice(0, 3);
    const fmt = (s: string) => {
      const [a, b] = s.split('/');
      return `$\\frac{${a}}{${b}}$`;
    };
    return {
      signature: `q1_fp::pick_irred::${irred}-${reds[0]}`,
      kind: 'choice',
      prompt: 'Какая из этих дробей является **несократимой** (её уже нельзя сократить)?',
      options: rng.shuffle([irred, ...reds]).map(fmt),
      answer: fmt(irred),
      hint: 'У несократимой дроби числитель и знаменатель — взаимно простые числа ($\\text{НОД} = 1$).',
      steps: [
        `У дроби ${fmt(irred)} числитель и знаменатель не имеют общих делителей больше $1$.`,
      ],
      skillLabel: 'Несократимая дробь',
    };
  }

  if (diff === 'standard') {
    const mode = rng.int(0, 3);

    if (mode === 0) {
      const q = rng.pick([3, 4, 5, 6, 7, 8, 9]);
      const p = rng.int(2, q - 1);
      const k = rng.int(2, 7);
      const ans = q * k;
      return {
        signature: `q1_fp::find_den::${p}-${q}-${k}`,
        kind: 'input',
        prompt: `Найди неизвестный знаменатель $x$: $$\\frac{${p}}{${q}} = \\frac{${p * k}}{x}$$`,
        answer: String(ans),
        placeholder: 'x = ...',
        hint: `Посмотри, во сколько раз увеличился числитель ($${p * k} : ${p} = ${k}$), и умножь знаменатель на то же число.`,
        steps: [
          `Числитель умножили на $${p * k} : ${p} = ${k}$.`,
          `Знаменатель: $x = ${q} \\cdot ${k} = ${ans}$.`,
        ],
        skillLabel: 'Поиск знаменателя',
      };
    }

    if (mode === 1) {
      const [p, q] = rng.pick([
        [1, 2],
        [2, 3],
        [3, 4],
        [2, 5],
        [3, 5],
      ]);
      const good = [2, 3, 4].map((k) => `$\\frac{${p * k}}{${q * k}}$`);
      const bad = `$\\frac{${p + 2}}{${q + 2}}$`;
      return {
        signature: `q1_fp::odd_out_equiv::${p}-${q}`,
        kind: 'choice',
        prompt: `Три дроби равны **$\\frac{${p}}{${q}}$**, а одна — **лишняя**. Найди дробь, которая НЕ равна $\\frac{${p}}{${q}}$:`,
        options: rng.shuffle([bad, ...good]),
        answer: bad,
        hint: 'Сократи каждую дробь — одна не превратится в $\\frac{' + p + '}{' + q + '}$!',
        steps: [
          `В дроби ${bad} к числителю и знаменателю прибавили $2$, а прибавление меняет величину дроби!`,
        ],
        skillLabel: 'Лишняя дробь',
      };
    }

    if (mode === 2) {
      const [p, q] = rng.pick([
        [1, 3],
        [2, 3],
        [3, 4],
        [2, 5],
        [3, 5],
      ]);
      const [k1, k2] = rng.pick<[number, number]>([
        [4, 2],
        [6, 2],
        [6, 3],
        [8, 2],
        [9, 3],
        [4, 3],
        [6, 4],
      ]);
      const n1 = p * k1;
      const d1 = q * k1;
      const d2 = q * k2;
      const ans = p * k2;
      const isDirectDiv = k1 % k2 === 0;
      const directDivisor = k1 / k2;
      return {
        signature: `q1_fp::reduce_then_scale::${n1}-${d1}-${d2}`,
        kind: 'input',
        prompt: `Замени дробь $\\frac{${n1}}{${d1}}$ равной ей дробью со знаменателем **$${d2}$**. Запиши новый **числитель**:`,
        answer: String(ans),
        placeholder: 'Числитель...',
        hint: isDirectDiv
          ? `Раздели числитель и знаменатель дроби $\\frac{${n1}}{${d1}}$ на $${directDivisor}$ (или сначала сократи до $\\frac{${p}}{${q}}$).`
          : `Сначала сократи дробь $\\frac{${n1}}{${d1}}$ на $${k1}$ до $\\frac{${p}}{${q}}$, а затем домножь числитель и знаменатель на $${k2}$.`,
        steps: [
          `Сокращаем: $\\frac{${n1}}{${d1}} = \\frac{${p}}{${q}}$.`,
          `Приводим к знаменателю $${d2}$: $\\frac{${p} \\cdot ${k2}}{${q} \\cdot ${k2}} = \\frac{${ans}}{${d2}}$.`,
        ],
        skillLabel: 'Переход к новому знаменателю',
      };
    }

    const p = pickPerson(rng);
    const a = rng.int(2, 5);
    const b = rng.int(3, 6);
    const k = rng.int(2, 4);
    const right = `Умножать или делить верх и низ на одно и то же число (не ноль)`;
    const w1 = `Прибавлять одно и то же число к числителю и знаменателю`;
    const w2 = `Сокращать слагаемые в сумме $\\frac{${a} + ${b}}{${a}} = ${b}$`;
    const w3 = `Умножать только числитель, не меняя знаменатель`;
    return {
      signature: `q1_fp::rule_trap::${a}-${b}-${k}`,
      kind: 'choice',
      prompt: `${p.nom} хочет получить дробь, равную $\\frac{${a}}{${b}}$. Какое действие **сохраняет** величину дроби?`,
      options: rng.shuffle([right, w1, w2, w3]),
      answer: right,
      hint: 'Вспомни основное свойство дроби!',
      steps: [`Основное свойство дроби разрешает только умножение или деление числителя и знаменателя на одно и то же ненулевое число.`],
      skillLabel: 'Ловушка основного свойства',
    };
  }

  // pro (4 механики)
  const mode = rng.int(0, 3);

  if (mode === 0) {
    // Гарантируем, что дробь действительно сократима (НОД > 1) и не равна 1
    let a = 6;
    let b = 5;
    let c = 10;
    let d = 9;
    for (let attempt = 0; attempt < 24; attempt++) {
      const ca = rng.pick([4, 6, 8, 9, 10, 12, 14, 15]);
      const cb = rng.pick([5, 7, 9, 11, 12, 15]);
      const cc = rng.pick([6, 8, 10, 12, 14, 15, 18]);
      const cd = rng.pick([5, 9, 10, 14, 15, 20]);
      if (gcd(ca * cb, cc * cd) > 1 && ca * cb !== cc * cd) {
        a = ca;
        b = cb;
        c = cc;
        d = cd;
        break;
      }
    }
    const top = a * b;
    const bot = c * d;
    const ans = formatReducedPlain(top, bot);
    return {
      signature: `q1_fp::reduce_prod::${a}-${b}-${c}-${d}`,
      kind: 'input',
      prompt: `Сократи дробь (удобнее сокращать множители до умножения!): $$\\frac{${a} \\cdot ${b}}{${c} \\cdot ${d}}$$`,
      answer: ans,
      acceptedAnswers: buildReducedForms(top, bot),
      placeholder: 'a/b или число',
      hint: 'Найди общие делители у чисел в числителе и знаменателе и раздели на них.',
      steps: [
        `Числитель: $${a} \\cdot ${b} = ${top}$, знаменатель: $${c} \\cdot ${d} = ${bot}$.`,
        `Сокращаем на $\\text{НОД}(${top}, ${bot}) = ${gcd(top, bot)}$ → **$${ans}$**.`,
      ],
      skillLabel: 'Сокращение произведений',
    };
  }

  if (mode === 1) {
    const k = rng.pick([3, 4, 5, 6, 7]);
    const a = rng.int(2, 6);
    const b = rng.int(2, 6);
    const c = rng.int(3, 9);
    const top = k * (a + b);
    const bot = k * c;
    const ans = formatReducedPlain(a + b, c);
    return {
      signature: `q1_fp::reduce_sum_fact::${k}-${a}-${b}-${c}`,
      kind: 'input',
      prompt: `Сократи дробь (сначала вынеси общий множитель в числителе!): $$\\frac{${k} \\cdot ${a} + ${k} \\cdot ${b}}{${k} \\cdot ${c}}$$`,
      answer: ans,
      acceptedAnswers: buildReducedForms(a + b, c),
      placeholder: 'a/b или число',
      hint: `Нельзя сокращать одно слагаемое! Вынеси $${k}$ за скобки: $\\frac{${k} \\cdot (${a} + ${b})}{${k} \\cdot ${c}}$.`,
      steps: [
        `Выносим $${k}$: $\\frac{${k} \\cdot (${a} + ${b})}{${k} \\cdot ${c}} = \\frac{${a + b}}{${c}}$.`,
        `После окончательного сокращения: **$${ans}$** (или $${formatMixedLatex(top, bot)}$).`,
      ],
      skillLabel: 'Вынесение и сокращение',
    };
  }

  if (mode === 2) {
    const q = rng.pick([3, 4, 5, 6, 7]);
    const p = rng.int(2, q - 1);
    const k = rng.int(3, 6);
    const targetNum = p * k;
    const c = rng.int(1, targetNum - 2);
    const x = targetNum - c;
    return {
      signature: `q1_fp::eq_expr::${p}-${q}-${k}-${c}`,
      kind: 'input',
      prompt: `Найди натуральное число $x$, при котором верно равенство: $$\\frac{x + ${c}}{${q * k}} = \\frac{${p}}{${q}}$$`,
      answer: String(x),
      placeholder: 'x = ...',
      hint: `Приведи правую дробь к знаменателю $${q * k}$ (домножь на $${k}$), а затем приравняй числители.`,
      steps: [
        `$\\frac{${p}}{${q}} = \\frac{${p} \\cdot ${k}}{${q} \\cdot ${k}} = \\frac{${targetNum}}{${q * k}}$.`,
        `Приравниваем числители: $x + ${c} = ${targetNum} \\Rightarrow x = ${x}$.`,
      ],
      skillLabel: 'Уравнение на свойство дроби',
    };
  }

  const bigPool: [number, number][] = [
    [36, 48],
    [45, 75],
    [48, 72],
    [36, 84],
    [54, 90],
    [50, 125],
    [42, 70],
    [56, 84],
  ];
  const [n, d] = rng.pick(bigPool);
  const ans = formatReducedPlain(n, d);
  const g = gcd(n, d);
  return {
    signature: `q1_fp::reduce_big::${n}-${d}`,
    kind: 'input',
    prompt: `Сократи крупную дробь до несократимой: $$\\frac{${n}}{${d}}$$`,
    answer: ans,
    placeholder: 'a/b',
    hint: `Сокращай поэтапно (на $2, 3, 5$) или сразу раздели числитель и знаменатель на $\\text{НОД}(${n}; ${d}) = ${g}$.`,
    steps: [
      `Наибольший общий делитель: $\\text{НОД}(${n}; ${d}) = ${g}$.`,
      `$\\frac{${n} : ${g}}{${d} : ${g}} = ${ans}$.`,
    ],
    skillLabel: 'Сокращение больших дробей',
  };
}

/* ============================================================================
   17. Правильные и неправильные обыкновенные дроби
   ============================================================================ */
function genFracProper(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    const mode = rng.int(0, 3);

    if (mode === 0) {
      const d = rng.int(4, 15);
      const roll = rng.int(0, 2);
      const n =
        roll === 0 ? rng.int(1, d - 1) : roll === 1 ? d : rng.int(d + 1, d + 7);
      const proper = n < d;
      return {
        signature: `q1_pr::classify::${n}-${d}`,
        kind: 'choice',
        prompt: `Какой является дробь **$\\frac{${n}}{${d}}$**?`,
        options: ['Правильная (< 1)', 'Неправильная (≥ 1)'],
        answer: proper ? 'Правильная (< 1)' : 'Неправильная (≥ 1)',
        hint: 'Если числитель меньше знаменателя — правильная. Если больше или **равен** — неправильная.',
        steps: [
          `Сравниваем числитель и знаменатель: $${n} ${n < d ? '<' : n === d ? '=' : '>'} ${d}$.`,
          proper ? 'Дробь **правильная**.' : 'Дробь **неправильная**.',
        ],
        skillLabel: 'Виды дробей',
      };
    }

    if (mode === 1) {
      const d = rng.int(4, 14);
      const roll = rng.int(0, 2);
      const n =
        roll === 0 ? rng.int(1, d - 1) : roll === 1 ? d : rng.int(d + 1, d + 6);
      const sign = n < d ? '<' : n === d ? '=' : '>';
      return {
        signature: `q1_pr::cmp_one::${n}-${d}`,
        kind: 'choice',
        prompt: `Сравни дробь с единицей: $$\\frac{${n}}{${d}} \\;\\square\\; 1$$`,
        options: ['<', '=', '>'],
        answer: sign,
        hint: `Представь единицу как $1 = \\frac{${d}}{${d}}$ и сравни числители.`,
        steps: [
          `$1 = \\frac{${d}}{${d}}$, сравниваем $${n}$ и $${d}$.`,
          `Значит, $\\frac{${n}}{${d}} ${sign} 1$.`,
        ],
        skillLabel: 'Сравнение дроби с 1',
      };
    }

    if (mode === 2) {
      const d = rng.int(5, 11);
      const imp = rng.int(0, 1) === 0 ? `$\\frac{${d}}{${d}}$` : `$\\frac{${d + rng.int(1, 5)}}{${d}}$`;
      const props = [
        `$\\frac{${rng.int(1, 3)}}{${d}}$`,
        `$\\frac{${rng.int(2, 4)}}{${d + 2}}$`,
        `$\\frac{${d - 1}}{${d}}$`,
      ];
      return {
        signature: `q1_pr::pick_imp::${d}-${imp}`,
        kind: 'choice',
        prompt: 'Найди среди этих дробей **единственную неправильную** (осторожно со случаем $= 1$!):',
        options: rng.shuffle([imp, ...props]),
        answer: imp,
        hint: 'Неправильная дробь имеет числитель больше ИЛИ равный знаменателю.',
        steps: [`В дроби ${imp} числитель не меньше знаменателя — она неправильная.`],
        skillLabel: 'Поиск неправильной дроби',
      };
    }

    const d = rng.int(4, 12);
    const k = rng.pick([1, 2, 3]);
    const ans = d * k;
    return {
      signature: `q1_pr::equal_nat::${d}-${k}`,
      kind: 'input',
      prompt: `Какое число нужно поставить вместо $x$, чтобы дробь равнялась $${k}$? $$\\frac{x}{${d}} = ${k}$$`,
      answer: String(ans),
      placeholder: 'x = ...',
      hint: `Замени черту дроби делением: $x : ${d} = ${k}$.`,
      steps: [`$x = ${k} \\cdot ${d} = ${ans}$ (проверка: $\\frac{${ans}}{${d}} = ${k}$).`],
      skillLabel: 'Дробь, равная целому',
    };
  }

  if (diff === 'standard') {
    const mode = rng.int(0, 3);

    if (mode === 0) {
      const d = rng.int(5, 19);
      return {
        signature: `q1_pr::max_prop_num::${d}`,
        kind: 'input',
        prompt: `При каком **наибольшем натуральном** $x$ дробь $\\frac{x}{${d}}$ будет **правильной**?`,
        answer: String(d - 1),
        placeholder: 'x = ...',
        hint: `Числитель $x$ должен быть строго меньше знаменателя $${d}$.`,
        steps: [`Условие правильной дроби: $x < ${d}$ → наибольшее $x = ${d - 1}$.`],
        skillLabel: 'Условие правильной дроби',
      };
    }

    if (mode === 1) {
      const d = rng.int(5, 19);
      return {
        signature: `q1_pr::min_imp_num::${d}`,
        kind: 'input',
        prompt: `При каком **наименьшем натуральном** $x$ дробь $\\frac{x}{${d}}$ будет **неправильной**?`,
        answer: String(d),
        placeholder: 'x = ...',
        hint: 'Неправильной дробь становится, когда числитель больше или **равен** знаменателю.',
        steps: [`Условие: $x \\ge ${d}$ → наименьшее значение $x = ${d}$.`],
        skillLabel: 'Условие неправильной дроби',
      };
    }

    if (mode === 2) {
      const n = rng.int(5, 16);
      const wantProp = rng.int(0, 1) === 0;
      const ans = wantProp ? n + 1 : n;
      return {
        signature: `q1_pr::den_cond::${wantProp ? 'p' : 'i'}-${n}`,
        kind: 'input',
        prompt: wantProp
          ? `При каком **наименьшем натуральном** $x$ дробь $\\frac{${n}}{x}$ будет **правильной**?`
          : `При каком **наибольшем натуральном** $x$ дробь $\\frac{${n}}{x}$ будет **неправильной**?`,
        answer: String(ans),
        placeholder: 'x = ...',
        hint: wantProp
          ? `Чтобы дробь $\\frac{${n}}{x}$ была правильной, знаменатель $x$ должен быть строго больше $${n}$.`
          : `Чтобы дробь $\\frac{${n}}{x}$ была неправильной, знаменатель $x$ должен быть не больше $${n}$ ($x \\le ${n}$).`,
        steps: wantProp
          ? [`Условие: $x > ${n}$ → наименьшее натуральное $x = ${n + 1}$.`]
          : [`Условие: $x \\le ${n}$ → наибольшее натуральное $x = ${n}$.`],
        skillLabel: 'Неизвестный знаменатель',
      };
    }

    const d1 = rng.pick([7, 9, 11, 13]);
    const n1 = rng.int(2, d1 - 1);
    const d2 = rng.pick([5, 6, 8, 10]);
    const n2 = rng.int(d2, d2 + 4);
    const propFirst = rng.int(0, 1) === 0;
    const left = propFirst ? `\\frac{${n1}}{${d1}}` : `\\frac{${n2}}{${d2}}`;
    const right = propFirst ? `\\frac{${n2}}{${d2}}` : `\\frac{${n1}}{${d1}}`;
    const sign = propFirst ? '<' : '>';
    return {
      signature: `q1_pr::cmp_fast::${n1}-${d1}-${n2}-${d2}-${sign}`,
      kind: 'choice',
      prompt: `Сравни дроби **без общего знаменателя** (сравни каждую с $1$!): $$${left} \\;\\square\\; ${right}$$`,
      options: ['<', '=', '>'],
      answer: sign,
      hint: 'Любая правильная дробь меньше $1$, а любая неправильная — больше или равна $1$!',
      steps: [
        `Дробь $\\frac{${n1}}{${d1}}$ правильная ($< 1$), а $\\frac{${n2}}{${d2}}$ неправильная ($\\ge 1$).`,
        `Поэтому верный знак — **$${sign}$**.`,
      ],
      skillLabel: 'Быстрое сравнение через 1',
    };
  }

  // pro (4 механики)
  const mode = rng.int(0, 3);

  if (mode === 0) {
    const a = rng.int(2, 6);
    const count = rng.int(3, 8);
    const d = a + count + 1;
    return {
      signature: `q1_pr::count_expr::${a}-${d}`,
      kind: 'input',
      prompt: `Сколько существует натуральных значений $x$, при которых дробь $\\frac{x + ${a}}{${d}}$ является **правильной**?`,
      answer: String(count),
      placeholder: 'Количество...',
      hint: `Реши неравенство $x + ${a} < ${d}$ для натуральных $x$.`,
      steps: [
        `Условие: $x + ${a} < ${d} \\Rightarrow x < ${d - a}$.`,
        `Подходят $x = 1, 2, \\dots, ${count}$ — всего **$${count}$**.`,
      ],
      skillLabel: 'Неравенства с дробями',
    };
  }

  if (mode === 1) {
    const a = rng.int(5, 16);
    return {
      signature: `q1_pr::dual_cond::${a}`,
      kind: 'input',
      prompt: `Найди единственное натуральное число $x$, при котором дробь $\\frac{x}{${a}}$ — **неправильная**, а дробь $\\frac{x}{${a + 1}}$ — **правильная**:`,
      answer: String(a),
      placeholder: 'x = ...',
      hint: `Первое условие даёт $x \\ge ${a}$, а второе — $x < ${a + 1}$. Какое натуральное число подходит?`,
      steps: [
        `Из первого условия $x \\ge ${a}$, из второго $x < ${a + 1}$.`,
        `Единственное натуральное решение: **$x = ${a}$**.`,
      ],
      skillLabel: 'Двойное условие на дробь',
    };
  }

  if (mode === 2) {
    const n = rng.int(4, 7);
    const vals = Array.from({ length: n }, (_, i) => i + 1);
    const sum = vals.reduce((s, v) => s + v, 0);
    return {
      signature: `q1_pr::sum_den_imp::${n}`,
      kind: 'input',
      prompt: `Найди **сумму всех натуральных** значений $x$, при которых дробь $\\frac{${n}}{x}$ является **неправильной**:`,
      answer: String(sum),
      placeholder: 'Сумма...',
      hint: `Выпиши все натуральные $x \\le ${n}$ и сложи их.`,
      steps: [
        `Подходящие значения $x$: $${vals.join(', ')}$.`,
        `Сумма: $${vals.join(' + ')} = ${sum}$.`,
      ],
      skillLabel: 'Сумма всех значений x',
    };
  }

  const d = rng.int(5, 11);
  const falseStmt = `Дробь $\\frac{${d}}{${d}}$ является правильной, так как она не больше 1`;
  const true1 = `Любая неправильная дробь больше любой правильной дроби`;
  const true2 = `Если знаменатель равен $1$, то любая натуральная дробь $\\frac{a}{1}$ — неправильная`;
  const true3 = `Правильная дробь всегда строго меньше единицы`;
  return {
    signature: `q1_pr::spot_false::${d}`,
    kind: 'choice',
    prompt: 'Три утверждения верны, а одно — **ошибочное**. Найди ошибку:',
    options: rng.shuffle([falseStmt, true1, true2, true3]),
    answer: falseStmt,
    hint: 'Вспомни, к какому виду относится дробь, равная $1$!',
    steps: [
      `Дробь $\\frac{${d}}{${d}} = 1$ имеет числитель, равный знаменателю, поэтому она **неправильная**!`,
    ],
    skillLabel: 'Поймай ложное утверждение',
  };
}

/* ============================================================================
   18. Смешанные числа
   ============================================================================ */
function genMixedNumbers(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    const mode = rng.int(0, 3);

    if (mode === 0) {
      const d = rng.pick([3, 4, 5, 6, 7, 8, 9]);
      const w = rng.int(1, 5);
      const coprimes = Array.from({ length: d - 1 }, (_, i) => i + 1).filter(
        (r) => gcd(r, d) === 1
      );
      const r = rng.pick(coprimes);
      const n = w * d + r;
      return {
        signature: `q1_mix::imp_to_mix::${n}-${d}`,
        kind: 'input',
        prompt: `Выдели целую часть из неправильной дроби $$\\frac{${n}}{${d}}$$ *(запиши через пробел, напр. \`2 1/3\`)*`,
        answer: `${w} ${r}/${d}`,
        placeholder: 'Например: 2 1/3',
        hint: `Раздели $${n}$ на $${d}$ с остатком: неполное частное — целая часть, остаток — числитель.`,
        steps: [
          `$${n} : ${d} = ${w}$ (остаток $${r}$).`,
          `Ответ: **$${w}\\frac{${r}}{${d}}$** (\`${w} ${r}/${d}\`).`,
        ],
        skillLabel: 'Выделение целой части',
      };
    }

    if (mode === 1) {
      const d = rng.pick([3, 4, 5, 6, 7, 8, 9]);
      const w = rng.int(2, 7);
      const r = rng.int(1, d - 1);
      const top = w * d + r;
      return {
        signature: `q1_mix::mix_to_imp::${w}-${r}-${d}`,
        kind: 'input',
        prompt: `Представь смешанное число $${w}\\frac{${r}}{${d}}$ в виде **неправильной дроби**:`,
        answer: `${top}/${d}`,
        placeholder: 'a/b',
        hint: `Умножь целую часть $${w}$ на знаменатель $${d}$ и прибавь числитель $${r}$.`,
        steps: [
          `Новый числитель: $${w} \\cdot ${d} + ${r} = ${top}$.`,
          `Ответ: **$\\frac{${top}}{${d}}$**.`,
        ],
        skillLabel: 'Перевод в неправильную дробь',
      };
    }

    if (mode === 2) {
      const d = rng.pick([4, 5, 6, 7, 8, 9]);
      const w = rng.int(2, 9);
      const r = rng.int(1, d - 1);
      const n = w * d + r;
      return {
        signature: `q1_mix::whole_only::${n}-${d}`,
        kind: 'input',
        prompt: `Чему равна **целая часть** неправильной дроби $$\\frac{${n}}{${d}}$$ *(введи только одно целое число)*`,
        answer: String(w),
        placeholder: 'Целая часть...',
        hint: `Сколько целых раз число $${d}$ помещается в $${n}$?`,
        steps: [`$${n} = ${w} \\cdot ${d} + ${r}$, значит целая часть равна **$${w}$**.`],
        skillLabel: 'Целая часть дроби',
      };
    }

    const w = rng.int(3, 8);
    const d = rng.pick([3, 4, 5, 6, 7]);
    const right = `$\\frac{${w * d}}{${d}}$`;
    const w1 = `$\\frac{${w * d + 1}}{${d}}$`;
    const w2 = `$\\frac{${w + d}}{${d}}$`;
    const w3 = `$\\frac{${w * (d + 1)}}{${d}}$`;
    return {
      signature: `q1_mix::equal_whole::${w}-${d}`,
      kind: 'choice',
      prompt: `Какая из этих неправильных дробей в точности равна натуральному числу **$${w}$**?`,
      options: rng.shuffle([right, w1, w2, w3]),
      answer: right,
      hint: `Раздели числитель на знаменатель у каждой дроби — должно получиться ровно $${w}$ без остатка.`,
      steps: [`$${w * d} : ${d} = ${w}$, значит верная дробь — ${right}.`],
      skillLabel: 'Дробь, равная целому',
    };
  }

  if (diff === 'standard') {
    const mode = rng.int(0, 3);

    if (mode === 0) {
      const d = rng.pick([3, 4, 5, 6, 7]);
      const w = rng.int(2, 5);
      const coprimes = Array.from({ length: d - 1 }, (_, i) => i + 1).filter(
        (r) => gcd(r, d) === 1
      );
      const r = rng.pick(coprimes);
      const n = w * d + r;
      return {
        signature: `q1_mix::word_div::${n}-${d}`,
        kind: 'input',
        prompt: `Ленту длиной **$${n}$ м** разрезали на **$${d}$ равных кусков**. Какова длина одного куска (в м)? *(Запиши смешанным числом, напр. \`2 1/3\`)*`,
        answer: `${w} ${r}/${d}`,
        acceptedAnswers: [`${n}/${d}`],
        placeholder: 'c a/b',
        hint: `Раздели $${n}$ на $${d}$ и выдели целую часть из дроби $\\frac{${n}}{${d}}$.`,
        steps: [
          `Длина одного куска: $${n} : ${d} = \\frac{${n}}{${d}}$.`,
          `Выделяем целую часть: **$${w}\\frac{${r}}{${d}}$ м**.`,
        ],
        skillLabel: 'Деление с остатком в дробях',
      };
    }

    if (mode === 1) {
      const d = rng.pick([4, 5, 6, 7, 8, 9]);
      const w = rng.int(2, 6);
      const r = rng.int(1, d - 1);
      const top = w * d + r;
      const hideWhole = rng.int(0, 1) === 0;
      return {
        signature: `q1_mix::missing_part::${hideWhole ? 'w' : 'r'}-${w}-${r}-${d}`,
        kind: 'input',
        prompt: hideWhole
          ? `Какое число спрятано под звёздочкой $*$? $$*\\frac{${r}}{${d}} = \\frac{${top}}{${d}}$$`
          : `Какое число спрятано под звёздочкой $*$? $$${w}\\frac{*}{${d}} = \\frac{${top}}{${d}}$$`,
        answer: String(hideWhole ? w : r),
        placeholder: '* = ...',
        hint: `Выдели целую часть из $\\frac{${top}}{${d}}$ (раздели $${top}$ на $${d}$ с остатком).`,
        steps: [
          `$\\frac{${top}}{${d}} = ${w}\\frac{${r}}{${d}}$.`,
          `Значит, $* = ${hideWhole ? w : r}$.`,
        ],
        skillLabel: 'Поиск пропуска в смешанном',
      };
    }

    if (mode === 2) {
      const p = pickPerson(rng);
      const d = rng.pick([4, 5, 6, 7, 8]);
      const w = rng.int(2, 5);
      const r = rng.int(1, d - 1);
      const right = `$\\frac{${w * d + r}}{${d}}$`;
      const w1 = `$\\frac{${w + r}}{${d}}$`;
      const w2 = `$\\frac{${w * r + d}}{${d}}$`;
      const w3 = `$\\frac{${w * d}}{${d}}$`;
      return {
        signature: `q1_mix::spot_conv_err::${w}-${r}-${d}`,
        kind: 'choice',
        prompt: `${p.nom} переводит смешанное число **$${w}\\frac{${r}}{${d}}$** в неправильную дробь. Какой из результатов **верный**?`,
        options: rng.shuffle([right, w1, w2, w3]),
        answer: right,
        hint: `Правило: $(${w} \\cdot ${d} + ${r})$ в числитель, знаменатель $${d}$ остаётся прежним.`,
        steps: [
          `Числитель: $${w} \\cdot ${d} + ${r} = ${w * d + r}$ → ответ ${right}.`,
        ],
        skillLabel: 'Поймай ошибку перевода',
      };
    }

    const d = rng.pick([4, 5, 6, 7, 8, 9]);
    const w = rng.int(3, 8);
    const r = rng.int(1, d - 1);
    const ans = d + r;
    return {
      signature: `q1_mix::borrow_prep::${w}-${r}-${d}`,
      kind: 'input',
      prompt: `Представь смешанное число, «разломив» одну целую на доли (найди $*$): $$${w}\\frac{${r}}{${d}} = ${w - 1}\\frac{*}{${d}}$$`,
      answer: String(ans),
      placeholder: '* = ...',
      hint: `Занятая единица равна $\\frac{${d}}{${d}}$ — прибавь её числитель $${d}$ к уже имеющимся $${r}$ долям!`,
      steps: [
        `$${w}\\frac{${r}}{${d}} = ${w - 1} + \\frac{${d}}{${d}} + \\frac{${r}}{${d}} = ${w - 1}\\frac{${d + r}}{${d}}$.`,
        `Ответ: $* = ${ans}$.`,
      ],
      skillLabel: 'Заём единицы (подготовка)',
    };
  }

  // pro (4 механики)
  const mode = rng.int(0, 3);

  if (mode === 0) {
    const d = rng.pick([4, 5, 6, 7, 8, 9, 11]);
    const w = rng.int(3, 9);
    const r = rng.int(1, d - 1);
    const top = w * d + r;
    return {
      signature: `q1_mix::div_eq::${w}-${r}-${d}`,
      kind: 'input',
      prompt: `Найди натуральное число $x$, если $$x : ${d} = ${w}\\frac{${r}}{${d}}$$`,
      answer: String(top),
      placeholder: 'x = ...',
      hint: `Замени деление чертой дроби $\\frac{x}{${d}}$ и переведи смешанное число в неправильную дробь.`,
      steps: [
        `$\\frac{x}{${d}} = \\frac{${w} \\cdot ${d} + ${r}}{${d}} = \\frac{${top}}{${d}}$.`,
        `Значит, $x = ${top}$.`,
      ],
      skillLabel: 'Уравнение со смешанным числом',
    };
  }

  if (mode === 1) {
    const d = rng.pick([4, 5, 6, 7, 8]);
    const w = rng.int(2, 6);
    const r = rng.int(1, d - 1);
    const trueTop = w * d + r;
    const delta = rng.pick([-2, -1, 0, 1, 2]);
    const cmpTop = trueTop + delta;
    const sign = trueTop < cmpTop ? '<' : trueTop > cmpTop ? '>' : '=';
    return {
      signature: `q1_mix::cmp_mix_imp::${w}-${r}-${d}-${cmpTop}`,
      kind: 'choice',
      prompt: `Сравни смешанное число и неправильную дробь: $$${w}\\frac{${r}}{${d}} \\;\\square\\; \\frac{${cmpTop}}{${d}}$$`,
      options: ['<', '=', '>'],
      answer: sign,
      hint: `Переведи $${w}\\frac{${r}}{${d}}$ в неправильную дробь со знаменателем $${d}$ и сравни числители.`,
      steps: [
        `$${w}\\frac{${r}}{${d}} = \\frac{${trueTop}}{${d}}$.`,
        `Сравниваем $${trueTop}$ и $${cmpTop}$ → знак **$${sign}$**.`,
      ],
      skillLabel: 'Сравнение смешанного и дроби',
    };
  }

  if (mode === 2) {
    const d = rng.pick([3, 4, 5, 6]);
    const full = rng.int(3, 8);
    const rem = rng.int(1, d - 1);
    const total = full * d + rem;
    const ans = full + 1;
    return {
      signature: `q1_mix::word_cans::${total}-${d}`,
      kind: 'input',
      prompt: `Нужно разлить **$${total}$ л** мёда в одинаковые банки вместимостью по **$${d}$ л**. Какое **наименьшее количество банок** понадобится, чтобы поместился ВЕСЬ мёд?`,
      answer: String(ans),
      placeholder: 'Банок...',
      hint: `Выдели целую часть из $\\frac{${total}}{${d}}$ — для оставшихся $${rem}$ л понадобится ещё одна банка!`,
      steps: [
        `$\\frac{${total}}{${d}} = ${full}\\frac{${rem}}{${d}}$ банки.`,
        `$${full}$ банок не хватит (останется $${rem}$ л), поэтому нужно минимум **$${ans}$** ${pluralRu(ans, 'банка', 'банки', 'банок')}.`,
      ],
      skillLabel: 'Смешанные числа в жизни',
    };
  }

  const basePairs: [number, number][] = [
    [1, 2],
    [1, 3],
    [2, 3],
    [1, 4],
    [3, 4],
    [2, 5],
  ];
  const [rp, rq] = rng.pick(basePairs);
  const k = rng.pick([2, 3, 4]);
  const w = rng.int(2, 6);
  const d = rq * k;
  const r = rp * k;
  const n = w * d + r;
  return {
    signature: `q1_mix::extract_and_red::${n}-${d}`,
    kind: 'input',
    prompt: `Выдели целую часть и **сократи** дробную часть до несократимой: $$\\frac{${n}}{${d}}$$ *(напр. \`3 1/2\`)*`,
    answer: `${w} ${rp}/${rq}`,
    placeholder: 'c a/b',
    hint: `Сначала выдели целую часть ($${w}\\frac{${r}}{${d}}$), а затем сократи $\\frac{${r}}{${d}}$ на $${k}$.`,
    steps: [
      `Выделяем целую часть: $\\frac{${n}}{${d}} = ${w}\\frac{${r}}{${d}}$.`,
      `Сокращаем дробную часть на $${k}$ → **$${w}\\frac{${rp}}{${rq}}$**.`,
    ],
    skillLabel: 'Целая часть + сокращение',
  };
}

/* ============================================================================
   19. Изображение дробей и смешанных чисел на координатном луче
   ============================================================================ */
function genFracRay(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    const mode = rng.int(0, 3);

    if (mode === 0) {
      const d = rng.pick([4, 5, 6, 8]);
      const n = rng.int(1, d - 1);
      return {
        signature: `q1_fray::tick::${n}-${d}`,
        kind: 'input',
        prompt: `Единичный отрезок на координатном луче разделили на **$${d}$** равных частей. Какую координату имеет **$${n}$-я** отметка от нуля?`,
        answer: `${n}/${d}`,
        acceptedAnswers: buildAllFracForms(n, d),
        placeholder: 'a/b',
        hint: `Цена одного деления равна $\\frac{1}{${d}}$, а $${n}$ таких делений — это $\\frac{${n}}{${d}}$.`,
        steps: [
          `Одно деление = $\\frac{1}{${d}}$.`,
          `Отсчитываем $${n}$ делений от $0$ → **$\\frac{${n}}{${d}}$**.`,
        ],
        visual: {
          kind: 'fraction_bar',
          numerator: n,
          denominator: d,
          label: `Единичный отрезок поделён на ${d} долей`,
        },
        skillLabel: 'Дробь на луче',
      };
    }

    if (mode === 1) {
      const d = rng.pick([5, 6, 7, 8, 9, 10]);
      const a = rng.int(1, d + 4);
      let b = rng.int(1, d + 4);
      if (b === a) b = a + 1;
      const askRight = rng.int(0, 1) === 0;
      const winner = askRight
        ? a > b
          ? `A(${a}/${d})`
          : `B(${b}/${d})`
        : a < b
          ? `A(${a}/${d})`
          : `B(${b}/${d})`;
      return {
        signature: `q1_fray::side::${askRight ? 'r' : 'l'}-${a}-${b}-${d}`,
        kind: 'choice',
        prompt: `Какая из точек лежит **${askRight ? 'правее' : 'левее'}** на координатном луче: $A\\left(\\frac{${a}}{${d}}\\right)$ или $B\\left(\\frac{${b}}{${d}}\\right)$?`,
        options: [`A(${a}/${d})`, `B(${b}/${d})`],
        answer: winner,
        hint: askRight
          ? 'Правее на луче стоит большее число.'
          : 'Левее (ближе к нулю) стоит меньшее число.',
        steps: [
          `Знаменатели одинаковые ($${d}$), сравниваем числители: $${a} ${a > b ? '>' : '<'} ${b}$.`,
          `Ответ: **${winner}**.`,
        ],
        skillLabel: 'Сравнение точек на луче',
      };
    }

    if (mode === 2) {
      const d = rng.pick([3, 4, 5, 6]);
      const w = rng.int(1, 2);
      const r = rng.int(1, d - 1);
      const tick = w * d + r;
      return {
        signature: `q1_fray::past_one::${tick}-${d}`,
        kind: 'input',
        prompt: `Единичный отрезок разбит на **$${d}$** равных долей. Какое число соответствует **$${tick}$-й** отметке от нуля? *(Можно дробью или смешанным числом)*`,
        answer: formatMixedPlain(tick, d),
        acceptedAnswers: buildAllFracForms(tick, d),
        placeholder: `Например: ${w} ${r}/${d}`,
        hint: `Цена одного деления $\\frac{1}{${d}}$, значит $${tick}$ делений — это $\\frac{${tick}}{${d}} = ${w}\\frac{${r}}{${d}}$.`,
        steps: [
          `$${tick}$ долей по $\\frac{1}{${d}}$ дают $\\frac{${tick}}{${d}} = ${formatMixedLatex(tick, d)}$.`,
        ],
        skillLabel: 'Смешанное число на луче',
      };
    }

    const d = rng.pick([3, 4, 5, 6]);
    const w = rng.int(1, 3);
    const r = rng.int(1, d - 1);
    const ticks = w * d + r;
    return {
      signature: `q1_fray::ticks_count::${w}-${r}-${d}`,
      kind: 'input',
      prompt: `Единичный отрезок разбит на **$${d}$** равных долей. Сколько делений от нуля нужно отсчитать, чтобы отметить точку $M\\left(${w}\\frac{${r}}{${d}}\\right)$?`,
      answer: String(ticks),
      placeholder: 'Делений...',
      hint: `Переведи $${w}\\frac{${r}}{${d}}$ в неправильную дробь — её числитель покажет число делений!`,
      steps: [
        `$${w}\\frac{${r}}{${d}} = \\frac{${w} \\cdot ${d} + ${r}}{${d}} = \\frac{${ticks}}{${d}}$.`,
        `Нужно отсчитать **$${ticks}$** делений от $0$.`,
      ],
      skillLabel: 'Отсчёт делений на луче',
    };
  }

  if (diff === 'standard') {
    const mode = rng.int(0, 3);

    if (mode === 0) {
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
        signature: `q1_fray::between_nats::${n}-${d}`,
        kind: 'choice',
        prompt: `Между какими двумя соседними натуральными числами на луче находится точка $M\\left(\\frac{${n}}{${d}}\\right)$?`,
        options,
        answer: correct,
        hint: `Выдели целую часть из неправильной дроби $\\frac{${n}}{${d}}$.`,
        steps: [
          `$\\frac{${n}}{${d}} = ${w}\\frac{${r}}{${d}}$ — это больше $${w}$, но меньше $${w + 1}$.`,
          `Точка лежит между **${correct}**.`,
        ],
        skillLabel: 'Соседние целые на луче',
      };
    }

    if (mode === 1) {
      const d = rng.pick([5, 6, 7, 8, 9]);
      const isRight = rng.int(0, 1) === 0;
      const start = isRight ? rng.int(2, d - 1) : rng.int(4, d + 2);
      const step = isRight ? rng.int(2, d - 1) : rng.int(1, start - 1);
      const end = isRight ? start + step : start - step;
      return {
        signature: `q1_fray::jump::${isRight ? 'r' : 'l'}-${start}-${step}-${d}`,
        kind: 'input',
        prompt: `Точка $A\\left(\\frac{${start}}{${d}}\\right)$ переместилась по лучу **${isRight ? 'вправо' : 'влево'}** на $\\frac{${step}}{${d}}$. Запиши координату новой точки:`,
        answer: formatMixedPlain(end, d),
        acceptedAnswers: buildAllFracForms(end, d),
        placeholder: 'a/b или c a/b',
        hint: `Движение ${isRight ? 'вправо — прибавляем' : 'влево — вычитаем'} числитель $${step}$.`,
        steps: [
          `$\\frac{${start}}{${d}} ${isRight ? '+' : '-'} \\frac{${step}}{${d}} = \\frac{${end}}{${d}}$${formatMixedPlain(end, d) !== `${end}/${d}` ? ` = $${formatMixedLatex(end, d)}$` : ''}.`,
        ],
        skillLabel: 'Сдвиг дроби по лучу',
      };
    }

    if (mode === 2) {
      const d = rng.pick([5, 7, 8, 9, 10, 12]);
      const a = rng.int(1, d - 1);
      const dist = rng.int(2, d);
      const b = a + dist;
      return {
        signature: `q1_fray::dist::${a}-${b}-${d}`,
        kind: 'input',
        prompt: `Найди расстояние (в единичных отрезках) между точками $A\\left(\\frac{${a}}{${d}}\\right)$ и $B\\left(\\frac{${b}}{${d}}\\right)$:`,
        answer: formatMixedPlain(dist, d),
        acceptedAnswers: buildAllFracForms(dist, d),
        placeholder: 'a/b',
        hint: `Вычти из правой координаты $\\frac{${b}}{${d}}$ левую $\\frac{${a}}{${d}}$.`,
        steps: [`$AB = \\frac{${b} - ${a}}{${d}} = \\frac{${dist}}{${d}}$${formatMixedPlain(dist, d) !== `${dist}/${d}` ? ` = $${formatMixedLatex(dist, d)}$` : ''}.`],
        skillLabel: 'Расстояние между дробями',
      };
    }

    const [p, q] = rng.pick([
      [1, 2],
      [1, 3],
      [2, 3],
      [3, 4],
      [2, 5],
    ]);
    const k = rng.int(2, 4);
    const right = `$\\frac{${p * k}}{${q * k}}$`;
    const w1 = `$\\frac{${p * k + 1}}{${q * k}}$`;
    const w2 = `$\\frac{${p + k}}{${q + k}}$`;
    const w3 = `$\\frac{${q}}{${p}}$`;
    return {
      signature: `q1_fray::same_point::${p}-${q}-${k}`,
      kind: 'choice',
      prompt: `Какая точка **совпадает** на координатном луче с точкой $A\\left(\\frac{${p}}{${q}}\\right)$?`,
      options: rng.shuffle([right, w1, w2, w3]),
      answer: right,
      hint: 'Одной и той же точке на луче соответствуют равные дроби!',
      steps: [
        `По основному свойству дроби $\\frac{${p}}{${q}} = \\frac{${p * k}}{${q * k}}$ → точка ${right}.`,
      ],
      skillLabel: 'Совпадающие точки на луче',
    };
  }

  // pro (4 механики)
  const mode = rng.int(0, 3);

  if (mode === 0) {
    const d = rng.pick([5, 7, 9]);
    const w = rng.int(2, 7);
    const r = rng.int(1, d - 1);
    const n = w * d + r;
    const closerRight = 2 * r > d;
    const ans = closerRight ? w + 1 : w;
    return {
      signature: `q1_fray::closer_nat::${n}-${d}`,
      kind: 'choice',
      prompt: `К какому натуральному числу на координатном луче расположена **ближе** точка $M\\left(\\frac{${n}}{${d}}\\right)$?`,
      options: [String(w), String(w + 1)],
      answer: String(ans),
      hint: `Выдели целую часть ($${w}\\frac{${r}}{${d}}$) и проверь, меньше или больше половины дробная часть $\\frac{${r}}{${d}}$.`,
      steps: [
        `$\\frac{${n}}{${d}} = ${w}\\frac{${r}}{${d}}$, до $${w}$ расстояние $\\frac{${r}}{${d}}$, до $${w + 1}$ — $\\frac{${d - r}}{${d}}$.`,
        closerRight
          ? `$\\frac{${d - r}}{${d}} < \\frac{${r}}{${d}}$ → ближе к **$${w + 1}$**.`
          : `$\\frac{${r}}{${d}} < \\frac{${d - r}}{${d}}$ → ближе к **$${w}$**.`,
      ],
      skillLabel: 'Ближайшее целое на луче',
    };
  }

  if (mode === 1) {
    const d = rng.pick([5, 7, 8, 9, 10]);
    const a = rng.int(1, d - 1);
    const half = rng.int(1, 4);
    const b = a + 2 * half;
    const mid = a + half;
    return {
      signature: `q1_fray::midpoint::${a}-${b}-${d}`,
      kind: 'input',
      prompt: `Найди координату **середины** отрезка $AB$, если $A\\left(\\frac{${a}}{${d}}\\right)$ и $B\\left(\\frac{${b}}{${d}}\\right)$:`,
      answer: formatMixedPlain(mid, d),
      acceptedAnswers: buildAllFracForms(mid, d),
      placeholder: 'a/b или c a/b',
      hint: `Знаменатели равны ($${d}$), поэтому найди середину между числителями $${a}$ и $${b}$!`,
      steps: [
        `Середина числителей: $(${a} + ${b}) : 2 = ${mid}$.`,
        `Координата середины: **$\\frac{${mid}}{${d}}$**${formatMixedPlain(mid, d) !== `${mid}/${d}` ? ` = $${formatMixedLatex(mid, d)}$` : ''}.`,
      ],
      skillLabel: 'Середина отрезка (дроби)',
    };
  }

  if (mode === 2) {
    const d = rng.pick([3, 4, 5, 6]);
    const w1 = rng.int(1, 3);
    const r1 = rng.int(1, d - 1);
    const count = rng.int(2, 5);
    const w2 = w1 + count;
    const r2 = rng.int(1, d - 1);
    const n1 = w1 * d + r1;
    const n2 = w2 * d + r2;
    const nats = Array.from({ length: count }, (_, i) => w1 + 1 + i);
    return {
      signature: `q1_fray::nats_between::${n1}-${n2}-${d}`,
      kind: 'input',
      prompt: `Сколько **натуральных чисел** расположено на координатном луче между точками $A\\left(\\frac{${n1}}{${d}}\\right)$ и $B\\left(\\frac{${n2}}{${d}}\\right)$?`,
      answer: String(count),
      placeholder: 'Количество...',
      hint: `Выдели целые части у обеих дробей: $${w1}\\frac{${r1}}{${d}}$ и $${w2}\\frac{${r2}}{${d}}$.`,
      steps: [
        `Левая точка: $${w1}\\frac{${r1}}{${d}}$, правая точка: $${w2}\\frac{${r2}}{${d}}$.`,
        `Между ними лежат натуральные числа: $${nats.join(', ')}$ — всего **$${count}$**.`,
      ],
      skillLabel: 'Целые числа между дробями',
    };
  }

  const cellConfigs: { cells: number; dens: number[] }[] = [
    { cells: 12, dens: [2, 3, 4, 6] },
    { cells: 10, dens: [2, 5] },
    { cells: 8, dens: [2, 4] },
    { cells: 16, dens: [4, 8] },
  ];
  const cfg = rng.pick(cellConfigs);
  const d = rng.pick(cfg.dens);
  const n = rng.int(1, d - 1);
  const ans = (cfg.cells / d) * n;
  return {
    signature: `q1_fray::cells::${cfg.cells}-${n}-${d}`,
    kind: 'input',
    prompt: `В тетради за единичный отрезок взяли **$${cfg.cells}$ клеток**. На каком расстоянии от нуля (в **клетках**) нужно отметить точку $A\\left(\\frac{${n}}{${d}}\\right)$?`,
    answer: String(ans),
    placeholder: 'Клеток...',
    hint: `Найди, сколько клеток приходится на $\\frac{1}{${d}}$ ($${cfg.cells} : ${d}$), и умножь на $${n}$.`,
    steps: [
      `Одна доля $\\frac{1}{${d}}$ занимает $${cfg.cells} : ${d} = ${cfg.cells / d}$ кл.`,
      `Точка $A\\left(\\frac{${n}}{${d}}\\right)$ стоит на отметке $${cfg.cells / d} \\cdot ${n} = ${ans}$ кл. от нуля.`,
    ],
    skillLabel: 'Масштаб в клетках тетради',
  };
}

export const Q1_FRACTIONS_GENERATORS: Record<string, GeneratorEntry> = {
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
};
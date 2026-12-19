import type {
  GeneratedTask,
  GeneratorEntry,
  MathRng,
  TaskDifficulty,
} from './types';

function fmtSigned(n: number): string {
  return n < 0 ? `(${n})` : String(n);
}

function fmtDec(val: number): string {
  const rounded = Number(val.toFixed(2));
  if (Object.is(rounded, -0)) return '0';
  return String(rounded).replace('.', ',');
}

function decAccepted(val: number): string[] {
  const ru = fmtDec(val);
  const en = ru.replace(',', '.');
  return en !== ru ? [en] : [];
}

function fmtLinearTerm(coeff: number, varName = 'x', isFirst = true): string {
  if (coeff === 0) return '';
  const sign = coeff < 0 ? (isFirst ? '-' : ' - ') : isFirst ? '' : ' + ';
  const abs = Math.abs(coeff);
  const coefStr = abs === 1 ? '' : String(abs);
  return `${sign}${coefStr}${varName}`;
}

function fmtConstTerm(c: number): string {
  if (c === 0) return '';
  return c > 0 ? ` + ${c}` : ` - ${Math.abs(c)}`;
}

/* ========================================================================
   1 ЧЕТВЕРТЬ (6 КЛАСС)
   ======================================================================== */

function genG6Ratios(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  const kind = rng.int(1, 3);

  if (kind === 1 || diff === 'base') {
    // Основное свойство пропорции: a : b = x : c  (где x = k*a, c = k*b)
    const a = rng.int(2, diff === 'base' ? 6 : 9);
    let b = rng.int(2, diff === 'base' ? 7 : 11);
    while (b === a) b = rng.int(2, 11);
    const k = rng.int(2, diff === 'pro' ? 9 : 6);
    const x = a * k;
    const c = b * k;

    const flip = rng.int(0, 1) === 1;
    const prompt = flip
      ? `Реши пропорцию и найди $x$: $$\\dfrac{${a}}{${b}} = \\dfrac{x}{${c}}$$`
      : `Реши пропорцию и найди $x$: $$${a} : ${b} = x : ${c}$$`;

    return {
      signature: `g6_ratios::prop::${a}-${b}-${k}-${flip}`,
      kind: 'input',
      prompt,
      answer: String(x),
      placeholder: 'x = ...',
      hint: 'Используй основное свойство пропорции: произведение крайних членов равно произведению средних.',
      steps: [
        `По свойству пропорции: $${b} \\cdot x = ${a} \\cdot ${c}$.`,
        `$${b}x = ${a * c}$.`,
        `$x = ${a * c} : ${b} = ${x}$.`,
      ],
      skillLabel: 'Пропорции (6 кл.)',
    };
  }

  if (kind === 2) {
    // Прямая пропорциональность (текстовая задача)
    const unitPrice = rng.int(3, diff === 'pro' ? 14 : 9) * 50;
    const n1 = rng.int(2, 5);
    let n2 = rng.int(3, 9);
    while (n2 === n1) n2 = rng.int(3, 9);
    const cost1 = unitPrice * n1;
    const cost2 = unitPrice * n2;

    return {
      signature: `g6_ratios::direct::${unitPrice}-${n1}-${n2}`,
      kind: 'input',
      prompt: `За $${n1}$ одинаковых тетрадей заплатили $${cost1}$ тенге. Сколько тенге стоят $${n2}$ таких же тетрадей?`,
      answer: String(cost2),
      acceptedAnswers: [`${cost2} тг`],
      placeholder: 'Сумма в тенге',
      hint: 'Сначала найди цену одной тетради или составь пропорцию.',
      steps: [
        `Цена 1 тетради: $${cost1} : ${n1} = ${unitPrice}$ тг.`,
        `За $${n2}$ тетрадей нужно заплатить: $${unitPrice} \\cdot ${n2} = ${cost2}$ тг.`,
      ],
      skillLabel: 'Прямая пропорциональность',
    };
  }

  // Обратная пропорциональность (рабочие и дни)
  const totalWork = rng.pick([24, 36, 48, 60, 72]);
  const divisors = [2, 3, 4, 6, 8, 9, 12].filter((d) => totalWork % d === 0);
  const w1 = rng.pick(divisors);
  const otherDivs = divisors.filter((d) => d !== w1);
  const w2 = rng.pick(otherDivs);
  const days1 = totalWork / w1;
  const days2 = totalWork / w2;

  return {
    signature: `g6_ratios::inverse::${totalWork}-${w1}-${w2}`,
    kind: 'input',
    prompt: `$${w1}$ рабочих выполняют заказ за $${days1}$ дней. За сколько дней выполнят этот же заказ $${w2}$ рабочих при той же производительности?`,
    answer: String(days2),
    placeholder: 'Число дней',
    hint: 'Это обратная пропорциональность: чем больше рабочих, тем меньше дней. Произведение рабочих и дней постоянно!',
    steps: [
      `Общий объём работы: $${w1} \\cdot ${days1} = ${totalWork}$ человеко-дней.`,
      `Для $${w2}$ рабочих потребуется: $${totalWork} : ${w2} = ${days2}$ дней.`,
    ],
    skillLabel: 'Обратная пропорциональность',
  };
}

function genG6ScaleCircle(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  const kind = rng.int(1, 3);

  if (kind === 1) {
    // Масштаб карты: 1 : M (1 см = kmPerCm км)
    const kmPerCm = rng.pick(diff === 'base' ? [1, 2, 5, 10] : [2, 5, 10, 20, 25]);
    const scaleDenom = kmPerCm * 100000;
    const scaleStr = scaleDenom.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '\\,');
    const cm = rng.int(3, diff === 'pro' ? 14 : 9);
    const km = cm * kmPerCm;

    return {
      signature: `g6_scale::map::${kmPerCm}-${cm}`,
      kind: 'input',
      prompt: `Масштаб карты равен $1 : ${scaleStr}$. Расстояние между двумя городами на карте — $${cm}\\text{ см}$. Найди реальное расстояние между городами в **километрах**.`,
      answer: String(km),
      acceptedAnswers: [`${km} км`],
      placeholder: 'Расстояние в км',
      hint: 'Переведи масштаб в километры: $100\\,000\\text{ см} = 1\\text{ км}$.',
      steps: [
        `В $1\\text{ см}$ на карте помещается $${scaleStr}\\text{ см} = ${kmPerCm}\\text{ км}$.`,
        `Умножаем на расстояние на карте: $${cm} \\cdot ${kmPerCm} = ${km}\\text{ км}$.`,
      ],
      skillLabel: 'Масштаб карты',
    };
  }

  if (kind === 2) {
    // Длина окружности C = 2 * pi * R (pi = 3,14)
    const r = rng.int(2, diff === 'base' ? 5 : diff === 'standard' ? 10 : 15);
    const pi = 3.14;
    const c = Number((2 * pi * r).toFixed(2));
    const ans = fmtDec(c);

    return {
      signature: `g6_scale::circ::${r}`,
      kind: 'input',
      prompt: `Найди длину окружности с радиусом $R = ${r}\\text{ см}$. Прими $\\pi \\approx 3{,}14$.`,
      answer: ans,
      acceptedAnswers: [...decAccepted(c), `${ans} см`],
      placeholder: 'Например: 31,4',
      hint: 'Используй формулу длины окружности $C = 2\\pi R$.',
      steps: [
        `Формула: $C = 2 \\cdot \\pi \\cdot R$.`,
        `Подставляем $R = ${r}$: $C = 2 \\cdot 3{,}14 \\cdot ${r} = ${2 * r} \\cdot 3{,}14 = ${ans}\\text{ см}$.`,
      ],
      skillLabel: 'Длина окружности',
    };
  }

  // Площадь круга S = pi * R^2
  const r = rng.int(2, diff === 'base' ? 5 : diff === 'standard' ? 8 : 10);
  const s = Number((3.14 * r * r).toFixed(2));
  const ans = fmtDec(s);

  return {
    signature: `g6_scale::area::${r}`,
    kind: 'input',
    prompt: `Найди площадь круга радиусом $R = ${r}\\text{ см}$. Прими $\\pi \\approx 3{,}14$.`,
    answer: ans,
    acceptedAnswers: decAccepted(s),
    placeholder: 'Площадь в см²',
    hint: 'Используй формулу площади круга $S = \\pi R^2$. Не забудь возвести радиус в квадрат!',
    steps: [
      `Возводим радиус в квадрат: $R^2 = ${r}^2 = ${r * r}$.`,
      `Умножаем на $\\pi$: $S = 3{,}14 \\cdot ${r * r} = ${ans}\\text{ см}^2$.`,
    ],
    skillLabel: 'Площадь круга',
  };
}

function genG6RationalIntro(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  const kind = rng.int(1, 3);

  if (kind === 1) {
    // Вычисление выражения с модулем
    const a = rng.int(3, diff === 'base' ? 12 : 28);
    const b = rng.int(2, diff === 'base' ? 10 : 20);
    const isSub = diff !== 'base' && rng.int(0, 1) === 1;
    const ans = isSub ? a - b : a + b;

    return {
      signature: `g6_rat_intro::mod::${a}-${b}-${isSub}`,
      kind: 'input',
      prompt: isSub
        ? `Вычисли значение выражения: $$|-${a}| - |-${b}|$$`
        : `Вычисли значение выражения: $$|-${a}| + |-${b}|$$`,
      answer: String(ans),
      placeholder: 'Введи число',
      hint: 'Модуль любого отрицательного числа равен противоположному положительному числу: $|-a| = a$.',
      steps: [
        `Раскрываем модули: $|-${a}| = ${a}$ и $|-${b}| = ${b}$.`,
        isSub
          ? `Вычитаем: $${a} - ${b} = ${ans}$.`
          : `Складываем: $${a} + ${b} = ${ans}$.`,
      ],
      skillLabel: 'Модуль числа',
    };
  }

  if (kind === 2) {
    // Сравнение двух отрицательных чисел (выбор в 1 тап)
    const a = -rng.int(2, diff === 'base' ? 15 : 40);
    let b = -rng.int(2, diff === 'base' ? 15 : 40);
    while (b === a) b = -rng.int(2, 40);
    const ans = a > b ? '>' : '<';

    return {
      signature: `g6_rat_intro::cmp::${a}-${b}`,
      kind: 'choice',
      prompt: `Какой знак нужно поставить между числами: $$${a} \\;\\; ? \\;\\; ${b}$$`,
      options: ['<', '>', '='],
      answer: ans,
      hint: 'Из двух отрицательных чисел больше то, у которого модуль меньше (оно правее на координатной прямой).',
      steps: [
        `Сравниваем модули: $|${a}| = ${Math.abs(a)}$ и $|${b}| = ${Math.abs(b)}$.`,
        `На координатной прямой правее стоит число $${Math.max(a, b)}$, значит $${a} ${ans} ${b}$.`,
      ],
      skillLabel: 'Сравнение рациональных чисел',
    };
  }

  // Противоположное число и двойной минус
  const a = rng.int(4, diff === 'pro' ? 45 : 20);
  const doubleNeg = diff !== 'base' && rng.int(0, 1) === 1;
  const prompt = doubleNeg
    ? `Найди значение выражения $-(-${a})$ (число, противоположное к $-${a}$).`
    : `Запиши число, противоположное числу $${a}$.`;
  const ans = doubleNeg ? String(a) : String(-a);

  return {
    signature: `g6_rat_intro::opp::${a}-${doubleNeg}`,
    kind: 'input',
    prompt,
    answer: ans,
    placeholder: 'Число',
    hint: 'Противоположные числа отличаются только знаком.',
    steps: [
      doubleNeg
        ? `Число, противоположное к $-${a}$, равно $+${a} = ${a}$.`
        : `Число, противоположное к $${a}$, равно $-${a}$.`,
    ],
    skillLabel: 'Противоположные числа',
  };
}

/* ========================================================================
   2 ЧЕТВЕРТЬ (6 КЛАСС)
   ======================================================================== */

function genG6RationalAddSub(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  const maxVal = diff === 'base' ? 15 : diff === 'standard' ? 35 : 60;
  const a = rng.int(-maxVal, maxVal) || -5;
  const b = rng.int(-maxVal, maxVal) || -7;

  if (diff === 'pro' && rng.int(0, 1) === 1) {
    const c = rng.int(-25, 25) || 6;
    const ans = a - b + c;
    return {
      signature: `g6_rat_as::3term::${a}-${b}-${c}`,
      kind: 'input',
      prompt: `Вычисли: $$${a} - ${fmtSigned(b)} + ${fmtSigned(c)}$$`,
      answer: String(ans),
      placeholder: 'Введи результат',
      hint: 'Замени вычитание отрицательного числа на сложение: $-(-b) = +b$.',
      steps: [
        `Сначала находим $${a} - ${fmtSigned(b)} = ${a - b}$.`,
        `Прибавляем $${fmtSigned(c)}$: $${a - b} + ${fmtSigned(c)} = ${ans}$.`,
      ],
      skillLabel: 'Сложение и вычитание рац. чисел',
    };
  }

  const isSub = rng.int(0, 1) === 1;
  // Гарантируем хотя бы одно отрицательное число, чтобы задача была именно про 6 класс
  const left = a > 0 && b > 0 ? -a : a;
  const ans = isSub ? left - b : left + b;

  return {
    signature: `g6_rat_as::2term::${left}-${b}-${isSub}`,
    kind: 'input',
    prompt: isSub
      ? `Вычисли: $$${left} - ${fmtSigned(b)}$$`
      : `Вычисли: $$${left} + ${fmtSigned(b)}$$`,
    answer: String(ans),
    placeholder: 'Ответ со знаком',
    hint: isSub
      ? 'Чтобы вычесть число, прибавь противоположное ему число.'
      : 'Если знаки одинаковые — складывай модули и ставь общий знак; если разные — вычитай из большего модуля меньший и ставь знак числа с большим модулем.',
    steps: [
      isSub
        ? `Заменяем вычитание сложением: $${left} + ${fmtSigned(-b)} = ${ans}$.`
        : `Применяем правило сложения рациональных чисел: $${left} + ${fmtSigned(b)} = ${ans}$.`,
    ],
    skillLabel: 'Сложение и вычитание рац. чисел',
  };
}

function genG6RationalMulDiv(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  const kind = rng.int(1, 3);

  if (kind === 1) {
    // Умножение
    const lim = diff === 'base' ? 9 : diff === 'standard' ? 14 : 20;
    const a = -rng.int(2, lim);
    const bSign = rng.pick([-1, 1]);
    const b = bSign * rng.int(2, lim);
    const ans = a * b;

    return {
      signature: `g6_rat_md::mul::${a}-${b}`,
      kind: 'input',
      prompt: `Вычисли произведение: $$${a} \\cdot ${fmtSigned(b)}$$`,
      answer: String(ans),
      placeholder: 'Произведение',
      hint: '«Минус на минус даёт плюс», а «минус на плюс даёт минус».',
      steps: [
        `Определяем знак: ${b < 0 ? 'оба множителя отрицательные → знак «+»' : 'знаки разные → знак «−»'}.`,
        `Перемножаем модули: $${Math.abs(a)} \\cdot ${Math.abs(b)} = ${Math.abs(ans)}$.`,
        `Ответ: $${ans}$.`,
      ],
      skillLabel: 'Умножение рац. чисел',
    };
  }

  if (kind === 2) {
    // Деление нацело
    const lim = diff === 'base' ? 9 : 15;
    const divisor = rng.pick([-1, 1]) * rng.int(2, lim);
    const quot = (divisor > 0 ? -1 : rng.pick([-1, 1])) * rng.int(2, lim);
    const dividend = divisor * quot;

    return {
      signature: `g6_rat_md::div::${dividend}-${divisor}`,
      kind: 'input',
      prompt: `Вычисли частное: $$${dividend} : ${fmtSigned(divisor)}$$`,
      answer: String(quot),
      placeholder: 'Частное',
      hint: 'Правило знаков при делении такое же, как при умножении.',
      steps: [
        `Делим модули: $${Math.abs(dividend)} : ${Math.abs(divisor)} = ${Math.abs(quot)}$.`,
        `Определяем знак частного: $${quot}$.`,
      ],
      skillLabel: 'Деление рац. чисел',
    };
  }

  // Степень отрицательного числа: (-a)^2 или (-a)^3
  const base = -rng.int(2, diff === 'base' ? 5 : 7);
  const exp = rng.pick([2, 3]);
  const ans = exp === 2 ? base * base : base * base * base;

  return {
    signature: `g6_rat_md::pow::${base}-${exp}`,
    kind: 'input',
    prompt: `Вычисли степень: $$(${base})^{${exp}}$$`,
    answer: String(ans),
    placeholder: 'Значение степени',
    hint: 'Чётная степень отрицательного числа положительна, нечётная — отрицательна.',
    steps: [
      exp === 2
        ? `$(${base})^2 = (${base}) \\cdot (${base}) = ${ans}$.`
        : `$(${base})^3 = (${base}) \\cdot (${base}) \\cdot (${base}) = ${ans}$.`,
    ],
    skillLabel: 'Степень отрицательного числа',
  };
}

function genG6AlgebraExpr(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  const kind = rng.int(1, 2);

  if (kind === 1) {
    // Найти коэффициент при x после приведения подобных слагаемых
    const a = rng.int(2, diff === 'base' ? 8 : 14);
    const b = rng.int(-12, 12) || -4;
    const c = diff === 'base' ? 0 : rng.int(-9, 9) || 3;
    const total = a + b + c;
    const expr =
      fmtLinearTerm(a, 'x', true) +
      fmtLinearTerm(b, 'x', false) +
      (c !== 0 ? fmtLinearTerm(c, 'x', false) : '');

    return {
      signature: `g6_alg::like::${a}-${b}-${c}`,
      kind: 'input',
      prompt: `Упрости выражение и запиши **коэффициент** при $x$: $$${expr}$$`,
      answer: String(total),
      acceptedAnswers: [total === 1 ? 'x' : total === -1 ? '-x' : `${total}x`],
      placeholder: 'Коэффициент (число)',
      hint: 'Сложи все числовые коэффициенты перед $x$ с учётом их знаков.',
      steps: [
        `Складываем коэффициенты: $${a} + ${fmtSigned(b)}${c !== 0 ? ` + ${fmtSigned(c)}` : ''} = ${total}$.`,
        `После упрощения получаем $${total}x$, коэффициент равен $${total}$.`,
      ],
      skillLabel: 'Приведение подобных слагаемых',
    };
  }

  // Раскрытие скобок и вычисление значения выражения при заданном x
  const k = rng.pick([-4, -3, -2, 2, 3, 4, 5]);
  const m = rng.int(-6, 6) || 2;
  const extra = rng.int(-10, 10) || -3;
  const xVal = rng.int(-5, 6) || 2;
  const inner = xVal + m;
  const ans = k * inner + extra;

  const innerStr = `x${fmtConstTerm(m)}`;
  const exprStr = `${k}(${innerStr})${fmtConstTerm(extra)}`;

  return {
    signature: `g6_alg::eval::${k}-${m}-${extra}-${xVal}`,
    kind: 'input',
    prompt: `Найди значение выражения $${exprStr}$ при $x = ${xVal}$.`,
    answer: String(ans),
    placeholder: 'Значение выражения',
    hint: 'Подставь $x = ' + xVal + '$ в скобки, сначала посчитай выражение в скобках, затем умножь.',
    steps: [
      `Подставляем $x = ${xVal}$ в скобки: $${xVal}${fmtConstTerm(m)} = ${inner}$.`,
      `Умножаем на $${k}$: $${k} \\cdot ${fmtSigned(inner)} = ${k * inner}$.`,
      `Прибавляем $${fmtSigned(extra)}$: $${k * inner}${fmtConstTerm(extra)} = ${ans}$.`,
    ],
    skillLabel: 'Алгебраические выражения',
  };
}

/* ========================================================================
   3 ЧЕТВЕРТЬ (6 КЛАСС)
   ======================================================================== */

function genG6LinearEq(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    // ax + b = c
    const a = rng.int(2, 7);
    const x = rng.int(-8, 9) || 3;
    const b = rng.int(-15, 15) || 4;
    const c = a * x + b;

    return {
      signature: `g6_eq::base::${a}-${x}-${b}`,
      kind: 'input',
      prompt: `Реши линейное уравнение: $$${a}x${fmtConstTerm(b)} = ${c}$$`,
      answer: String(x),
      placeholder: 'x = ...',
      hint: 'Перенеси свободное число в правую часть с противоположным знаком, затем раздели на коэффициент при $x$.',
      steps: [
        `Переносим $${b}$ вправо: $${a}x = ${c} - ${fmtSigned(b)} = ${a * x}$.`,
        `Делим на $${a}$: $x = ${a * x} : ${a} = ${x}$.`,
      ],
      skillLabel: 'Линейные уравнения',
    };
  }

  if (diff === 'standard') {
    // ax + b = cx + d
    const a = rng.int(3, 9);
    const c = rng.int(1, a - 1);
    const x = rng.int(-7, 8) || -2;
    const b = rng.int(-12, 12) || 5;
    const d = (a - c) * x + b;

    return {
      signature: `g6_eq::std::${a}-${c}-${x}-${b}`,
      kind: 'input',
      prompt: `Реши уравнение: $$${a}x${fmtConstTerm(b)} = ${fmtLinearTerm(c, 'x', true)}${fmtConstTerm(d)}$$`,
      answer: String(x),
      placeholder: 'x = ...',
      hint: 'Перенеси слагаемые с $x$ влево, а числа вправо, меняя знак при переносе.',
      steps: [
        `Переносим слагаемые: $${a}x - ${fmtLinearTerm(c, 'x', true)} = ${d} - ${fmtSigned(b)}$.`,
        `Упрощаем: $${a - c}x = ${(a - c) * x}$.`,
        `Находим корень: $x = ${(a - c) * x} : ${a - c} = ${x}$.`,
      ],
      skillLabel: 'Линейные уравнения',
    };
  }

  // pro: k(x + m) = c*x + d
  const k = rng.int(3, 6);
  const c = rng.int(1, k - 1);
  const m = rng.int(-5, 5) || 2;
  const x = rng.int(-6, 7) || -3;
  const d = k * (x + m) - c * x;

  return {
    signature: `g6_eq::pro::${k}-${c}-${m}-${x}`,
    kind: 'input',
    prompt: `Раскрой скобки и реши уравнение: $$${k}(x${fmtConstTerm(m)}) = ${fmtLinearTerm(c, 'x', true)}${fmtConstTerm(d)}$$`,
    answer: String(x),
    placeholder: 'x = ...',
    hint: 'Сначала раскрой скобки в левой части, затем собери все $x$ слева, а числа справа.',
    steps: [
      `Раскрываем скобки: $${k}x${fmtConstTerm(k * m)} = ${fmtLinearTerm(c, 'x', true)}${fmtConstTerm(d)}$.`,
      `Переносим слагаемые: $${k - c}x = ${d - k * m}$.`,
      `Делим на $${k - c}$: $x = ${x}$.`,
    ],
    skillLabel: 'Уравнения со скобками',
  };
}

function genG6Inequalities(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  const kind = rng.int(1, 2);

  if (kind === 1) {
    // Наименьшее целое решение ax + b > c  или наибольшее целое ax + b < c
    const a = rng.int(2, diff === 'base' ? 5 : 8);
    const bound = rng.int(-6, 8);
    const b = rng.int(-10, 10) || 3;
    const c = a * bound + b;
    const isGreater = rng.int(0, 1) === 1;
    const ans = isGreater ? bound + 1 : bound - 1;

    return {
      signature: `g6_ineq::int::${a}-${bound}-${b}-${isGreater}`,
      kind: 'input',
      prompt: isGreater
        ? `Найди **наименьшее целое** решение неравенства: $$${a}x${fmtConstTerm(b)} > ${c}$$`
        : `Найди **наибольшее целое** решение неравенства: $$${a}x${fmtConstTerm(b)} < ${c}$$`,
      answer: String(ans),
      placeholder: 'Целое число',
      hint: 'Реши неравенство как уравнение и учти, что знак строгий (само граничное число не входит!).',
      steps: [
        `Переносим $${b}$ вправо: $${a}x ${isGreater ? '>' : '<'} ${c - b}$.`,
        `Делим на $${a} > 0$: $x ${isGreater ? '>' : '<'} ${bound}$.`,
        isGreater
          ? `Наименьшее целое число, строго большее $${bound}$, — это $${ans}$.`
          : `Наибольшее целое число, строго меньшее $${bound}$, — это $${ans}$.`,
      ],
      skillLabel: 'Линейные неравенства',
    };
  }

  // Деление на отрицательный коэффициент (смена знака неравенства!)
  const a = -rng.int(2, diff === 'base' ? 5 : 7);
  const bound = rng.int(-5, 6);
  const rhs = a * bound;
  // a*x >= rhs  <=>  x <= bound (т.к. a < 0)
  const correctOpt = `x ≤ ${bound}`;
  const wrongOpts = [`x ≥ ${bound}`, `x ≤ ${-bound || bound + 2}`, `x ≥ ${-bound || bound + 2}`];
  const uniqueOpts = Array.from(new Set([correctOpt, ...wrongOpts])).slice(0, 4);
  if (uniqueOpts.length < 4) uniqueOpts.push(`x < ${bound}`);

  return {
    signature: `g6_ineq::neg::${a}-${bound}`,
    kind: 'choice',
    prompt: `Реши неравенство (внимание на знак при делении на отрицательное число!): $$${a}x \\ge ${rhs}$$`,
    options: rng.shuffle(uniqueOpts),
    answer: correctOpt,
    hint: 'При делении обеих частей неравенства на отрицательное число знак неравенства меняется на противоположный!',
    steps: [
      `Делим обе части на $${a}$ (отрицательное число) и меняем знак $\\ge$ на $\\le$.`,
      `$x \\le ${rhs} : (${a}) \\Rightarrow x \\le ${bound}$.`,
    ],
    skillLabel: 'Знак неравенства',
  };
}

function genG6CoordPlane(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  const kind = rng.int(1, 3);

  if (kind === 1) {
    // Определить координатную четверть
    const x = rng.pick([-1, 1]) * rng.int(1, 9);
    const y = rng.pick([-1, 1]) * rng.int(1, 9);
    const quad =
      x > 0 && y > 0
        ? 'I четверть'
        : x < 0 && y > 0
          ? 'II четверть'
          : x < 0 && y < 0
            ? 'III четверть'
            : 'IV четверть';

    return {
      signature: `g6_coord::quad::${x}-${y}`,
      kind: 'choice',
      prompt: `В какой координатной четверти расположена точка $A(${x};\\, ${y})$?`,
      options: ['I четверть', 'II четверть', 'III четверть', 'IV четверть'],
      answer: quad,
      hint: 'I: $(+;+)$, II: $(-;+)$, III: $(-;-)$, IV: $(+;-)$.',
      steps: [
        `У точки $A(${x};\\, ${y})$ абсцисса $x ${x > 0 ? '> 0' : '< 0'}$, ордината $y ${y > 0 ? '> 0' : '< 0'}$.`,
        `Значит, точка лежит в **${quad}**.`,
      ],
      skillLabel: 'Координатная плоскость',
    };
  }

  if (kind === 2) {
    // Расстояние между точками на горизонтальной или вертикальной прямой
    const fixed = rng.int(-6, 6);
    const a = rng.int(-9, 3);
    const dist = rng.int(3, diff === 'base' ? 9 : 16);
    const b = a + dist;
    const isHoriz = rng.int(0, 1) === 1;
    const p1 = isHoriz ? `(${a};\\, ${fixed})` : `(${fixed};\\, ${a})`;
    const p2 = isHoriz ? `(${b};\\, ${fixed})` : `(${fixed};\\, ${b})`;

    return {
      signature: `g6_coord::dist::${fixed}-${a}-${dist}-${isHoriz}`,
      kind: 'input',
      prompt: `Найди длину отрезка $AB$ (в единичных отрезках), если $A${p1}$ и $B${p2}$.`,
      answer: String(dist),
      placeholder: 'Длина отрезка',
      hint: 'Одна из координат у точек совпадает — найди разность между большей и меньшей другой координатой.',
      steps: [
        isHoriz
          ? `Ординаты равны ($y = ${fixed}$), поэтому длина равна $|${b} - ${fmtSigned(a)}| = ${dist}$.`
          : `Абсциссы равны ($x = ${fixed}$), поэтому длина равна $|${b} - ${fmtSigned(a)}| = ${dist}$.`,
      ],
      skillLabel: 'Отрезки на координатной плоскости',
    };
  }

  // Симметрия относительно оси Ox или Oy
  const x = rng.pick([-1, 1]) * rng.int(2, 9);
  const y = rng.pick([-1, 1]) * rng.int(2, 9);
  const axis = rng.pick(['Ox', 'Oy'] as const);
  const ansCoord = axis === 'Ox' ? -y : -x;
  const askedName = axis === 'Ox' ? 'ординату $y$' : 'абсциссу $x$';

  return {
    signature: `g6_coord::sym::${x}-${y}-${axis}`,
    kind: 'input',
    prompt: `Точка $B$ симметрична точке $A(${x};\\, ${y})$ относительно оси $${axis}$. Найди **${askedName}** точки $B$.`,
    answer: String(ansCoord),
    placeholder: 'Координата',
    hint:
      axis === 'Ox'
        ? 'При симметрии относительно оси Ox абсцисса x сохраняется, а ордината y меняет знак!'
        : 'При симметрии относительно оси Oy ордината y сохраняется, а абсцисса x меняет знак!',
    steps: [
      axis === 'Ox'
        ? `Относительно $Ox$: $B(${x};\\, ${-y})$, значит ордината равна $${-y}$.`
        : `Относительно $Oy$: $B(${-x};\\, ${y})$, значит абсцисса равна $${-x}$.`,
    ],
    skillLabel: 'Осевая симметрия',
  };
}

/* ========================================================================
   4 ЧЕТВЕРТЬ (6 КЛАСС)
   ======================================================================== */

function genG6LinearFunc(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  const k = rng.pick(diff === 'base' ? [2, 3, 4, 5] : [-4, -3, -2, 2, 3, 4, 5]);
  const b = rng.int(-9, 9) || 3;
  const x = rng.int(-5, 6) || 2;
  const y = k * x + b;
  const formula = `y = ${fmtLinearTerm(k, 'x', true)}${fmtConstTerm(b)}`;

  if (diff === 'base' || rng.int(0, 1) === 0) {
    return {
      signature: `g6_func::find_y::${k}-${b}-${x}`,
      kind: 'input',
      prompt: `Дана линейная функция $${formula}$. Найди значение $y$ при $x = ${x}$.`,
      answer: String(y),
      placeholder: 'y = ...',
      hint: `Подставь $x = ${x}$ в формулу вместо $x$ и вычисли.`,
      steps: [
        `Подставляем $x = ${x}$: $y = ${k} \\cdot ${fmtSigned(x)}${fmtConstTerm(b)}$.`,
        `$y = ${k * x}${fmtConstTerm(b)} = ${y}$.`,
      ],
      skillLabel: 'Значение линейной функции',
    };
  }

  // Найти x по известному значению функции y
  return {
    signature: `g6_func::find_x::${k}-${b}-${x}`,
    kind: 'input',
    prompt: `При каком значении аргумента $x$ функция $${formula}$ принимает значение $y = ${y}$?`,
    answer: String(x),
    placeholder: 'x = ...',
    hint: `Подставь $y = ${y}$ в формулу и реши полученное линейное уравнение.`,
    steps: [
      `Составляем уравнение: $${fmtLinearTerm(k, 'x', true)}${fmtConstTerm(b)} = ${y}$.`,
      `Переносим $${b}$: $${fmtLinearTerm(k, 'x', true)} = ${y - b}$.`,
      `Делим на $${k}$: $x = ${x}$.`,
    ],
    skillLabel: 'Аргумент линейной функции',
  };
}

function genG6Systems(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  const x = rng.int(diff === 'base' ? 1 : -4, 7) || 3;
  const y = rng.int(diff === 'base' ? 1 : -4, 7) || 2;

  if (diff === 'base') {
    // Простая система сложения: x + y = s, x - y = d -> найти x
    const s = x + y;
    const d = x - y;
    return {
      signature: `g6_sys::sumdiff::${x}-${y}`,
      kind: 'input',
      prompt: `Реши систему уравнений и запиши значение **$x$**: $$\\begin{cases} x + y = ${s} \\\\ x - y = ${d} \\end{cases}$$`,
      answer: String(x),
      placeholder: 'x = ...',
      hint: 'Сложи оба уравнения почленно — переменная $y$ взаимно уничтожится!',
      steps: [
        `Складываем уравнения: $(x + y) + (x - y) = ${s} + ${fmtSigned(d)}$.`,
        `$2x = ${2 * x} \\Rightarrow x = ${x}$.`,
      ],
      skillLabel: 'Системы уравнений (сложение)',
    };
  }

  // Метод подстановки / сложения: a*x + y = r1, b*x - y = r2
  const a = rng.int(2, 4);
  const b = rng.int(1, 3);
  const r1 = a * x + y;
  const r2 = b * x - y;
  const askSum = diff === 'pro';
  const ans = askSum ? x + y : x;

  return {
    signature: `g6_sys::add::${a}-${b}-${x}-${y}-${askSum}`,
    kind: 'input',
    prompt: askSum
      ? `Реши систему уравнений и найди сумму **$x + y$**: $$\\begin{cases} ${a}x + y = ${r1} \\\\ ${fmtLinearTerm(b, 'x', true)} - y = ${r2} \\end{cases}$$`
      : `Реши систему уравнений и найди **$x$**: $$\\begin{cases} ${a}x + y = ${r1} \\\\ ${fmtLinearTerm(b, 'x', true)} - y = ${r2} \\end{cases}$$`,
    answer: String(ans),
    placeholder: askSum ? 'x + y = ...' : 'x = ...',
    hint: 'Сложи оба уравнения почленно: $+y$ и $-y$ взаимно уничтожатся!',
    steps: [
      `Складываем уравнения: $(${a} + ${b})x = ${r1} + ${fmtSigned(r2)} = ${(a + b) * x}$.`,
      `Отсюда $x = ${x}$.`,
      ...(askSum
        ? [
            `Подставляем $x = ${x}$ в первое уравнение: $y = ${r1} - ${a * x} = ${y}$.`,
            `Сумма: $x + y = ${x} + ${fmtSigned(y)} = ${x + y}$.`,
          ]
        : []),
    ],
    skillLabel: 'Системы линейных уравнений',
  };
}

function genG6Statistics(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  const kind = rng.int(1, 3);

  if (kind === 1) {
    // Среднее арифметическое 4 или 5 чисел (гарантированно целое)
    const count = diff === 'base' ? 4 : 5;
    const mean = rng.int(6, diff === 'pro' ? 24 : 15);
    const nums: number[] = [];
    let sum = 0;
    for (let i = 0; i < count - 1; i++) {
      const v = Math.max(1, mean + rng.int(-5, 5));
      nums.push(v);
      sum += v;
    }
    const last = mean * count - sum;
    if (last >= 1) {
      nums.push(last);
    } else {
      // Пересобираем гарантированно положительный ряд с точным целым средним
      const base = [mean - 2, mean - 1, mean, mean + 1, mean + 2].slice(0, count);
      if (count === 4) {
        nums.splice(0, nums.length, mean - 3, mean - 1, mean + 1, mean + 3);
      } else {
        nums.splice(0, nums.length, ...base);
      }
    }
    const shuffled = rng.shuffle(nums);
    const total = shuffled.reduce((s, n) => s + n, 0);

    return {
      signature: `g6_stat::mean::${shuffled.join(',')}`,
      kind: 'input',
      prompt: `Найди **среднее арифметическое** ряда чисел: $$${shuffled.join(';\\; ')}$$`,
      answer: String(mean),
      placeholder: 'Среднее значение',
      hint: `Сложи все ${count} чисел и раздели сумму на ${count}.`,
      steps: [
        `Сумма всех чисел: $${shuffled.join(' + ')} = ${total}$.`,
        `Делим на количество чисел (${count}): $${total} : ${count} = ${mean}$.`,
      ],
      skillLabel: 'Среднее арифметическое',
    };
  }

  if (kind === 2) {
    // Медиана нечётного ряда из 5 чисел
    const m = rng.int(8, 22);
    const sorted = [
      m - rng.int(4, 7),
      m - rng.int(1, 3),
      m,
      m + rng.int(1, 3),
      m + rng.int(4, 7),
    ];
    const shuffled = rng.shuffle(sorted);

    return {
      signature: `g6_stat::median::${sorted.join(',')}`,
      kind: 'input',
      prompt: `Найди **медиану** числового ряда: $$${shuffled.join(';\\; ')}$$`,
      answer: String(m),
      placeholder: 'Медиана',
      hint: 'Сначала расставь все числа по возрастанию и возьми среднее (3-е по счёту) число.',
      steps: [
        `Упорядочиваем ряд по возрастанию: $${sorted.join(';\\; ')}$.`,
        `В середине (на 3-м месте из 5) стоит число $${m}$.`,
      ],
      skillLabel: 'Медиана числового ряда',
    };
  }

  // Размах ряда чисел
  const minVal = rng.int(3, 15);
  const range = rng.int(7, diff === 'pro' ? 28 : 18);
  const maxVal = minVal + range;
  const mid1 = rng.int(minVal + 1, maxVal - 1);
  const mid2 = rng.int(minVal + 1, maxVal - 1);
  const mid3 = rng.int(minVal + 1, maxVal - 1);
  const shuffled = rng.shuffle([minVal, maxVal, mid1, mid2, mid3]);

  return {
    signature: `g6_stat::range::${minVal}-${maxVal}-${mid1}`,
    kind: 'input',
    prompt: `Найди **размах** числового ряда: $$${shuffled.join(';\\; ')}$$`,
    answer: String(range),
    placeholder: 'Размах',
    hint: 'Размах — это разность между наибольшим и наименьшим числами ряда.',
    steps: [
      `Наибольшее число ряда: $${maxVal}$, наименьшее: $${minVal}$.`,
      `Размах: $${maxVal} - ${minVal} = ${range}$.`,
    ],
    skillLabel: 'Размах ряда',
  };
}

export const GRADE6_GENERATORS: Record<string, GeneratorEntry> = {
  g6_ratios: {
    id: 'g6_ratios',
    title: '1. Отношения и пропорции (6 кл.)',
    quarter: 1,
    gradeNumber: 6,
    orderIndex: 1,
    generate: genG6Ratios,
  },
  g6_scale_circle: {
    id: 'g6_scale_circle',
    title: '2. Масштаб, окружность и круг (6 кл.)',
    quarter: 1,
    gradeNumber: 6,
    orderIndex: 2,
    generate: genG6ScaleCircle,
  },
  g6_rational_intro: {
    id: 'g6_rational_intro',
    title: '3. Рациональные числа и модуль (6 кл.)',
    quarter: 1,
    gradeNumber: 6,
    orderIndex: 3,
    generate: genG6RationalIntro,
  },
  g6_rational_add_sub: {
    id: 'g6_rational_add_sub',
    title: '4. Сложение и вычитание рац. чисел (6 кл.)',
    quarter: 2,
    gradeNumber: 6,
    orderIndex: 4,
    generate: genG6RationalAddSub,
  },
  g6_rational_mul_div: {
    id: 'g6_rational_mul_div',
    title: '5. Умножение и деление рац. чисел (6 кл.)',
    quarter: 2,
    gradeNumber: 6,
    orderIndex: 5,
    generate: genG6RationalMulDiv,
  },
  g6_algebra_expr: {
    id: 'g6_algebra_expr',
    title: '6. Алгебраические выражения и скобки (6 кл.)',
    quarter: 2,
    gradeNumber: 6,
    orderIndex: 6,
    generate: genG6AlgebraExpr,
  },
  g6_linear_eq: {
    id: 'g6_linear_eq',
    title: '7. Линейные уравнения (6 кл.)',
    quarter: 3,
    gradeNumber: 6,
    orderIndex: 7,
    generate: genG6LinearEq,
  },
  g6_inequalities: {
    id: 'g6_inequalities',
    title: '8. Линейные неравенства (6 кл.)',
    quarter: 3,
    gradeNumber: 6,
    orderIndex: 8,
    generate: genG6Inequalities,
  },
  g6_coord_plane: {
    id: 'g6_coord_plane',
    title: '9. Координатная плоскость и симметрия (6 кл.)',
    quarter: 3,
    gradeNumber: 6,
    orderIndex: 9,
    generate: genG6CoordPlane,
  },
  g6_linear_func: {
    id: 'g6_linear_func',
    title: '10. Линейная функция y = kx + b (6 кл.)',
    quarter: 4,
    gradeNumber: 6,
    orderIndex: 10,
    generate: genG6LinearFunc,
  },
  g6_systems: {
    id: 'g6_systems',
    title: '11. Системы линейных уравнений (6 кл.)',
    quarter: 4,
    gradeNumber: 6,
    orderIndex: 11,
    generate: genG6Systems,
  },
  g6_statistics: {
    id: 'g6_statistics',
    title: '12. Статистика: среднее, медиана, размах (6 кл.)',
    quarter: 4,
    gradeNumber: 6,
    orderIndex: 12,
    generate: genG6Statistics,
  },
};

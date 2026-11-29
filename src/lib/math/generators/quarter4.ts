import { gcd } from '@/lib/math/utils';
import { QUARTER1_GENERATORS } from './quarter1';
import { QUARTER2_GENERATORS } from './quarter2';
import { QUARTER3_GENERATORS } from './quarter3';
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

/* ============================================================================
   47. Процент (связь процентов, десятичных и обыкновенных дробей)
   ============================================================================ */
function genPercentIntro(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    const p = rng.pick([5, 8, 10, 12, 15, 20, 25, 30, 35, 40, 45, 50, 60, 75, 80, 90]);
    const val = p / 100;
    const ans = fmtDec(val);

    return {
      signature: `q4-pi-dec-${p}`,
      kind: 'input',
      prompt: `Запиши **$${p}\\%$** в виде **десятичной дроби**:`,
      answer: ans,
      acceptedAnswers: decAccepted(val),
      placeholder: 'Например: 0,25',
      hint: `Раздели число процентов $${p}$ на $100$ (перенеси запятую на $2$ знака влево).`,
      steps: [
        `По определению $1\\% = 0,01$, значит $${p}\\% = ${p} : 100$.`,
        `Переносим запятую влево на $2$ знака → **$${ans}$**.`,
      ],
      visual: {
        kind: 'percent_grid',
        percent: p,
        label: `${p} из 100 клеток`,
      },
      skillLabel: 'Проценты → десятичная дробь',
    };
  }

  if (diff === 'standard') {
    if (rng.int(0, 1) === 0) {
      const p = rng.pick([4, 7, 15, 24, 30, 45, 60, 75, 85, 120]);
      const decStr = fmtDec(p / 100);
      return {
        signature: `q4-pi-fromdec-${p}`,
        kind: 'input',
        prompt: `Переведи десятичную дробь **$${decStr}$** в **проценты**:`,
        answer: `${p}%`,
        acceptedAnswers: [String(p)],
        placeholder: 'Например: 35%',
        hint: `Умножь дробь $${decStr}$ на $100$ (сдвинь запятую на $2$ знака вправо).`,
        steps: [
          `Чтобы перевести дробь в проценты, умножаем на $100\\%$.`,
          `$${decStr} \\cdot 100\\% = ${p}\\%$.`,
        ],
        skillLabel: 'Десятичная дробь → проценты',
      };
    }

    const fracPool: { n: number; d: number; p: number }[] = [
      { n: 1, d: 2, p: 50 },
      { n: 1, d: 4, p: 25 },
      { n: 3, d: 4, p: 75 },
      { n: 1, d: 5, p: 20 },
      { n: 2, d: 5, p: 40 },
      { n: 3, d: 5, p: 60 },
      { n: 4, d: 5, p: 80 },
      { n: 3, d: 10, p: 30 },
      { n: 7, d: 10, p: 70 },
      { n: 3, d: 20, p: 15 },
      { n: 7, d: 20, p: 35 },
      { n: 9, d: 25, p: 36 },
    ];
    const item = rng.pick(fracPool);
    return {
      signature: `q4-pi-fromfrac-${item.n}-${item.d}`,
      kind: 'input',
      prompt: `Сколько **процентов** составляет дробь $$\\frac{${item.n}}{${item.d}}$$`,
      answer: `${item.p}%`,
      acceptedAnswers: [String(item.p)],
      placeholder: 'Например: 75%',
      hint: `Приведи дробь к знаменателю $100$ (умножь числитель и знаменатель на $${100 / item.d}$).`,
      steps: [
        `Домножаем на $${100 / item.d}$: $\\frac{${item.n}}{${item.d}} = \\frac{${item.p}}{100}$.`,
        `Значит, это **$${item.p}\\%$**.`,
      ],
      skillLabel: 'Обыкновенная дробь → %',
    };
  }

  // pro: проценты в несократимую обыкновенную дробь
  const p = rng.pick([10, 15, 20, 25, 30, 35, 40, 45, 50, 60, 70, 75, 80, 90]);
  const g = gcd(p, 100);
  const rn = p / g;
  const rd = 100 / g;

  return {
    signature: `q4-pi-tofrac-${p}`,
    kind: 'input',
    prompt: `Представь **$${p}\\%$** в виде **несократимой обыкновенной дроби**:`,
    answer: `${rn}/${rd}`,
    placeholder: 'a/b',
    hint: `Запиши как $\\frac{${p}}{100}$ и сократи числитель и знаменатель на их НОД ($${g}$).`,
    steps: [
      `$${p}\\% = \\frac{${p}}{100}$.`,
      `Сокращаем на $${g}$: $\\frac{${p} : ${g}}{100 : ${g}} = \\frac{${rn}}{${rd}}$.`,
    ],
    skillLabel: 'Проценты → обыкновенная дробь',
  };
}

/* ============================================================================
   48. Нахождение процента от числа, процентного отношения и числа по проценту
   ============================================================================ */
function genPercentCalc(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    const p = rng.pick([10, 15, 20, 25, 30, 40, 50, 60, 75]);
    const base = rng.int(2, 12) * 20;
    const ans = (base * p) / 100;

    return {
      signature: `q4-pc-of-${p}-${base}`,
      kind: 'input',
      prompt: `Найди **$${p}\\%$** от числа **$${base}$**:`,
      answer: String(ans),
      placeholder: 'Ответ...',
      hint: `Раздели $${base}$ на $100$ (это $1\\%$) и умножь на $${p}$ — либо умножь $${base}$ на $${fmtDec(p / 100)}$.`,
      steps: [
        `$1\\%$ от $${base}$ равен $${base} : 100 = ${fmtDec(base / 100)}$.`,
        `Умножаем на $${p}$: $${fmtDec(base / 100)} \\cdot ${p} = ${ans}$.`,
      ],
      visual: {
        kind: 'percent_grid',
        percent: p,
        label: `${p}% от числа ${base}`,
      },
      skillLabel: 'Процент от числа',
    };
  }

  if (diff === 'standard') {
    const p = rng.pick([10, 15, 20, 25, 30, 40, 50, 60, 75, 80]);
    const total = rng.pick([20, 40, 60, 80, 120, 200]);
    const part = (total * p) / 100;

    return {
      signature: `q4-pc-ratio-${part}-${total}`,
      kind: 'input',
      prompt: `Сколько **процентов** составляет число **$${part}$** от числа **$${total}$**?`,
      answer: `${p}%`,
      acceptedAnswers: [String(p)],
      placeholder: 'Например: 25%',
      hint: `Раздели часть ($${part}$) на целое ($${total}$) и умножь на $100\\%$.`,
      steps: [
        `Составляем отношение: $\\frac{${part}}{${total}} \\cdot 100\\%$.`,
        `Вычисляем: $${fmtDec(part / total)} \\cdot 100\\% = ${p}\\%$.`,
      ],
      skillLabel: 'Процентное отношение',
    };
  }

  // pro: число по его проценту
  const p = rng.pick([10, 20, 25, 30, 40, 50, 60, 75, 80]);
  const whole = rng.int(2, 10) * 20;
  const part = (whole * p) / 100;

  return {
    signature: `q4-pc-whole-${p}-${part}`,
    kind: 'input',
    prompt: `Найди **всё число**, если его **$${p}\\%$** равны **$${part}$**:`,
    answer: String(whole),
    placeholder: 'Всё число...',
    hint: `Найди $1\\%$ (раздели $${part}$ на $${p}$), а затем умножь на $100$!`,
    steps: [
      `Находим $1\\%$ числа: $${part} : ${p} = ${fmtDec(part / p)}$.`,
      `Находим $100\\%$: $${fmtDec(part / p)} \\cdot 100 = ${whole}$.`,
    ],
    skillLabel: 'Число по его проценту',
  };
}

/* ============================================================================
   49. Решение текстовых задач на проценты
   ============================================================================ */
function genPercentWord(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    const price = rng.pick([2000, 3000, 4000, 5000, 6000, 8000, 10000]);
    const p = rng.pick([10, 15, 20, 25, 30]);
    const discount = (price * p) / 100;
    const finalPrice = price - discount;

    return {
      signature: `q4-pw-disc-${price}-${p}`,
      kind: 'input',
      prompt: `Рюкзак стоил **$${price}$ тенге**. На распродаже на него сделали скидку **$${p}\\%$**. Сколько тенге стал стоить рюкзак?`,
      answer: String(finalPrice),
      placeholder: 'тенге...',
      hint: `Сначала найди размер скидки ($${p}\\%$ от $${price}$), а затем вычти её из старой цены.`,
      steps: [
        `Размер скидки: $${price} : 100 \\cdot ${p} = ${discount}$ тг.`,
        `Новая цена: $${price} - ${discount} = ${finalPrice}$ тг.`,
      ],
      skillLabel: 'Задача на скидку (тг)',
    };
  }

  if (diff === 'standard') {
    const price = rng.pick([1200, 1600, 2000, 2400, 3000, 4000, 5000]);
    const p = rng.pick([10, 15, 20, 25]);
    const extra = (price * p) / 100;
    const finalPrice = price + extra;

    return {
      signature: `q4-pw-up-${price}-${p}`,
      kind: 'input',
      prompt: `Билет на поезд стоил **$${price}$ тенге**, а к праздникам подорожал на **$${p}\\%$**. Какой стала новая цена билета (в тенге)?`,
      answer: String(finalPrice),
      placeholder: 'тенге...',
      hint: `Найди надбавку ($${p}\\%$ от $${price}$) и прибавь её к прежней цене.`,
      steps: [
        `Наценка: $${price} : 100 \\cdot ${p} = ${extra}$ тг.`,
        `Новая цена: $${price} + ${extra} = ${finalPrice}$ тг.`,
      ],
      skillLabel: 'Повышение цены на %',
    };
  }

  // pro: восстановить исходную цену до скидки
  const orig = rng.pick([2000, 3000, 4000, 5000, 6000, 8000, 10000]);
  const p = rng.pick([10, 20, 25, 30, 40]);
  const remPct = 100 - p;
  const salePrice = (orig * remPct) / 100;

  return {
    signature: `q4-pw-orig-${orig}-${p}`,
    kind: 'input',
    prompt: `После скидки **$${p}\\%$** кроссовки стали стоить **$${salePrice}$ тенге**. Сколько тенге они стоили **до скидки**?`,
    answer: String(orig),
    placeholder: 'тенге...',
    hint: `После скидки $${p}\\%$ остаётся $100\\% - ${p}\\% = ${remPct}\\%$ цены. Значит $${salePrice}$ тг — это $${remPct}\\%$.`,
    steps: [
      `Цена со скидкой составляет $100\\% - ${p}\\% = ${remPct}\\%$ от старой цены.`,
      `Находим $1\\%$: $${salePrice} : ${remPct} = ${orig / 100}$ тг.`,
      `Старая цена ($100\\%$): $${orig / 100} \\cdot 100 = ${orig}$ тг.`,
    ],
    skillLabel: 'Обратная задача на скидку',
  };
}

/* ============================================================================
   50. Угол. Измерение и построение углов
   ============================================================================ */
function genAngles(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    const pool: { deg: number; kind: string }[] = [
      { deg: 25, kind: 'Острый' },
      { deg: 48, kind: 'Острый' },
      { deg: 75, kind: 'Острый' },
      { deg: 89, kind: 'Острый' },
      { deg: 90, kind: 'Прямой' },
      { deg: 91, kind: 'Тупой' },
      { deg: 115, kind: 'Тупой' },
      { deg: 145, kind: 'Тупой' },
      { deg: 175, kind: 'Тупой' },
      { deg: 180, kind: 'Развёрнутый' },
    ];
    const item = rng.pick(pool);

    return {
      signature: `q4-ang-kind-${item.deg}`,
      kind: 'choice',
      prompt: `Определи вид угла, градусная мера которого равна **$${item.deg}^\\circ$**:`,
      options: ['Острый', 'Прямой', 'Тупой', 'Развёрнутый'],
      answer: item.kind,
      hint: 'Острый: $< 90^\\circ$, прямой: $= 90^\\circ$, тупой: от $90^\\circ$ до $180^\\circ$, развёрнутый: $= 180^\\circ$.',
      steps: [
        `Сравниваем $${item.deg}^\\circ$ с $90^\\circ$ и $180^\\circ$.`,
        `Этот угол — **${item.kind.toLowerCase()}**.`,
      ],
      skillLabel: 'Классификация углов',
    };
  }

  if (diff === 'standard') {
    if (rng.int(0, 1) === 0) {
      const a = rng.pick([30, 35, 45, 55, 65, 70, 110, 125, 135, 145]);
      const ans = 180 - a;
      return {
        signature: `q4-ang-supp-${a}`,
        kind: 'input',
        prompt: `Два угла вместе образуют **развёрнутый угол** ($180^\\circ$). Один из них равен **$${a}^\\circ$**. Найди второй угол (в градусах):`,
        answer: `${ans}°`,
        acceptedAnswers: [String(ans)],
        placeholder: 'Например: 120°',
        hint: `Сумма углов равна $180^\\circ$ — вычти известный угол из $180^\\circ$.`,
        steps: [`$180^\\circ - ${a}^\\circ = ${ans}^\\circ$.`],
        visual: {
          kind: 'angle',
          degrees: a,
          label: `Известная часть развёрнутого угла (180° − ${a}° = ?)`,
        },
        skillLabel: 'Части развёрнутого угла',
      };
    }

    const a = rng.pick([20, 25, 32, 38, 45, 52, 64, 70]);
    const ans = 90 - a;
    return {
      signature: `q4-ang-comp-${a}`,
      kind: 'input',
      prompt: `Луч делит **прямой угол** ($90^\\circ$) на два угла. Один из них равен **$${a}^\\circ$**. Чему равен второй угол?`,
      answer: `${ans}°`,
      acceptedAnswers: [String(ans)],
      placeholder: 'Градусы...',
      hint: `Прямой угол равен $90^\\circ$ — вычти $${a}^\\circ$ из $90^\\circ$.`,
      steps: [`$90^\\circ - ${a}^\\circ = ${ans}^\\circ$.`],
      visual: {
        kind: 'angle',
        degrees: a,
        label: `Известная часть прямого угла (90° − ${a}° = ?)`,
      },
      skillLabel: 'Части прямого угла',
    };
  }

  // pro: на разность двух углов внутри 90° или 180°
  const total = rng.int(0, 1) === 0 ? 90 : 180;
  const small =
    total === 90 ? rng.int(15, 35) : rng.int(30, 70);
  const big = total - small;
  const diffDeg = big - small;

  return {
    signature: `q4-ang-diff-${total}-${diffDeg}`,
    kind: 'input',
    prompt: `Луч разделил угол в **$${total}^\\circ$** на два угла так, что один из них на **$${diffDeg}^\\circ$** больше другого. Найди **меньший** угол (в градусах):`,
    answer: `${small}°`,
    acceptedAnswers: [String(small)],
    placeholder: 'Градусы...',
    hint: `Уравняй углы: вычти разницу $${diffDeg}^\\circ$ из $${total}^\\circ$ и раздели результат пополам!`,
    steps: [
      `Убираем «лишнюю» разницу: $${total}^\\circ - ${diffDeg}^\\circ = ${total - diffDeg}^\\circ$.`,
      `Делим пополам: $${total - diffDeg}^\\circ : 2 = ${small}^\\circ$ (больший равен $${big}^\\circ$).`,
    ],
    skillLabel: 'Задача на части угла',
  };
}

/* ============================================================================
   51. Многоугольник
   ============================================================================ */
function genPolygons(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    const shapes = [
      { n: 3, name: 'равностороннего треугольника' },
      { n: 4, name: 'квадрата' },
      { n: 5, name: 'правильного пятиугольника' },
      { n: 6, name: 'правильного шестиугольника' },
      { n: 8, name: 'правильного восьмиугольника' },
    ];
    const sh = rng.pick(shapes);
    const a = rng.int(4, 16);
    const p = sh.n * a;

    return {
      signature: `q4-poly-reg-${sh.n}-${a}`,
      kind: 'input',
      prompt: `Найди периметр **${sh.name}** (в см), если каждая его сторона равна **$${a}$ см**:`,
      answer: String(p),
      placeholder: 'см...',
      hint: `У этого многоугольника $${sh.n}$ равных сторон — умножь $${a}$ на $${sh.n}$.`,
      steps: [`$P = ${sh.n} \\cdot ${a} = ${p}$ см.`],
      skillLabel: 'Периметр многоугольника',
    };
  }

  if (diff === 'standard') {
    if (rng.int(0, 1) === 0) {
      const a = rng.int(7, 15);
      const b = rng.int(7, 15);
      const minC = Math.abs(a - b) + 2;
      const maxC = a + b - 2;
      const c = rng.int(minC, Math.min(18, maxC));
      const p = a + b + c;

      return {
        signature: `q4-poly-tri-${a}-${b}-${c}`,
        kind: 'input',
        prompt: `Периметр треугольника равен **$${p}$ см**, а две его стороны равны **$${a}$ см** и **$${b}$ см**. Найди длину третьей стороны (в см):`,
        answer: String(c),
        placeholder: 'см...',
        hint: `Сложи две известные стороны и вычти их сумму из периметра $${p}$.`,
        steps: [
          `Сумма двух сторон: $${a} + ${b} = ${a + b}$ см.`,
          `Третья сторона: $${p} - ${a + b} = ${c}$ см.`,
        ],
        skillLabel: 'Неизвестная сторона треугольника',
      };
    }

    const n = rng.pick([4, 5, 6, 8]);
    const side = rng.int(5, 16);
    const p = n * side;
    const label =
      n === 4
        ? 'квадрата'
        : n === 5
          ? 'правильного пятиугольника'
          : n === 6
            ? 'правильного шестиугольника'
            : 'правильного восьмиугольника';

    return {
      signature: `q4-poly-side-${n}-${side}`,
      kind: 'input',
      prompt: `Периметр **${label}** равен **$${p}$ см**. Чему равна длина одной его стороны (в см)?`,
      answer: String(side),
      placeholder: 'см...',
      hint: `Раздели периметр $${p}$ на количество равных сторон ($${n}$).`,
      steps: [`$a = ${p} : ${n} = ${side}$ см.`],
      skillLabel: 'Сторона по периметру',
    };
  }

  // pro: стороны многоугольника выражены друг через друга
  const s1 = rng.int(8, 16);
  const d1 = rng.int(2, 6);
  const d2 = rng.int(1, 5);
  const s2 = s1 + d1;
  const s3 = s2 - d2;
  const p = s1 + s2 + s3;

  return {
    signature: `q4-poly-word-${s1}-${d1}-${d2}`,
    kind: 'input',
    prompt: `Первая сторона треугольника равна **$${s1}$ см**, вторая на **$${d1}$ см длиннее** первой, а третья на **$${d2}$ см короче** второй. Найди периметр треугольника (в см):`,
    answer: String(p),
    placeholder: 'см...',
    hint: `Найди по очереди вторую и третью стороны, а затем сложи все три длины.`,
    steps: [
      `Вторая сторона: $${s1} + ${d1} = ${s2}$ см.`,
      `Третья сторона: $${s2} - ${d2} = ${s3}$ см.`,
      `Периметр: $${s1} + ${s2} + ${s3} = ${p}$ см.`,
    ],
    skillLabel: 'Задача на периметр',
  };
}

/* ============================================================================
   52. Окружность. Круг. Круговой сектор
   ============================================================================ */
function genCircleSector(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    const r = rng.int(4, 24);
    const d = r * 2;
    if (rng.int(0, 1) === 0) {
      return {
        signature: `q4-circ-d-${r}`,
        kind: 'input',
        prompt: `Радиус окружности равен **$${r}$ см**. Найди её **диаметр** (в см):`,
        answer: String(d),
        placeholder: 'см...',
        hint: 'Диаметр в $2$ раза больше радиуса: $d = 2 \\cdot r$.',
        steps: [`$d = 2 \\cdot ${r} = ${d}$ см.`],
        skillLabel: 'Диаметр и радиус',
      };
    }

    return {
      signature: `q4-circ-r-${d}`,
      kind: 'input',
      prompt: `Диаметр круга равен **$${d}$ см**. Чему равен его **радиус** (в см)?`,
      answer: String(r),
      placeholder: 'см...',
      hint: 'Радиус равен половине диаметра: $r = d : 2$.',
      steps: [`$r = ${d} : 2 = ${r}$ см.`],
      skillLabel: 'Радиус по диаметру',
    };
  }

  if (diff === 'standard') {
    const dens = [3, 4, 5, 6, 8, 9, 10, 12];
    const k = rng.pick(dens);
    const coprimes = Array.from({ length: Math.min(4, k - 1) }, (_, i) => i + 1).filter(
      (m) => gcd(m, k) === 1
    );
    const m = rng.pick(coprimes);
    const deg = (360 / k) * m;

    return {
      signature: `q4-circ-sec-${m}-${k}`,
      kind: 'input',
      prompt: `Круговой сектор составляет **$\\frac{${m}}{${k}}$** всего круга. Найди градусную меру угла этого сектора:`,
      answer: `${deg}°`,
      acceptedAnswers: [String(deg)],
      placeholder: 'Градусы...',
      hint: `Полный круг равен $360^\\circ$. Раздели $360^\\circ$ на $${k}$ и умножь на $${m}$.`,
      steps: [
        `Полный круг: $360^\\circ$.`,
        `Угол сектора: $360^\\circ : ${k} \\cdot ${m} = ${360 / k}^\\circ \\cdot ${m} = ${deg}^\\circ$.`,
      ],
      skillLabel: 'Угол кругового сектора',
    };
  }

  // pro: круг разделён на 3 сектора
  const a = rng.int(12, 26) * 5; // 60..130
  const b = rng.int(10, 24) * 5; // 50..120
  const c = 360 - a - b;

  return {
    signature: `q4-circ-3sec-${a}-${b}`,
    kind: 'input',
    prompt: `Круг разделили на три сектора. Угол первого сектора равен **$${a}^\\circ$**, второго — **$${b}^\\circ$**. Найди угол третьего сектора (в градусах):`,
    answer: `${c}°`,
    acceptedAnswers: [String(c)],
    placeholder: 'Градусы...',
    hint: `Сумма углов всех секторов полного круга всегда равна $360^\\circ$.`,
    steps: [
      `Сумма двух известных секторов: $${a}^\\circ + ${b}^\\circ = ${a + b}^\\circ$.`,
      `Третий сектор: $360^\\circ - ${a + b}^\\circ = ${c}^\\circ$.`,
    ],
    skillLabel: 'Сумма секторов круга',
  };
}

/* ============================================================================
   53. Диаграммы (круговая, линейная, столбчатая)
   ============================================================================ */
function genDiagrams(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    const p = rng.pick([10, 15, 20, 25, 30, 35, 40, 45, 50, 60, 75]);
    const deg = (p * 360) / 100;

    return {
      signature: `q4-diag-p2d-${p}`,
      kind: 'input',
      prompt: `На круговой диаграмме сектор составляет **$${p}\\%$** от всех данных. Чему равен угол этого сектора (в градусах)?`,
      answer: `${deg}°`,
      acceptedAnswers: [String(deg)],
      placeholder: 'Например: 90°',
      hint: `Полный круг ($100\\%$) — это $360^\\circ$, значит $1\\% = 3,6^\\circ$. Умножь $${p}$ на $3,6$.`,
      steps: [
        `$1\\%$ круга равен $360^\\circ : 100 = 3,6^\\circ$.`,
        `Угол сектора: $${p} \\cdot 3,6^\\circ = ${deg}^\\circ$.`,
      ],
      skillLabel: 'Проценты → угол диаграммы',
    };
  }

  if (diff === 'standard') {
    const deg = rng.pick([36, 54, 72, 90, 108, 144, 180, 216, 270]);
    const p = Math.round((deg / 360) * 100);

    return {
      signature: `q4-diag-d2p-${deg}`,
      kind: 'input',
      prompt: `Угол выделенного сектора на круговой диаграмме равен **$${deg}^\\circ$**. Сколько это **процентов** от всего круга?`,
      answer: `${p}%`,
      acceptedAnswers: [String(p)],
      placeholder: 'Например: 25%',
      hint: `Раздели $${deg}^\\circ$ на $3,6^\\circ$ (или найди $\\frac{${deg}}{360} \\cdot 100\\%$).`,
      steps: [`$${deg}^\\circ : 360^\\circ \\cdot 100\\% = ${p}\\%$.`],
      skillLabel: 'Угол диаграммы → %',
    };
  }

  // pro: построить угол сектора по числу учеников
  const total = rng.pick([20, 30, 36, 40, 45, 60]);
  const unitDeg = 360 / total;
  const count = rng.int(3, Math.floor(total / 2));
  const deg = count * unitDeg;

  return {
    signature: `q4-diag-cnt-${count}-${total}`,
    kind: 'input',
    prompt: `В опросе участвовали **$${total}$** школьников. Из них **$${count}$** ребят выбрали шахматы. Какой угол (в градусах) займёт сектор «Шахматы» на круговой диаграмме?`,
    answer: `${deg}°`,
    acceptedAnswers: [String(deg)],
    placeholder: 'Градусы...',
    hint: `Найди, сколько градусов приходится на $1$ ученика ($360^\\circ : ${total}$), и умножь на $${count}$.`,
    steps: [
      `На $1$ ученика приходится $360^\\circ : ${total} = ${unitDeg}^\\circ$.`,
      `На $${count}$ учеников: $${count} \\cdot ${unitDeg}^\\circ = ${deg}^\\circ$.`,
    ],
    skillLabel: 'Расчёт сектора по данным',
  };
}

/* ============================================================================
   54. Способы представления статистических данных
   ============================================================================ */
function genStatistics(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    const mean = rng.int(5, 18);
    const d1 = rng.int(1, 4);
    const d2 = rng.int(1, 4);
    const nums = rng.shuffle([mean - d1, mean + d1, mean - d2, mean + d2]);
    const sum = mean * 4;

    return {
      signature: `q4-stat-mean-${nums.join('_')}`,
      kind: 'input',
      prompt: `Найди **среднее арифметическое** ряда чисел: $$${nums.join(';\\; ')}$$`,
      answer: String(mean),
      placeholder: 'Среднее...',
      hint: 'Сложи все $4$ числа и раздели полученную сумму на их количество ($4$).',
      steps: [
        `Сумма всех чисел: $${nums.join(' + ')} = ${sum}$.`,
        `Делим на количество ($4$): $${sum} : 4 = ${mean}$.`,
      ],
      skillLabel: 'Среднее арифметическое',
    };
  }

  if (diff === 'standard') {
    if (rng.int(0, 1) === 0) {
      const base = rng.int(4, 15);
      const nums = rng.shuffle([
        base,
        base + rng.int(2, 5),
        base + rng.int(6, 10),
        base + rng.int(11, 16),
        base + rng.int(17, 24),
      ]);
      const minV = Math.min(...nums);
      const maxV = Math.max(...nums);
      const range = maxV - minV;

      return {
        signature: `q4-stat-range-${minV}-${maxV}`,
        kind: 'input',
        prompt: `Найди **размах** набора данных (разность между наибольшим и наименьшим значением): $$${nums.join(';\\; ')}$$`,
        answer: String(range),
        placeholder: 'Размах...',
        hint: `Найди самое большое число ($${maxV}$) и самое маленькое ($${minV}$), затем вычти.`,
        steps: [
          `Наибольшее: $${maxV}$, наименьшее: $${minV}$.`,
          `Размах: $${maxV} - ${minV} = ${range}$.`,
        ],
        skillLabel: 'Размах ряда',
      };
    }

    const pool = rng.shuffle([4, 5, 6, 7, 8, 9, 10, 12]);
    const mode = pool[0];
    const nums = rng.shuffle([mode, mode, mode, pool[1], pool[2], pool[3]]);

    return {
      signature: `q4-stat-mode-${mode}-${pool[1]}`,
      kind: 'input',
      prompt: `Найди **моду** ряда чисел (значение, которое встречается чаще остальных): $$${nums.join(';\\; ')}$$`,
      answer: String(mode),
      placeholder: 'Мода...',
      hint: 'Посчитай, какое число повторяется в списке больше всего раз.',
      steps: [
        `Число **$${mode}$** встречается $3$ раза, а остальные — по $1$ разу.`,
        `Значит, мода равна **$${mode}$**.`,
      ],
      skillLabel: 'Мода ряда',
    };
  }

  // pro: восстановить пропущенное число по среднему арифметическому
  const mean = rng.int(7, 16);
  const d1 = rng.int(1, 5);
  const d2 = rng.int(1, 4);
  const all = rng.shuffle([mean - d1, mean + d1, mean - d2, mean + d2]);
  const hidden = all[3];
  const shown = all.slice(0, 3);
  const shownSum = shown.reduce((s, v) => s + v, 0);

  return {
    signature: `q4-stat-miss-${shown.join('_')}-${mean}`,
    kind: 'input',
    prompt: `Среднее арифметическое четырёх чисел **$${shown.join(',\\; ')}$ и $x$** равно **$${mean}$**. Найди неизвестное число $x$:`,
    answer: String(hidden),
    placeholder: 'x = ...',
    hint: `Сначала найди общую сумму всех четырёх чисел ($${mean} \\cdot 4$), а затем вычти сумму трёх известных!`,
    steps: [
      `Общая сумма всех $4$ чисел: $${mean} \\cdot 4 = ${mean * 4}$.`,
      `Сумма трёх известных: $${shown.join(' + ')} = ${shownSum}$.`,
      `Неизвестное число: $x = ${mean * 4} - ${shownSum} = ${hidden}$.`,
    ],
    skillLabel: 'Поиск числа по среднему',
  };
}

/* ============================================================================
   55. Прямоугольный параллелепипед (куб) и его развёртка
   ============================================================================ */
function genSolidNet(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    if (rng.int(0, 1) === 0) {
      const a = rng.int(2, 9);
      const b = rng.int(2, 8);
      const c = rng.int(2, 6);
      const v = a * b * c;
      return {
        signature: `q4-sol-vol-${a}-${b}-${c}`,
        kind: 'input',
        prompt: `Найди **объём** прямоугольного параллелепипеда (в $\\text{см}^3$) с измерениями **$${a}$ см, $${b}$ см и $${c}$ см**:`,
        answer: String(v),
        placeholder: 'см³...',
        hint: 'Используй формулу объёма: $V = a \\cdot b \\cdot c$.',
        steps: [`$V = ${a} \\cdot ${b} \\cdot ${c} = ${v}$ $\\text{см}^3$.`],
        skillLabel: 'Объём параллелепипеда',
      };
    }

    const facts = [
      { q: 'Сколько **граней** у прямоугольного параллелепипеда (куба)?', a: '6', h: 'Спереди, сзади, слева, справа, сверху и снизу.' },
      { q: 'Сколько **рёбер** у куба?', a: '12', h: 'По 4 ребра снизу, 4 сверху и 4 вертикальных.' },
      { q: 'Сколько **вершин** у прямоугольного параллелепипеда?', a: '8', h: '4 угла внизу и 4 угла наверху.' },
    ];
    const f = rng.pick(facts);
    return {
      signature: `q4-sol-fact-${f.a}`,
      kind: 'choice',
      prompt: f.q,
      options: ['4', '6', '8', '12'],
      answer: f.a,
      hint: f.h,
      steps: [`У любого прямоугольного параллелепипеда (и куба) ровно **$${f.a}$**. (${f.h})`],
      skillLabel: 'Элементы куба',
    };
  }

  if (diff === 'standard') {
    const a = rng.int(2, 8);
    if (rng.int(0, 1) === 0) {
      const area = 6 * a * a;
      return {
        signature: `q4-sol-csurf-${a}`,
        kind: 'input',
        prompt: `Ребро куба равно **$${a}$ см**. Найди **площадь всей развёртки** (поверхности) этого куба (в $\\text{см}^2$):`,
        answer: String(area),
        placeholder: 'см²...',
        hint: `У куба $6$ одинаковых квадратных граней площадью $a^2$ каждая: $S = 6 \\cdot a^2$.`,
        steps: [
          `Площадь одной грани: $${a} \\cdot ${a} = ${a * a}$ $\\text{см}^2$.`,
          `Всего граней $6$: $S = 6 \\cdot ${a * a} = ${area}$ $\\text{см}^2$.`,
        ],
        skillLabel: 'Площадь развёртки куба',
      };
    }

    const totalLen = 12 * a;
    return {
      signature: `q4-sol-cedge-${a}`,
      kind: 'input',
      prompt: `Сколько сантиметров проволоки понадобится, чтобы сделать каркас **куба** с ребром **$${a}$ см**?`,
      answer: String(totalLen),
      placeholder: 'см...',
      hint: 'У куба ровно $12$ одинаковых рёбер — умножь длину ребра на $12$.',
      steps: [`Сумма длин всех рёбер: $L = 12 \\cdot ${a} = ${totalLen}$ см.`],
      skillLabel: 'Сумма длин рёбер куба',
    };
  }

  // pro: площадь поверхности прямоугольного параллелепипеда
  const a = rng.int(3, 8);
  const b = rng.int(2, 7);
  const c = rng.int(2, 6);
  const s = 2 * (a * b + b * c + a * c);

  return {
    signature: `q4-sol-psurf-${a}-${b}-${c}`,
    kind: 'input',
    prompt: `Найди **площадь поверхности** (развёртки) коробки размерами **$${a}$ см × $${b}$ см × $${c}$ см** (в $\\text{см}^2$):`,
    answer: String(s),
    placeholder: 'см²...',
    hint: `Каждая грань встречается дважды: $S = 2 \\cdot (ab + bc + ac)$.`,
    steps: [
      `Площади трёх разных граней: $${a}\\cdot${b}=${a * b}$, $${b}\\cdot${c}=${b * c}$, $${a}\\cdot${c}=${a * c}$.`,
      `Умножаем их сумму на $2$: $2 \\cdot (${a * b} + ${b * c} + ${a * c}) = 2 \\cdot ${a * b + b * c + a * c} = ${s}$ $\\text{см}^2$.`,
    ],
    skillLabel: 'Площадь поверхности коробки',
  };
}

/* ============================================================================
   56. Задачи на разрезание и складывание фигур
   ============================================================================ */
function genCutFold(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  if (diff === 'base') {
    const s = rng.pick([2, 3, 4, 5]);
    const cols = rng.int(2, 5);
    const rows = rng.int(2, 4);
    const a = s * cols;
    const b = s * rows;
    const count = cols * rows;

    return {
      signature: `q4-cf-cut-${a}-${b}-${s}`,
      kind: 'input',
      prompt: `Прямоугольный лист бумаги размерами **$${a}$ см × $${b}$ см** разрезали на квадраты со стороной **$${s}$ см**. Сколько квадратов получилось?`,
      answer: String(count),
      placeholder: 'Штук...',
      hint: `Посчитай, сколько квадратов помещается по длине ($${a} : ${s}$) и по ширине ($${b} : ${s}$), затем перемножь.`,
      steps: [
        `По длине: $${a} : ${s} = ${cols}$ шт., по ширине: $${b} : ${s} = ${rows}$ шт.`,
        `Всего квадратов: $${cols} \\cdot ${rows} = ${count}$ шт.`,
      ],
      skillLabel: 'Разрезание на квадраты',
    };
  }

  if (diff === 'standard') {
    // Классическая ловушка: сложили k квадратов в ряд — внутренние стороны не входят в периметр!
    const k = rng.pick([2, 3, 4]);
    const a = rng.int(3, 10);
    const len = k * a;
    const perim = 2 * (len + a);

    return {
      signature: `q4-cf-row-${k}-${a}`,
      kind: 'input',
      prompt: `Из **$${k}$** одинаковых квадратов со стороной **$${a}$ см** сложили в ряд один прямоугольник. Найди **периметр** этого прямоугольника (в см):`,
      answer: String(perim),
      placeholder: 'см...',
      hint: `Осторожно: внутренние стыки не входят в периметр! Найди длину ($${k} \\cdot ${a}$) и ширину ($${a}$) нового прямоугольника.`,
      steps: [
        `Длина прямоугольника: $${k} \\cdot ${a} = ${len}$ см, ширина: $${a}$ см.`,
        `Периметр: $P = 2 \\cdot (${len} + ${a}) = ${perim}$ см.`,
      ],
      skillLabel: 'Складывание фигур',
    };
  }

  // pro: вырезали квадрат из прямоугольника
  const a = rng.int(8, 16);
  const b = rng.int(6, 12);
  const s = rng.int(2, Math.min(a, b) - 2);
  const remArea = a * b - s * s;

  return {
    signature: `q4-cf-hole-${a}-${b}-${s}`,
    kind: 'input',
    prompt: `Из прямоугольного листа картона **$${a}$ см × $${b}$ см** вырезали квадрат со стороной **$${s}$ см**. Найди **площадь оставшейся части** (в $\\text{см}^2$):`,
    answer: String(remArea),
    placeholder: 'см²...',
    hint: `Найди площадь всего прямоугольника ($${a} \\cdot ${b}$) и вычти площадь вырезанного квадрата ($${s}^2$).`,
    steps: [
      `Площадь прямоугольника: $${a} \\cdot ${b} = ${a * b}$ $\\text{см}^2$.`,
      `Площадь вырезанного квадрата: $${s} \\cdot ${s} = ${s * s}$ $\\text{см}^2$.`,
      `Осталось: $${a * b} - ${s * s} = ${remArea}$ $\\text{см}^2$.`,
    ],
    skillLabel: 'Площадь фигуры с вырезом',
  };
}

/* ============================================================================
   57. СОЧ за 4 четверть (микс тем 47–56)
   ============================================================================ */
function genQ4Soch(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  const pool = [
    genPercentIntro,
    genPercentCalc,
    genPercentWord,
    genAngles,
    genPolygons,
    genCircleSector,
    genDiagrams,
    genStatistics,
    genSolidNet,
    genCutFold,
  ];
  return rng.pick(pool)(diff, rng);
}

/* ============================================================================
   58. Итоговое повторение курса 5 класса (выражения, делимость, дроби, работа, %)
   ============================================================================ */
function genFinalReview(diff: TaskDifficulty, rng: MathRng): GeneratedTask {
  const pool = [
    QUARTER1_GENERATORS.q1_expressions.generate,
    QUARTER1_GENERATORS.q1_equations.generate,
    QUARTER1_GENERATORS.q1_div_rules.generate,
    QUARTER1_GENERATORS.q1_gcd_lcm.generate,
    QUARTER2_GENERATORS.q2_add_sub_frac.generate,
    QUARTER2_GENERATORS.q2_mul_frac.generate,
    QUARTER3_GENERATORS.q3_joint_work.generate,
    QUARTER3_GENERATORS.q3_dec_add_sub.generate,
    QUARTER3_GENERATORS.q3_sets_venn_word.generate,
    genPercentCalc,
    genPercentWord,
    genSolidNet,
  ];
  return rng.pick(pool)(diff, rng);
}

export const QUARTER4_GENERATORS: Record<string, GeneratorEntry> = {
  q4_percent_intro: {
    id: 'q4_percent_intro',
    title: '47. Процент и дроби',
    quarter: 4,
    generate: genPercentIntro,
  },
  q4_percent_calc: {
    id: 'q4_percent_calc',
    title: '48. Процент от числа, отношение и целое',
    quarter: 4,
    generate: genPercentCalc,
  },
  q4_percent_word: {
    id: 'q4_percent_word',
    title: '49. Текстовые задачи на проценты',
    quarter: 4,
    generate: genPercentWord,
  },
  q4_angles: {
    id: 'q4_angles',
    title: '50. Углы и их измерение',
    quarter: 4,
    generate: genAngles,
  },
  q4_polygons: {
    id: 'q4_polygons',
    title: '51. Многоугольники и периметр',
    quarter: 4,
    generate: genPolygons,
  },
  q4_circle_sector: {
    id: 'q4_circle_sector',
    title: '52. Окружность, круг и сектор',
    quarter: 4,
    generate: genCircleSector,
  },
  q4_diagrams: {
    id: 'q4_diagrams',
    title: '53. Диаграммы (градусы и проценты)',
    quarter: 4,
    generate: genDiagrams,
  },
  q4_statistics: {
    id: 'q4_statistics',
    title: '54. Статистика (среднее, размах, мода)',
    quarter: 4,
    generate: genStatistics,
  },
  q4_solid_net: {
    id: 'q4_solid_net',
    title: '55. Параллелепипед, куб и развёртка',
    quarter: 4,
    generate: genSolidNet,
  },
  q4_cut_fold: {
    id: 'q4_cut_fold',
    title: '56. Разрезание и складывание фигур',
    quarter: 4,
    generate: genCutFold,
  },
  q4_soch: {
    id: 'q4_soch',
    title: '57. Микс 4-й четверти (СОЧ)',
    quarter: 4,
    generate: genQ4Soch,
  },
  q4_final_review: {
    id: 'q4_final_review',
    title: '58. Итоговое повторение 5 класса',
    quarter: 4,
    generate: genFinalReview,
  },
};
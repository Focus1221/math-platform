import {
  generateFreshTask,
  isTaskAnswerCorrect,
  type GeneratedTask,
} from '@/lib/math/generators';

export interface DailyChallenge {
  dateIso: string;
  badgeLabel: string;
  title: string;
  task: GeneratedTask;
  rewardXp: number;
}

const DAILY_CURATED_TASKS: Array<{ title: string; task: GeneratedTask }> = [
  {
    title: 'Лестница на пятый этаж',
    task: {
      signature: 'daily::logic::stairs',
      kind: 'input',
      prompt:
        'Алихан поднимается с 1-го этажа на 3-й за $36$ секунд. За сколько секунд он поднимется с 1-го этажа на 5-й с той же скоростью?',
      answer: '72',
      acceptedAnswers: ['72 сек', '72 с'],
      placeholder: 'Число секунд',
      hint: 'Посчитай количество пролётов между этажами: с 1-го на 3-й всего 2 пролёта!',
      steps: [
        'С 1-го на 3-й этаж — это $3 - 1 = 2$ лестничных пролёта.',
        'Один пролёт занимает $36 : 2 = 18$ секунд.',
        'С 1-го на 5-й этаж — это $5 - 1 = 4$ пролёта.',
        '$4 \\cdot 18 = 72$ секунды.',
      ],
      skillLabel: 'Олимпиадная логика',
    },
  },
  {
    title: 'Тайна трёх последовательных чисел',
    task: {
      signature: 'daily::logic::consec3',
      kind: 'input',
      prompt:
        'Сумма трёх последовательных натуральных чисел равна $84$. Найди **наибольшее** из этих чисел.',
      answer: '29',
      placeholder: 'Введи число',
      hint: 'Среднее из трёх последовательных чисел равно их сумме, делённой на 3.',
      steps: [
        'Среднее число равно $84 : 3 = 28$.',
        'Тогда три числа — это $27$, $28$ и $29$.',
        'Наибольшее из них — $29$.',
      ],
      skillLabel: 'Числа и закономерности',
    },
  },
  {
    title: 'Шоколадка и дроби',
    task: {
      signature: 'daily::frac::chocolate',
      kind: 'input',
      prompt:
        'Айдана съела $\\dfrac{1}{3}$ плитки шоколада, а потом ещё $\\dfrac{1}{2}$ **остатка**, после чего осталось $6$ долек. Сколько долек было во всей плитке?',
      answer: '18',
      placeholder: 'Сколько долек?',
      hint: 'Решай с конца: после первого раза осталась часть, половину которой составляют 6 долек.',
      steps: [
        'После второго раза осталась половина остатка, и это $6$ долек. Значит, остаток был $6 \\cdot 2 = 12$ долек.',
        'Этот остаток составляет $1 - \\dfrac{1}{3} = \\dfrac{2}{3}$ всей плитки.',
        'Тогда $\\dfrac{1}{3}$ плитки — это $12 : 2 = 6$ долек, а вся плитка — $6 \\cdot 3 = 18$ долек.',
      ],
      skillLabel: 'Дроби · Решение с конца',
    },
  },
  {
    title: 'Загадка про возраст',
    task: {
      signature: 'daily::logic::age',
      kind: 'input',
      prompt:
        'Сейчас маме $34$ года, а дочке $10$ лет. Через сколько лет мама будет ровно в $2$ раза старше дочки?',
      answer: '14',
      placeholder: 'Через сколько лет?',
      hint: 'Разница в возрасте никогда не меняется: сейчас она равна $34 - 10 = 24$ года.',
      steps: [
        'Разница в возрасте: $34 - 10 = 24$ года.',
        'Когда мама будет в 2 раза старше дочки, возраст дочки станет равен этой разнице — $24$ года.',
        'До этого пройдёт $24 - 10 = 14$ лет (маме будет $48$, дочке $24$).',
      ],
      skillLabel: 'Текстовые задачи',
    },
  },
  {
    title: 'Скидка и наценка',
    task: {
      signature: 'daily::percent::discount',
      kind: 'input',
      prompt:
        'Рюкзак стоил $8000$ тенге. Сначала его цену снизили на $25\\%$, а затем новую цену снизили ещё на $10\\%$. Сколько тенге стал стоить рюкзак?',
      answer: '5400',
      acceptedAnswers: ['5400 тг', '5 400'],
      placeholder: 'Цена в тенге',
      hint: 'Сначала найди цену после скидки 25%, а потом бери 10% уже от новой цены.',
      steps: [
        '$25\\%$ от $8000$ — это $2000$. Новая цена: $8000 - 2000 = 6000$ тг.',
        '$10\\%$ от $6000$ — это $600$ тг.',
        'Итоговая цена: $6000 - 600 = 5400$ тг.',
      ],
      skillLabel: 'Проценты в жизни',
    },
  },
  {
    title: 'Быстрый счёт Гаусса',
    task: {
      signature: 'daily::logic::gauss20',
      kind: 'input',
      prompt:
        'Вычисли удобным способом сумму всех натуральных чисел от $1$ до $20$: $$1 + 2 + 3 + \\dots + 20$$',
      answer: '210',
      placeholder: 'Сумма',
      hint: 'Сложи пары с краёв: $(1 + 20) + (2 + 19) + \\dots$. Сколько таких пар?',
      steps: [
        'Разбиваем числа на пары с краёв: $1+20=21$, $2+19=21$, …, $10+11=21$.',
        'Всего получается $20 : 2 = 10$ пар.',
        'Сумма равна $21 \\cdot 10 = 210$.',
      ],
      skillLabel: 'Смекалка и счёт',
    },
  },
  {
    title: 'Распил бревна',
    task: {
      signature: 'daily::logic::logs',
      kind: 'input',
      prompt:
        'Плотник распилил бревно на $8$ равных частей. На каждый распил уходит $4$ минуты. Сколько минут заняла вся работа?',
      answer: '28',
      acceptedAnswers: ['28 мин'],
      placeholder: 'Сколько минут?',
      hint: 'Чтобы получить 8 частей, нужно сделать не 8 распилов, а на 1 меньше!',
      steps: [
        'Для получения $8$ частей нужно сделать $8 - 1 = 7$ распилов.',
        'Время работы: $7 \\cdot 4 = 28$ минут.',
      ],
      skillLabel: 'Олимпиадная логика',
    },
  },
  {
    title: 'Два поезда навстречу',
    task: {
      signature: 'daily::motion::trains',
      kind: 'input',
      prompt:
        'Из Астаны и Алматы навстречу друг другу одновременно выехали два поезда со скоростями $85\\text{ км/ч}$ и $95\\text{ км/ч}$. Через сколько часов расстояние между ними сократится на $540\\text{ км}$?',
      answer: '3',
      acceptedAnswers: ['3 ч', '3 часа'],
      placeholder: 'Число часов',
      hint: 'При встречном движении скорости складываются — найди скорость сближения.',
      steps: [
        'Скорость сближения: $85 + 95 = 180\\text{ км/ч}$.',
        'Время: $540 : 180 = 3$ часа.',
      ],
      skillLabel: 'Задачи на движение',
    },
  },
  {
    title: 'Угол между стрелками часов',
    task: {
      signature: 'daily::geom::clock',
      kind: 'input',
      prompt:
        'Чему равен меньший угол (в градусах) между часовой и минутной стрелками ровно в $4:00$?',
      answer: '120',
      acceptedAnswers: ['120°'],
      placeholder: 'Градусы',
      hint: 'Весь круг — это $360°$, а на циферблате 12 часовых делений.',
      steps: [
        'Одно часовое деление составляет $360° : 12 = 30°$.',
        'В $4:00$ между стрелками ровно $4$ деления.',
        'Угол равен $4 \\cdot 30° = 120°$.',
      ],
      skillLabel: 'Геометрия и углы',
    },
  },
  {
    title: 'Секрет делимости на 9',
    task: {
      signature: 'daily::div::digit9',
      kind: 'input',
      prompt:
        'Какую цифру нужно поставить вместо звёздочки в числе $47*5$, чтобы оно делилось на $9$?',
      answer: '2',
      placeholder: 'Одна цифра',
      hint: 'Число делится на 9, если сумма его цифр делится на 9.',
      steps: [
        'Сумма известных цифр: $4 + 7 + 5 = 16$.',
        'Ближайшее большее число, кратное $9$, — это $18$.',
        'Недостающая цифра: $18 - 16 = 2$.',
      ],
      skillLabel: 'Признаки делимости',
    },
  },
  {
    title: 'Периметр склеенных квадратов',
    task: {
      signature: 'daily::geom::squares',
      kind: 'input',
      prompt:
        'Два одинаковых квадрата со стороной $7\\text{ см}$ приставили вплотную друг к другу так, что получился прямоугольник. Найди периметр этого прямоугольника (в см).',
      answer: '42',
      acceptedAnswers: ['42 см'],
      placeholder: 'Периметр в см',
      hint: 'Длина прямоугольника стала $14\\text{ см}$, а ширина осталась $7\\text{ см}$.',
      steps: [
        'Стороны получившегося прямоугольника: $a = 7 + 7 = 14\\text{ см}$ и $b = 7\\text{ см}$.',
        'Периметр: $P = 2 \\cdot (14 + 7) = 2 \\cdot 21 = 42\\text{ см}$.',
      ],
      skillLabel: 'Наглядная геометрия',
    },
  },
  {
    title: 'Совместная работа за компьютерами',
    task: {
      signature: 'daily::work::joint',
      kind: 'input',
      prompt:
        'Первый принтер печатает все билеты за $6$ часов, а второй — за $3$ часа. За сколько часов они напечатают все билеты, работая вместе?',
      answer: '2',
      acceptedAnswers: ['2 ч', '2 часа'],
      placeholder: 'Сколько часов?',
      hint: 'Найди, какую часть работы каждый принтер выполняет за 1 час, и сложи дроби.',
      steps: [
        'За 1 час первый делает $\\dfrac{1}{6}$ работы, второй — $\\dfrac{1}{3} = \\dfrac{2}{6}$.',
        'Вместе за 1 час: $\\dfrac{1}{6} + \\dfrac{2}{6} = \\dfrac{3}{6} = \\dfrac{1}{2}$ работы.',
        'Значит, всю работу они выполнят за $1 : \\dfrac{1}{2} = 2$ часа.',
      ],
      skillLabel: 'Совместная работа',
    },
  },
];

const DAILY_GEN_POOL = [
  'q1_equations',
  'q1_gcd_lcm',
  'q2_add_sub_frac',
  'q2_mul_frac',
  'q3_dec_add_sub',
  'q3_dec_mul_dec',
  'q4_percent_calc',
  'q4_angles',
  'q3_sets_venn_word',
  'q1_sequences',
];

function hashDateIso(dateIso: string): number {
  let h = 2166136261;
  for (let i = 0; i < dateIso.length; i++) {
    h ^= dateIso.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function getDailyChallenge(dateIso: string): DailyChallenge {
  const seed = hashDateIso(dateIso);
  const dayNum = Number(dateIso.slice(-2)) || 1;

  // Чередуем авторские олимпиадные мини-задачи и процедурные задачи повышенного уровня
  if (dayNum % 2 === 1) {
    const picked = DAILY_CURATED_TASKS[seed % DAILY_CURATED_TASKS.length];
    return {
      dateIso,
      badgeLabel: '🌟 Мини-олимпиада дня',
      title: picked.title,
      task: picked.task,
      rewardXp: 30,
    };
  }

  const genId = DAILY_GEN_POOL[seed % DAILY_GEN_POOL.length];
  const task = generateFreshTask(genId, 'standard', [], seed + 97);
  return {
    dateIso,
    badgeLabel: '⚡ Блиц-вызов дня',
    title: task.skillLabel || 'Вызов дня',
    task,
    rewardXp: 30,
  };
}

export function verifyDailyChallengeAnswer(
  dateIso: string,
  userInput: string
): boolean {
  const challenge = getDailyChallenge(dateIso);
  return isTaskAnswerCorrect(userInput, challenge.task);
}

import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';

// Читаем .env.local вручную (как в seed-grade5.mjs)
const envPath = path.resolve('.env.local');
if (fs.existsSync(envPath)) {
  const envText = fs.readFileSync(envPath, 'utf8');
  for (const line of envText.split('\n')) {
    const match = line.trim().match(/^([^#=]+)=(.*)$/);
    if (match && !process.env[match[1].trim()]) {
      process.env[match[1].trim()] = match[2].trim();
    }
  }
}

if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
  console.error(
    'Не заданы NEXT_PUBLIC_SUPABASE_URL и SUPABASE_SERVICE_ROLE_KEY (.env.local)'
  );
  process.exit(1);
}

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

const GRADE6_TOPICS = [
  {
    id: 1,
    quarter: 1,
    section: '1.1 Отношения и пропорции',
    title: 'Отношения, пропорции и основное свойство пропорции',
    dates: 'Сентябрь',
    hours: 14,
    simType: 'g6_ratios',
    objectives: [
      '6.1.2.1 усвоить понятие отношения двух чисел;',
      '6.1.2.4 знать и применять основное свойство пропорции;',
      '6.5.1.1 распознавать и решать задачи на прямую и обратную пропорциональность.',
    ],
    theory:
      '### Главное о пропорциях\n**Пропорция** — это равенство двух отношений: $$\\frac{a}{b} = \\frac{c}{d} \\iff a \\cdot d = b \\cdot c$$\n\n- **Прямая пропорциональность**: во сколько раз увеличивается одна величина, во столько же раз увеличивается другая.\n- **Обратная пропорциональность**: во сколько раз увеличивается одна величина, во столько же раз уменьшается другая.',
    hw: [
      {
        type: 'input',
        question: 'Реши пропорцию и найди $x$: $$\\dfrac{3}{5} = \\dfrac{x}{20}$$',
        correctAnswer: '12',
        points: 2,
      },
      {
        type: 'input',
        question: '4 рабочих выполняют заказ за 6 дней. За сколько дней этот же заказ выполнят 3 рабочих?',
        correctAnswer: '8',
        points: 2,
      },
    ],
  },
  {
    id: 2,
    quarter: 1,
    section: '1.1 Отношения и пропорции',
    title: 'Масштаб. Длина окружности и площадь круга',
    dates: 'Сентябрь',
    hours: 12,
    simType: 'g6_scale_circle',
    objectives: [
      '6.1.1.5 усвоить понятие масштаба и применять его при работе с картой;',
      '6.3.3.3 знать и применять формулу длины окружности $C = 2\\pi R$;',
      '6.3.3.4 знать и применять формулу площади круга $S = \\pi R^2$.',
    ],
    theory:
      '### Формулы темы\n- **Масштаб**: отношение длины отрезка на карте к длине соответствующего отрезка на местности ($100\\,000\\text{ см} = 1\\text{ км}$).\n- **Длина окружности**: $$C = 2\\pi R = \\pi d, \\quad \\pi \\approx 3{,}14$$\n- **Площадь круга**: $$S = \\pi R^2$$',
    hw: [
      {
        type: 'input',
        question: 'Найди длину окружности радиусом $R = 5\\text{ см}$ ($\\pi \\approx 3{,}14$).',
        correctAnswer: '31,4',
        points: 2,
      },
    ],
  },
  {
    id: 3,
    quarter: 1,
    section: '1.2 Рациональные числа',
    title: 'Рациональные числа, модуль числа и сравнение',
    dates: 'Октябрь',
    hours: 16,
    simType: 'g6_rational_intro',
    objectives: [
      '6.1.1.8 усвоить понятие рационального числа и противоположных чисел;',
      '6.1.1.9 знать определение модуля числа и находить его значение;',
      '6.1.2.12 сравнивать рациональные числа.',
    ],
    theory:
      '### Модуль и сравнение\n**Модуль числа** $|a|$ — это расстояние от начала отсчёта $0$ до точки $a$ на координатной прямой (всегда $\\ge 0$).\n\n- Из двух отрицательных чисел **больше** то, у которого модуль **меньше**: $-3 > -8$.',
    hw: [
      {
        type: 'input',
        question: 'Вычисли: $|-14| + |-6|$.',
        correctAnswer: '20',
        points: 2,
      },
    ],
  },
  {
    id: 4,
    quarter: 2,
    section: '2.1 Действия над рациональными числами',
    title: 'Сложение и вычитание рациональных чисел',
    dates: 'Ноябрь',
    hours: 14,
    simType: 'g6_rational_add_sub',
    objectives: [
      '6.1.2.13 выполнять сложение рациональных чисел с одинаковыми и разными знаками;',
      '6.1.2.14 выполнять вычитание рациональных чисел.',
    ],
    theory:
      '### Правила знаков\n- Чтобы вычесть число, прибавь противоположное ему: $$a - b = a + (-b), \\quad a - (-b) = a + b$$',
    hw: [
      {
        type: 'input',
        question: 'Вычисли: $-12 - (-7)$.',
        correctAnswer: '-5',
        points: 2,
      },
    ],
  },
  {
    id: 5,
    quarter: 2,
    section: '2.1 Действия над рациональными числами',
    title: 'Умножение и деление рациональных чисел',
    dates: 'Ноябрь–Декабрь',
    hours: 14,
    simType: 'g6_rational_mul_div',
    objectives: [
      '6.1.2.15 выполнять умножение рациональных чисел;',
      '6.1.2.16 выполнять деление рациональных чисел.',
    ],
    theory:
      '### Умножение и деление со знаками\n- $(- ) \\cdot (-) = (+)$\n- $(- ) \\cdot (+) = (-)$\n- Чётная степень отрицательного числа положительна, нечётная — отрицательна.',
    hw: [
      {
        type: 'input',
        question: 'Вычисли: $(-6) \\cdot (-8)$.',
        correctAnswer: '48',
        points: 2,
      },
    ],
  },
  {
    id: 6,
    quarter: 2,
    section: '2.2 Алгебраические выражения',
    title: 'Алгебраические выражения, раскрытие скобок и подобные слагаемые',
    dates: 'Декабрь',
    hours: 14,
    simType: 'g6_algebra_expr',
    objectives: [
      '6.2.1.5 знать правила раскрытия скобок;',
      '6.2.1.7 приводить подобные слагаемые в алгебраических выражениях.',
    ],
    theory:
      '### Раскрытие скобок\n- Если перед скобками «+», знаки внутри сохраняются.\n- Если перед скобками «−», все знаки внутри меняются на противоположные.\n- $a(b + c) = ab + ac$.',
    hw: [
      {
        type: 'input',
        question: 'Найди значение выражения $3(x - 2) + 5$ при $x = 4$.',
        correctAnswer: '11',
        points: 2,
      },
    ],
  },
  {
    id: 7,
    quarter: 3,
    section: '3.1 Линейные уравнения',
    title: 'Линейные уравнения с одной переменной',
    dates: 'Январь',
    hours: 16,
    simType: 'g6_linear_eq',
    objectives: [
      '6.2.2.2 знать определение линейного уравнения с одной переменной;',
      '6.2.2.3 решать линейные уравнения с одной переменной.',
    ],
    theory:
      '### Алгоритм решения\n1. Раскрой скобки (если есть).\n2. Перенеси слагаемые с $x$ влево, а числа вправо, **меняя знак**.\n3. Приведи подобные и раздели на коэффициент при $x$.',
    hw: [
      {
        type: 'input',
        question: 'Реши уравнение: $5x - 7 = 2x + 8$.',
        correctAnswer: '5',
        points: 2,
      },
    ],
  },
  {
    id: 8,
    quarter: 3,
    section: '3.2 Линейные неравенства',
    title: 'Линейные неравенства с одной переменной и числовые промежутки',
    dates: 'Февраль',
    hours: 16,
    simType: 'g6_inequalities',
    objectives: [
      '6.2.2.10 решать линейные неравенства с одной переменной;',
      '6.2.2.8 изображать числовые промежутки на координатной прямой.',
    ],
    theory:
      '### Главное правило неравенств\nПри умножении или делении обеих частей неравенства на **отрицательное** число знак неравенства меняется на противоположный!',
    hw: [
      {
        type: 'input',
        question: 'Найди наименьшее целое решение неравенства $2x + 1 > 9$.',
        correctAnswer: '5',
        points: 2,
      },
    ],
  },
  {
    id: 9,
    quarter: 3,
    section: '3.3 Координатная плоскость',
    title: 'Координатная плоскость, четверти и симметрия фигур',
    dates: 'Март',
    hours: 14,
    simType: 'g6_coord_plane',
    objectives: [
      '6.3.1.2 знать понятие координатной плоскости и строить точку по координатам;',
      '6.3.1.6 находить координаты точек, симметричных относительно осей координат.',
    ],
    theory:
      '### Четверти и симметрия\n- I: $(+; +)$, II: $(-; +)$, III: $(-; -)$, IV: $(+; -)$.\n- Симметрия относительно $Ox$: $(x; y) \\to (x; -y)$.\n- Симметрия относительно $Oy$: $(x; y) \\to (-x; y)$.',
    hw: [
      {
        type: 'input',
        question: 'Найди длину отрезка $AB$, если $A(-2; 3)$ и $B(5; 3)$.',
        correctAnswer: '7',
        points: 2,
      },
    ],
  },
  {
    id: 10,
    quarter: 4,
    section: '4.1 Зависимости между величинами',
    title: 'Линейная функция y = kx + b и её график',
    dates: 'Апрель',
    hours: 14,
    simType: 'g6_linear_func',
    objectives: [
      '6.2.1.12 знать определение линейной функции и строить её график;',
      '6.5.2.10 находить значение функции по аргументу и аргумент по значению функции.',
    ],
    theory:
      '### Линейная функция\n$$y = kx + b$$\nГрафиком является **прямая**. Число $k$ — угловой коэффициент, $b$ — точка пересечения с осью $Oy$.',
    hw: [
      {
        type: 'input',
        question: 'Дана функция $y = 3x - 4$. Найди $y$ при $x = 5$.',
        correctAnswer: '11',
        points: 2,
      },
    ],
  },
  {
    id: 11,
    quarter: 4,
    section: '4.2 Системы линейных уравнений',
    title: 'Системы линейных уравнений с двумя переменными',
    dates: 'Апрель–Май',
    hours: 16,
    simType: 'g6_systems',
    objectives: [
      '6.2.2.19 решать системы линейных уравнений способом подстановки и сложения;',
      '6.5.1.7 решать текстовые задачи с помощью составления систем уравнений.',
    ],
    theory:
      '### Способы решения систем\n1. **Способ подстановки**: выразить одну переменную через другую.\n2. **Способ сложения**: сложить или вычесть уравнения так, чтобы одна переменная исчезла.',
    hw: [
      {
        type: 'input',
        question: 'Реши систему и найди $x$: $\\begin{cases} x + y = 10 \\\\ x - y = 4 \\end{cases}$',
        correctAnswer: '7',
        points: 2,
      },
    ],
  },
  {
    id: 12,
    quarter: 4,
    section: '4.3 Статистические данные',
    title: 'Среднее арифметическое, мода, медиана и размах ряда',
    dates: 'Май',
    hours: 10,
    simType: 'g6_statistics',
    objectives: [
      '6.4.3.1 знать определения среднего арифметического, размаха, медианы и моды;',
      '6.4.3.2 вычислять статистические числовые характеристики.',
    ],
    theory:
      '### 4 характеристики ряда\n- **Среднее арифметическое**: сумма всех чисел, делённая на их количество.\n- **Размах**: разница между наибольшим и наименьшим.\n- **Медиана**: серединное число упорядоченного ряда.\n- **Мода**: самое часто встречающееся число.',
    hw: [
      {
        type: 'input',
        question: 'Найди медиану ряда чисел: $12;\\; 4;\\; 9;\\; 15;\\; 7$.',
        correctAnswer: '9',
        points: 2,
      },
    ],
  },
];

async function seedGrade6() {
  const { data: course, error: courseErr } = await supabase
    .from('courses')
    .upsert(
      {
        slug: 'math-6',
        grade_number: 6,
        subject: 'Математика',
        title: 'Математика · 6 класс',
        academic_year: '2026–2027',
        total_hours: 170,
        is_published: true,
      },
      { onConflict: 'slug' }
    )
    .select()
    .single();

  if (courseErr) throw courseErr;

  await supabase.from('topics').delete().eq('course_id', course.id);

  for (const t of GRADE6_TOPICS) {
    const { data: topicRow, error: tErr } = await supabase
      .from('topics')
      .insert({
        course_id: course.id,
        order_index: t.id,
        quarter: t.quarter,
        section: t.section,
        title: t.title,
        dates: t.dates,
        hours: t.hours,
        objectives: t.objectives,
        theory_md: t.theory,
        sim_type: t.simType,
        badges: ['6 класс'],
        is_assessment: false,
        value_key: 'adal',
        value_example: '',
      })
      .select()
      .single();

    if (tErr) throw tErr;

    for (let idx = 0; idx < t.hw.length; idx++) {
      const hw = t.hw[idx];
      const { data: hwRow, error: hErr } = await supabase
        .from('homework_tasks')
        .insert({
          topic_id: topicRow.id,
          order_index: idx + 1,
          type: hw.type,
          question_md: hw.question,
          options: [],
          points: hw.points || 2,
        })
        .select()
        .single();

      if (hErr) throw hErr;

      if (hw.correctAnswer) {
        const { error: kErr } = await supabase
          .from('homework_answer_keys')
          .insert({
            task_id: hwRow.id,
            correct_answer: String(hw.correctAnswer),
          });
        if (kErr) throw kErr;
      }
    }
  }

  console.log(
    `Готово! Курс 6 класса (${GRADE6_TOPICS.length} тем с теорией, тренажёрами и ДЗ) загружен в Supabase.`
  );
}

seedGrade6().catch((err) => {
  console.error('Ошибка импорта 6 класса:', err);
  process.exit(1);
});

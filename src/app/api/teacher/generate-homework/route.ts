import { NextResponse } from 'next/server';
import { requireTeacher } from '@/lib/auth/teacherAccess';
import { callGemini, extractJsonValues } from '@/lib/ai/gemini';
import { checkRateLimit } from '@/lib/security/rateLimit';
import { isHomeworkAnswerMatch } from '@/lib/homework/checkAnswer';

export const maxDuration = 60;

const GEN_HW_LIMIT = 25;
const GEN_HW_WINDOW_SEC = 3600;

interface DraftGenTask {
  type: 'test' | 'input' | 'open';
  difficulty: 'base' | 'standard' | 'pro';
  points: number;
  question_md: string;
  options: string[];
  correct_answer: string;
  solution_hint: string;
}

const HOMEWORK_SCHEMA = {
  type: 'OBJECT',
  properties: {
    tasks: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          type: { type: 'STRING', enum: ['test', 'input', 'open'] },
          difficulty: { type: 'STRING', enum: ['base', 'standard', 'pro'] },
          points: { type: 'INTEGER' },
          question_md: { type: 'STRING' },
          options: { type: 'ARRAY', items: { type: 'STRING' } },
          correct_answer: { type: 'STRING' },
          solution_hint: { type: 'STRING' },
        },
        required: [
          'type',
          'difficulty',
          'points',
          'question_md',
          'options',
          'correct_answer',
          'solution_hint',
        ],
      },
    },
  },
  required: ['tasks'],
};

function escapeTagContent(text: string): string {
  return text.replace(/</g, '‹').replace(/>/g, '›');
}

function collectRawTasks(values: unknown[]): unknown[] {
  const list: unknown[] = [];
  for (const val of values) {
    if (Array.isArray(val)) {
      list.push(...val);
    } else if (val && typeof val === 'object') {
      const obj = val as Record<string, unknown>;
      if (Array.isArray(obj.tasks)) {
        list.push(...obj.tasks);
      } else if (typeof obj.question_md === 'string') {
        list.push(obj);
      }
    }
  }
  return list;
}

function sanitizeTasks(raw: unknown): DraftGenTask[] {
  if (!Array.isArray(raw)) return [];
  const tasks: DraftGenTask[] = [];

  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;

    const rawType = String(obj.type || 'test');
    const type: DraftGenTask['type'] =
      rawType === 'input' || rawType === 'open' ? rawType : 'test';

    const rawDiff = String(obj.difficulty || 'standard');
    const difficulty: DraftGenTask['difficulty'] =
      rawDiff === 'base' || rawDiff === 'pro' ? rawDiff : 'standard';

    const question_md = String(obj.question_md || '').trim();
    if (!question_md) continue;

    const options =
      type === 'test' && Array.isArray(obj.options)
        ? obj.options.map((o) => String(o).trim()).filter(Boolean).slice(0, 4)
        : [];

    let finalType: DraftGenTask['type'] =
      type === 'test' && options.length < 2 ? 'input' : type;

    let correct_answer =
      finalType === 'open' ? '' : String(obj.correct_answer ?? '').trim();

    if (
      finalType === 'test' &&
      options.length >= 2 &&
      !options.includes(correct_answer)
    ) {
      const stripDollar = (s: string) => s.replace(/^\$+|\$+$/g, '').trim();
      const matched = options.find(
        (opt) =>
          isHomeworkAnswerMatch(opt, correct_answer, true) ||
          isHomeworkAnswerMatch(
            stripDollar(opt),
            stripDollar(correct_answer),
            true
          )
      );
      if (matched) {
        correct_answer = matched;
      } else if (correct_answer) {
        finalType = 'input';
      } else {
        correct_answer = options[0];
      }
    }

    const rawPoints = Number(obj.points);
    const points =
      Number.isFinite(rawPoints) && rawPoints >= 1 && rawPoints <= 10
        ? Math.round(rawPoints)
        : difficulty === 'base'
          ? 1
          : difficulty === 'pro'
            ? 3
            : 2;

    tasks.push({
      type: finalType,
      difficulty,
      points,
      question_md,
      options: finalType === 'test' ? options : [],
      correct_answer,
      solution_hint: String(obj.solution_hint || '').trim(),
    });
  }

  return tasks;
}

export async function POST(request: Request) {
  try {
    const ctx = await requireTeacher();
    if (!ctx) {
      return NextResponse.json(
        { error: 'Доступ только для учителя' },
        { status: 403 }
      );
    }

    const rate = await checkRateLimit(
      `gen_hw:${ctx.userId}`,
      GEN_HW_LIMIT,
      GEN_HW_WINDOW_SEC
    );
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Превышен часовой лимит генерации ДЗ. Попробуйте чуть позже.' },
        { status: 429 }
      );
    }

    const body = await request.json();
    const topicId = String(body.topicId || '').trim();
    const count = Number(body.count) === 5 ? 5 : 3;
    const extraWish = String(body.extraWish || '').trim().slice(0, 500);

    if (!topicId) {
      return NextResponse.json(
        { error: 'Не указан ID темы' },
        { status: 400 }
      );
    }

    const { data: topic } = await ctx.admin
      .from('topics')
      .select('id, title, section, objectives, value_example, theory_md')
      .eq('id', topicId)
      .single();

    if (!topic) {
      return NextResponse.json({ error: 'Тема не найдена' }, { status: 404 });
    }

    const objectivesText = Array.isArray(topic.objectives)
      ? topic.objectives.join('; ')
      : '';

    const safeWish = escapeTagContent(
      extraWish || 'Сделай интересные, понятные и корректные по математике задачи.'
    );

    const prompt = `Ты — опытный учитель математики в Казахстане. Составь разноуровневый комплект домашнего задания из ${count} задач на русском языке.

Тема урока: "${topic.title}"
Раздел: "${topic.section}"
Цели обучения (ЦО): "${objectivesText}"
Жизненный контекст: "${topic.value_example || ''}"
Конспект: "${(topic.theory_md || '').slice(0, 1000)}"

<teacher_wish>
${safeWish}
</teacher_wish>

Состав комплекта из ${count} заданий:
${
  count === 3
    ? '- 1 задание уровня "base" (type: "test", 1 балл)\n- 1 задание уровня "standard" (type: "input", 2 балла)\n- 1 задание уровня "pro" (type: "open", 3 балла)'
    : '- 2 задания уровня "base" (type: "test", по 1 баллу)\n- 2 задания уровня "standard" (type: "input", по 2 балла)\n- 1 задание уровня "pro" (type: "open", 3 балла)'
}

Правила формата:
- Формулы пиши в LaTeX внутри одинарных долларов, например $\\frac{3}{4}$ или $25\\%$.
- Для type: "test" укажи 4 варианта в "options", и "correct_answer" должен точно совпадать с одним из вариантов.
- Для type: "input" правильный ответ в "correct_answer" должен быть коротким числом или дробью (например: "42", "3/4", "2,5"); в "options" передай [].
- Для type: "open" в "options" передай [], в "correct_answer" передай "".
- В "solution_hint" напиши короткую наводящую подсказку на случай ошибки.
- Обязательно перепроверь арифметику каждого задания!`;

    const result = await callGemini({
      parts: [{ text: prompt }],
      temperature: 0.6,
      thinkingLevel: 'MEDIUM',
      maxOutputTokens: 8192,
      responseMimeType: 'application/json',
      responseSchema: HOMEWORK_SCHEMA,
      timeoutMs: 25_000,
      totalBudgetMs: 54_000,
      logLabel: 'Gemini homework',
    });

    if (!result.ok) {
      return NextResponse.json(
        { error: result.error },
        { status: result.httpStatus }
      );
    }

    const jsonValues = extractJsonValues(result.text);
    const tasks = sanitizeTasks(collectRawTasks(jsonValues));

    if (tasks.length === 0) {
      return NextResponse.json(
        { error: 'ИИ вернул пустой список заданий. Попробуй ещё раз.' },
        { status: 500 }
      );
    }

    return NextResponse.json({ tasks });
  } catch (err) {
    console.error('generate-homework error:', err);
    return NextResponse.json(
      { error: 'Не удалось сгенерировать ДЗ. Попробуйте чуть позже.' },
      { status: 500 }
    );
  }
}
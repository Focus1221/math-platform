import { NextResponse } from 'next/server';
import { requireTeacher } from '@/lib/auth/teacherAccess';
import { callGemini, extractJsonValues } from '@/lib/ai/gemini';
import { checkRateLimit } from '@/lib/security/rateLimit';
import type { LessonSlide, SlideType, SlideVisual } from '@/types/db';

export const maxDuration = 60;

const GEN_SLIDES_LIMIT = 20;
const GEN_SLIDES_WINDOW_SEC = 3600;

const VALID_TYPES: SlideType[] = [
  'intro',
  'concept',
  'example',
  'trap',
  'quiz',
  'summary',
];

const SLIDES_SCHEMA = {
  type: 'OBJECT',
  properties: {
    slides: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          type: {
            type: 'STRING',
            enum: ['intro', 'concept', 'example', 'trap', 'quiz', 'summary'],
          },
          title: { type: 'STRING' },
          body_md: { type: 'STRING' },
          visual: {
            type: 'OBJECT',
            nullable: true,
            properties: {
              kind: {
                type: 'STRING',
                enum: [
                  'formula_hero',
                  'fraction_bar',
                  'number_line',
                  'percent_grid',
                  'angle',
                  'venn',
                  'compare',
                ],
              },
              formula: { type: 'STRING' },
              caption: { type: 'STRING' },
              numerator: { type: 'INTEGER' },
              denominator: { type: 'INTEGER' },
              compareNumerator: { type: 'INTEGER' },
              compareDenominator: { type: 'INTEGER' },
              label: { type: 'STRING' },
              min: { type: 'NUMBER' },
              max: { type: 'NUMBER' },
              points: {
                type: 'ARRAY',
                items: {
                  type: 'OBJECT',
                  properties: {
                    value: { type: 'NUMBER' },
                    label: { type: 'STRING' },
                    highlight: { type: 'BOOLEAN' },
                  },
                  required: ['value', 'label'],
                },
              },
              jump: {
                type: 'OBJECT',
                properties: {
                  from: { type: 'NUMBER' },
                  to: { type: 'NUMBER' },
                  label: { type: 'STRING' },
                },
                required: ['from', 'to'],
              },
              percent: { type: 'INTEGER' },
              degrees: { type: 'INTEGER' },
              leftLabel: { type: 'STRING' },
              rightLabel: { type: 'STRING' },
              leftItems: { type: 'ARRAY', items: { type: 'STRING' } },
              rightItems: { type: 'ARRAY', items: { type: 'STRING' } },
              bothItems: { type: 'ARRAY', items: { type: 'STRING' } },
              leftTitle: { type: 'STRING' },
              leftText: { type: 'STRING' },
              rightTitle: { type: 'STRING' },
              rightText: { type: 'STRING' },
            },
            required: ['kind'],
          },
          steps: { type: 'ARRAY', items: { type: 'STRING' } },
          wrong_md: { type: 'STRING' },
          right_md: { type: 'STRING' },
          quiz_options: { type: 'ARRAY', items: { type: 'STRING' } },
          quiz_correct_index: { type: 'INTEGER' },
          quiz_explanation: { type: 'STRING' },
          takeaways: { type: 'ARRAY', items: { type: 'STRING' } },
        },
        required: ['type', 'title', 'body_md'],
      },
    },
  },
  required: ['slides'],
};

function escapeTagContent(text: string): string {
  return text.replace(/</g, '‹').replace(/>/g, '›');
}

function collectRawSlides(values: unknown[]): unknown[] {
  const list: unknown[] = [];
  for (const val of values) {
    if (Array.isArray(val)) {
      list.push(...val);
    } else if (val && typeof val === 'object') {
      const obj = val as Record<string, unknown>;
      if (Array.isArray(obj.slides)) {
        list.push(...obj.slides);
      } else if (typeof obj.title === 'string' && typeof obj.body_md === 'string') {
        list.push(obj);
      }
    }
  }
  return list;
}

function sanitizeVisual(raw: unknown): SlideVisual | null {
  if (!raw || typeof raw !== 'object') return null;
  const v = raw as Record<string, unknown>;
  const kind = String(v.kind || '');

  if (kind === 'formula_hero' && typeof v.formula === 'string' && v.formula.trim()) {
    return {
      kind: 'formula_hero',
      formula: v.formula.trim(),
      caption: typeof v.caption === 'string' ? v.caption.trim() : undefined,
    };
  }
  if (kind === 'fraction_bar') {
    const den = Math.max(1, Math.min(16, Number(v.denominator) || 4));
    const num = Math.max(0, Math.min(den, Number(v.numerator) || 1));
    const hasCompare =
      v.compareDenominator !== undefined && v.compareNumerator !== undefined;
    return {
      kind: 'fraction_bar',
      numerator: num,
      denominator: den,
      label: typeof v.label === 'string' ? v.label.trim() : undefined,
      ...(hasCompare
        ? {
            compareDenominator: Math.max(
              1,
              Math.min(16, Number(v.compareDenominator) || 4)
            ),
            compareNumerator: Math.max(0, Number(v.compareNumerator) || 1),
          }
        : {}),
    };
  }
  if (kind === 'number_line') {
    const min = Number(v.min ?? 0);
    const max = Number(v.max ?? 10);
    const points = Array.isArray(v.points)
      ? v.points
          .filter((p) => p && typeof p === 'object')
          .map((p) => {
            const obj = p as Record<string, unknown>;
            return {
              value: Number(obj.value ?? 0),
              label: String(obj.label ?? obj.value ?? ''),
              highlight: obj.highlight !== false,
            };
          })
          .slice(0, 6)
      : [];
    const jumpObj =
      v.jump && typeof v.jump === 'object'
        ? (v.jump as Record<string, unknown>)
        : null;
    return {
      kind: 'number_line',
      min: Number.isFinite(min) ? min : 0,
      max: Number.isFinite(max) && max > min ? max : min + 10,
      points,
      ...(jumpObj
        ? {
            jump: {
              from: Number(jumpObj.from ?? min),
              to: Number(jumpObj.to ?? max),
              label:
                typeof jumpObj.label === 'string'
                  ? jumpObj.label.trim()
                  : undefined,
            },
          }
        : {}),
    };
  }
  if (kind === 'percent_grid') {
    return {
      kind: 'percent_grid',
      percent: Math.max(0, Math.min(100, Number(v.percent) || 25)),
      label: typeof v.label === 'string' ? v.label.trim() : undefined,
    };
  }
  if (kind === 'angle') {
    return {
      kind: 'angle',
      degrees: Math.max(5, Math.min(355, Number(v.degrees) || 60)),
      label: typeof v.label === 'string' ? v.label.trim() : undefined,
    };
  }
  if (kind === 'venn') {
    return {
      kind: 'venn',
      leftLabel: String(v.leftLabel || 'A'),
      rightLabel: String(v.rightLabel || 'B'),
      leftItems: Array.isArray(v.leftItems) ? v.leftItems.map(String).slice(0, 4) : [],
      rightItems: Array.isArray(v.rightItems) ? v.rightItems.map(String).slice(0, 4) : [],
      bothItems: Array.isArray(v.bothItems) ? v.bothItems.map(String).slice(0, 4) : [],
    };
  }
  if (kind === 'compare') {
    return {
      kind: 'compare',
      leftTitle: String(v.leftTitle || 'Случай 1'),
      leftText: String(v.leftText || ''),
      rightTitle: String(v.rightTitle || 'Случай 2'),
      rightText: String(v.rightText || ''),
    };
  }

  return null;
}

function sanitizeSlides(raw: unknown): LessonSlide[] {
  if (!Array.isArray(raw)) return [];
  const result: LessonSlide[] = [];

  for (let i = 0; i < raw.length; i++) {
    const item = raw[i];
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const rawType = String(obj.type || 'concept') as SlideType;
    const type: SlideType = VALID_TYPES.includes(rawType) ? rawType : 'concept';
    const title = String(obj.title || `Слайд ${i + 1}`).trim();
    const body_md = String(obj.body_md || '').trim();

    const slide: LessonSlide = {
      id: `s-${Date.now()}-${i}`,
      type,
      title,
      body_md,
      visual: sanitizeVisual(obj.visual),
    };

    if (Array.isArray(obj.steps) && obj.steps.length > 0) {
      slide.steps = obj.steps.map(String).filter(Boolean).slice(0, 6);
    }
    if (typeof obj.wrong_md === 'string' && obj.wrong_md.trim()) {
      slide.wrong_md = obj.wrong_md.trim();
    }
    if (typeof obj.right_md === 'string' && obj.right_md.trim()) {
      slide.right_md = obj.right_md.trim();
    }
    if (Array.isArray(obj.quiz_options) && obj.quiz_options.length >= 2) {
      slide.quiz_options = obj.quiz_options.map(String).slice(0, 4);
      const cIdx = Number(obj.quiz_correct_index ?? 0);
      slide.quiz_correct_index =
        cIdx >= 0 && cIdx < slide.quiz_options.length ? cIdx : 0;
      if (typeof obj.quiz_explanation === 'string') {
        slide.quiz_explanation = obj.quiz_explanation.trim();
      }
    }
    if (Array.isArray(obj.takeaways) && obj.takeaways.length > 0) {
      slide.takeaways = obj.takeaways.map(String).filter(Boolean).slice(0, 5);
    }

    result.push(slide);
  }

  return result;
}

export async function POST(request: Request) {
  try {
    const ctx = await requireTeacher();
    if (!ctx) {
      return NextResponse.json({ error: 'Доступ только для учителя' }, { status: 403 });
    }

    const rate = await checkRateLimit(
      `gen_slides:${ctx.userId}`,
      GEN_SLIDES_LIMIT,
      GEN_SLIDES_WINDOW_SEC
    );
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Превышен часовой лимит генерации презентаций. Попробуйте чуть позже.' },
        { status: 429 }
      );
    }

    const body = await request.json();
    const topicId = String(body.topicId || '').trim();
    const extraWish = String(body.extraWish || '').trim().slice(0, 500);

    if (!topicId) {
      return NextResponse.json({ error: 'Не указан ID темы' }, { status: 400 });
    }

    const { data: topic } = await ctx.admin
      .from('topics')
      .select('id, title, section, objectives, value_example, theory_md, sim_type')
      .eq('id', topicId)
      .single();

    if (!topic) {
      return NextResponse.json({ error: 'Тема не найдена' }, { status: 404 });
    }

    const objectivesText = Array.isArray(topic.objectives)
      ? topic.objectives.join('; ')
      : '';

    const safeWish = escapeTagContent(
      extraWish || 'Сделай максимально наглядно, интересно и живо, без канцеляризма.'
    );

    const prompt = `Ты — талантливый учитель математики в Казахстане и автор интерактивных уроков в стиле Brilliant.org и Учи.ру.
Составь ЖИВУЮ, ПОНЯТНУЮ и НАСЫЩЕННУЮ ПОЛЬЗОЙ интерактивную слайд-презентацию из 6–7 слайдов на русском языке.

Тема урока: "${topic.title}"
Раздел: "${topic.section}"
Цели обучения (ЦО): "${objectivesText}"
Жизненный контекст: "${topic.value_example || ''}"
Текущий конспект (если есть): "${(topic.theory_md || '').slice(0, 1200)}"

<teacher_wish>
${safeWish}
</teacher_wish>

Требования к структуре массива "slides":
1. Слайд 1 (type: "intro"): яркий жизненный заход (жизненная ситуация из Казахстана — тенге, школа, спорт, пицца, поездки), почему тема полезна.
2. Слайд 2 (type: "concept"): главное правило простым языком + обязательно добавь наглядный блок "visual".
3. Слайд 3 (type: "example"): подробный пошаговый разбор красивого примера — заполни массив "steps" (3–4 понятных шага) и при возможности "visual".
4. Слайд 4 (type: "quiz"): интерактивная мини-проверка понимания прямо внутри урока (заполни "quiz_options" — 4 варианта, "quiz_correct_index" от 0 до 3, и доброжелательное "quiz_explanation").
5. Слайд 5 (type: "trap"): разбор самой частой ошибки учеников — заполни "wrong_md" (как ошибаются) и "right_md" (как надо).
6. Слайд 6 (type: "quiz"): вторая мини-проверка чуть интереснее (практическая или с маленькой хитростью).
7. Слайд 7 (type: "summary"): шпаргалка-итог — заполни массив "takeaways" (3–4 коротких правила, которые легко запомнить).

Формулы пиши в LaTeX внутри одинарных долларов, например: $\\frac{3}{4}$, $25\\%$, $a + b = b + a$.
Доступные виды поля "visual" (заполняй только поля выбранного kind, либо null если схема не нужна):
- formula_hero: formula, caption
- fraction_bar: numerator, denominator, label, (опционально compareNumerator, compareDenominator)
- number_line: min, max, points ([{ value, label, highlight }]), (опционально jump: { from, to, label })
- percent_grid: percent (0..100), label
- angle: degrees (5..355), label
- venn: leftLabel, rightLabel, leftItems, bothItems, rightItems
- compare: leftTitle, leftText, rightTitle, rightText`;

    const result = await callGemini({
      parts: [{ text: prompt }],
      temperature: 0.7,
      thinkingLevel: 'MEDIUM',
      maxOutputTokens: 16384,
      responseMimeType: 'application/json',
      responseSchema: SLIDES_SCHEMA,
      timeoutMs: 30_000,
      totalBudgetMs: 54_000,
      logLabel: 'Gemini slides',
    });

    if (!result.ok) {
      return NextResponse.json(
        { error: result.error },
        { status: result.httpStatus }
      );
    }

    const jsonValues = extractJsonValues(result.text);
    const slides = sanitizeSlides(collectRawSlides(jsonValues));

    if (slides.length === 0) {
      return NextResponse.json(
        { error: 'ИИ вернул пустой набор слайдов. Попробуй сгенерировать снова.' },
        { status: 500 }
      );
    }

    return NextResponse.json({ slides });
  } catch (err) {
    console.error('generate-slides error:', err);
    return NextResponse.json(
      { error: 'Не удалось сгенерировать презентацию. Попробуйте чуть позже.' },
      { status: 500 }
    );
  }
}
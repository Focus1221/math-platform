import { NextResponse } from 'next/server';
import { requireTeacher } from '@/lib/auth/teacherAccess';
import { callGemini, extractJsonValues } from '@/lib/ai/gemini';
import { checkRateLimit } from '@/lib/security/rateLimit';
import { sanitizeKspRubric } from '@/lib/ksp/rubric';

export const maxDuration = 60;

const RUBRIC_SCHEMA = {
  type: 'OBJECT',
  properties: {
    stages: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          title: { type: 'STRING' },
          isGroup: { type: 'BOOLEAN' },
          groupNames: { type: 'ARRAY', items: { type: 'STRING' } },
          descriptors: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                short: { type: 'STRING' },
                label: { type: 'STRING' },
                max: { type: 'INTEGER' },
              },
              required: ['short', 'label', 'max'],
            },
          },
        },
        required: ['title', 'descriptors'],
      },
    },
  },
  required: ['stages'],
};

function stripHtmlToPlainText(raw: string): string {
  return raw
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(?:tr|p|div|h1|h2|h3|li)>/gi, '\n')
    .replace(/<\/(?:td|th)>/gi, ' | ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export async function POST(request: Request) {
  try {
    const ctx = await requireTeacher();
    if (!ctx) {
      return NextResponse.json({ error: 'Доступ только для учителя' }, { status: 403 });
    }

    const rate = await checkRateLimit(`parse_ksp:${ctx.userId}`, 20, 3600);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Превышен часовой лимит ИИ-разбора КСП. Попробуйте чуть позже.' },
        { status: 429 }
      );
    }

    const body = await request.json();
    const rawText = String(body.kspText || '').trim();
    if (rawText.length < 30) {
      return NextResponse.json(
        { error: 'Вставьте текст КСП или загрузите HTML/TXT-файл КСП.' },
        { status: 400 }
      );
    }

    const cleaned = stripHtmlToPlainText(rawText).slice(0, 18_000);

    const prompt = `Извлеки из этого КСП (краткосрочного плана урока по Приказу № 130, Казахстан) структурированный лист формативного оценивания (ФО) по дескрипторам.

Правила:
1. Включай ТОЛЬКО те этапы урока, где выставляются баллы (игнорируй оргмомент и устную разминку без баллов).
2. Сохраняй точные баллы из КСП (обычно сумма всех max = 10 баллов).
3. В "short" пиши сверхкороткую метку для заголовка столбца таблицы (до 10 символов, например: "1А (×)", "2 Ош.", "3 Дел.", "4A").
4. В "label" пиши понятную полную формулировку дескриптора.
5. Если этап групповой — ставь "isGroup": true, а в "groupNames" укажи названия групп из КСП (если они названы).
6. Верни строго JSON по схеме.

<ksp_document>
${cleaned.replace(/</g, '‹').replace(/>/g, '›')}
</ksp_document>`;

    const result = await callGemini({
      parts: [{ text: prompt }],
      temperature: 0.15,
      thinkingLevel: 'MEDIUM',
      maxOutputTokens: 6144,
      responseMimeType: 'application/json',
      responseSchema: RUBRIC_SCHEMA,
      timeoutMs: 25_000,
      totalBudgetMs: 50_000,
      logLabel: 'Gemini KSP parse',
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.httpStatus });
    }

    const values = extractJsonValues(result.text);
    const parsed = values.find((v) => v && typeof v === 'object' && !Array.isArray(v));
    const rubric = sanitizeKspRubric(parsed);

    if (!rubric) {
      return NextResponse.json(
        { error: 'Не удалось выделить дескрипторы из текста КСП. Попробуйте вставить таблицу «Ход урока» целиком.' },
        { status: 422 }
      );
    }

    return NextResponse.json({ rubric });
  } catch (err) {
    console.error('parse-ksp-rubric error:', err);
    return NextResponse.json({ error: 'Ошибка ИИ-разбора КСП' }, { status: 500 });
  }
}
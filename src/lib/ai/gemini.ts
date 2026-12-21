export const GEMINI_MODELS = [
  'gemini-4-hydrogen',
  'gemini-3.8-flash',
  'gemini-3.6-flash',
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
] as const;

export type GeminiThinkingLevel = 'LOW' | 'MEDIUM' | 'HIGH';

export interface GeminiPart {
  text?: string;
  thought?: boolean;
  inlineData?: {
    mimeType: string;
    data: string;
  };
}

export interface GeminiResponse {
  candidates?: {
    finishReason?: string;
    content?: {
      parts?: GeminiPart[];
    };
  }[];
}

export interface CallGeminiOptions {
  parts: GeminiPart[];
  systemInstruction?: string;
  temperature?: number;
  maxOutputTokens?: number;
  /** Уровень размышлений для Gemini 3/4 (по умолчанию LOW, чтобы Hydrogen не уходил в HIGH) */
  thinkingLevel?: GeminiThinkingLevel;
  responseMimeType?: 'application/json' | 'text/plain';
  responseSchema?: Record<string, unknown>;
  logLabel?: string;
  models?: readonly string[];
  /** Таймаут одной попытки (мс) */
  timeoutMs?: number;
  /** Общий бюджет времени на всю цепочку фолбэков (мс), чтобы уложиться в maxDuration = 60s */
  totalBudgetMs?: number;
}

export type CallGeminiResult =
  | {
      ok: true;
      data: GeminiResponse;
      text: string;
      model: string;
    }
  | {
      ok: false;
      status: number;
      httpStatus: number;
      error: string;
      attempts: string[];
    };

export function getGeminiApiKey(): string {
  return (process.env.GEMINI_API_KEY || '')
    .trim()
    .replace(/^["']|["']$/g, '');
}

function resolveModelChain(explicit?: readonly string[]): string[] {
  const base = explicit ? [...explicit] : [...GEMINI_MODELS];
  const envModel = (process.env.GEMINI_MODEL || '')
    .trim()
    .replace(/^["']|["']$/g, '');
  if (!envModel) return base;
  return [envModel, ...base.filter((m) => m !== envModel)];
}

function isGemini4Model(model: string): boolean {
  return /^gemini-(?:4|helium)/i.test(model);
}

function buildGeminiPayload(
  model: string,
  options: CallGeminiOptions,
  includeThinkingConfig: boolean
): string {
  const generationConfig: Record<string, unknown> = {
    maxOutputTokens: options.maxOutputTokens ?? 4096,
  };

  // Модели Gemini 4 игнорируют sampling-параметры (temperature/topP/topK),
  // поэтому передаём temperature только фолбэкам семейства Gemini 3.x.
  if (!isGemini4Model(model)) {
    generationConfig.temperature = options.temperature ?? 0.6;
  }

  if (includeThinkingConfig) {
    generationConfig.thinkingConfig = {
      thinkingLevel: options.thinkingLevel ?? 'LOW',
    };
  }

  if (options.responseMimeType) {
    generationConfig.responseMimeType = options.responseMimeType;
  }
  if (options.responseSchema) {
    generationConfig.responseSchema = options.responseSchema;
  }

  const payload: Record<string, unknown> = {
    contents: [{ role: 'user', parts: options.parts }],
    generationConfig,
  };
  if (options.systemInstruction) {
    payload.systemInstruction = {
      parts: [{ text: options.systemInstruction }],
    };
  }

  return JSON.stringify(payload);
}

export function extractGeminiText(data: GeminiResponse): string {
  const parts = data?.candidates?.[0]?.content?.parts || [];
  const finalParts = parts.filter(
    (p) => !p.thought && typeof p.text === 'string' && p.text.trim().length > 0
  );
  return finalParts
    .map((p) => p.text)
    .join('\n')
    .trim();
}

export function tryParseJson(chunk: string): unknown | null {
  try {
    return JSON.parse(chunk);
  } catch {
    try {
      const repaired = chunk.replace(/\\(?!["\\/bfnrtu])/g, '\\\\');
      return JSON.parse(repaired);
    } catch {
      return null;
    }
  }
}

export function extractJsonValues(rawText: string): unknown[] {
  const cleaned = rawText
    .replace(/```json/gi, '')
    .replace(/```/g, '')
    .trim();

  const direct = tryParseJson(cleaned);
  if (direct !== null) return [direct];

  const values: unknown[] = [];
  let i = 0;

  while (i < cleaned.length) {
    const ch = cleaned[i];
    if (ch !== '{' && ch !== '[') {
      i++;
      continue;
    }

    const openChar = ch;
    const closeChar = ch === '{' ? '}' : ']';
    let depth = 0;
    let inString = false;
    let escaped = false;
    let end = -1;

    for (let j = i; j < cleaned.length; j++) {
      const c = cleaned[j];
      if (inString) {
        if (escaped) {
          escaped = false;
        } else if (c === '\\') {
          escaped = true;
        } else if (c === '"') {
          inString = false;
        }
        continue;
      }

      if (c === '"') {
        inString = true;
      } else if (c === openChar) {
        depth++;
      } else if (c === closeChar) {
        depth--;
        if (depth === 0) {
          end = j;
          break;
        }
      }
    }

    if (end !== -1) {
      const slice = cleaned.slice(i, end + 1);
      const parsed = tryParseJson(slice);
      if (parsed !== null) {
        values.push(parsed);
        i = end + 1;
        continue;
      }
    }

    i++;
  }

  return values;
}

export async function callGemini(
  options: CallGeminiOptions
): Promise<CallGeminiResult> {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    console.error('[Gemini] GEMINI_API_KEY is not configured');
    return {
      ok: false,
      status: 500,
      httpStatus: 500,
      error: 'ИИ-сервис временно не настроен на сервере.',
      attempts: [],
    };
  }

  const models = resolveModelChain(options.models);
  const label = options.logLabel || 'Gemini';
  const totalBudgetMs = Math.max(
    8_000,
    Math.min(54_000, options.totalBudgetMs ?? 50_000)
  );
  const perAttemptCapMs = Math.max(
    4_000,
    Math.min(totalBudgetMs, options.timeoutMs ?? 18_000)
  );
  const deadline = Date.now() + totalBudgetMs;

  let lastStatus = 502;
  let lastReason = 'Нет ответа от Gemini';
  const attempts: string[] = [];

  for (const model of models) {
    let includeThinkingConfig = true;

    while (true) {
      const remainingMs = deadline - Date.now();
      if (remainingMs < 2_500) {
        lastStatus = 504;
        attempts.push(`${model}:budget_exhausted`);
        break;
      }

      const attemptTimeoutMs = Math.min(perAttemptCapMs, remainingMs);
      const endpoint =
        'https://generativelanguage.googleapis.com/v1beta/models/' +
        encodeURIComponent(model) +
        ':generateContent';
      const bodyStr = buildGeminiPayload(model, options, includeThinkingConfig);

      let res: Response;
      try {
        res = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey,
          },
          body: bodyStr,
          signal: AbortSignal.timeout(attemptTimeoutMs),
        });
      } catch (err) {
        const isTimeout =
          err instanceof DOMException &&
          (err.name === 'TimeoutError' || err.name === 'AbortError');
        lastStatus = isTimeout ? 504 : 502;
        lastReason = isTimeout
          ? `Превышен таймаут ожидания (${Math.round(attemptTimeoutMs / 1000)} с)`
          : err instanceof Error
            ? err.message
            : 'Сетевая ошибка';
        console.error(`${label} fetch failed (${model}):`, lastReason);
        attempts.push(`${model}:${isTimeout ? 'timeout' : 'net_err'}`);
        break;
      }

      if (res.ok) {
        const data = (await res.json()) as GeminiResponse;
        const text = extractGeminiText(data);
        const finishReason = data?.candidates?.[0]?.finishReason || '';

        if (!text) {
          lastStatus = 502;
          lastReason = `Пустой итоговый ответ (finishReason=${finishReason || 'unknown'})`;
          console.error(`${label} empty output (${model}):`, lastReason);
          attempts.push(
            `${model}:${finishReason === 'MAX_TOKENS' ? 'max_tokens_empty' : 'empty'}`
          );
          break;
        }

        if (
          options.responseMimeType === 'application/json' &&
          finishReason === 'MAX_TOKENS' &&
          extractJsonValues(text).length === 0
        ) {
          lastStatus = 502;
          lastReason = 'JSON-ответ обрезан по лимиту maxOutputTokens';
          console.error(`${label} truncated JSON (${model}):`, lastReason);
          attempts.push(`${model}:truncated_json`);
          break;
        }

        return {
          ok: true,
          data,
          text,
          model,
        };
      }

      lastStatus = res.status;
      const errText = await res.text();
      console.error(`${label} error (${model}, ${res.status}):`, errText);

      try {
        const errJson = JSON.parse(errText);
        lastReason = errJson?.error?.message || errText.slice(0, 200);
      } catch {
        lastReason = errText.slice(0, 200);
      }

      const lowerReason = lastReason.toLowerCase();

      // Если переопределённая через GEMINI_MODEL модель не знает thinkingConfig — повторяем без него
      if (
        res.status === 400 &&
        includeThinkingConfig &&
        lowerReason.includes('thinking') &&
        deadline - Date.now() >= 4_000
      ) {
        includeThinkingConfig = false;
        attempts.push(`${model}:retry_no_thinking`);
        continue;
      }

      attempts.push(`${model}:${res.status}`);

      if (res.status === 400 && lowerReason.includes('api key')) {
        return {
          ok: false,
          status: lastStatus,
          httpStatus: 502,
          error: 'Не удалось получить ответ от ИИ. Попробуй чуть позже.',
          attempts,
        };
      }

      if (res.status === 503 || res.status === 429) {
        const waitMs = Math.min(350, Math.max(0, deadline - Date.now() - 2_500));
        if (waitMs > 50) {
          await new Promise((r) => setTimeout(r, waitMs));
        }
      }

      break;
    }

    if (deadline - Date.now() < 2_500) {
      break;
    }
  }

  console.error(
    `${label} all models failed (${lastStatus}) [${attempts.join(', ')}]: ${lastReason}`
  );

  const publicError =
    lastStatus === 504
      ? 'ИИ отвечает слишком долго. Попробуй повторить запрос через несколько секунд.'
      : lastStatus === 429 || lastStatus === 503
        ? 'ИИ сейчас перегружен. Попробуй повторить запрос через минуту.'
        : 'Не удалось получить ответ от ИИ. Попробуй чуть позже.';

  return {
    ok: false,
    status: lastStatus,
    httpStatus: lastStatus === 504 ? 504 : lastStatus === 429 ? 429 : 502,
    error: publicError,
    attempts,
  };
}
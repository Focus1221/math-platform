import { gcd } from '@/lib/math/utils';
import {
  ALL_GENERATORS,
  createRng,
  generateFreshTask,
  getTaskArchetype,
  isTaskAnswerCorrect,
  normalizeTaskAnswer,
  type GeneratedTask,
  type MathRng,
  type TaskDifficulty,
} from '@/lib/math/generators';
import type {
  ArenaCardFormat,
  ArenaDifficultyMode,
  ArenaFormatMode,
} from './types';
import type { SlideVisual } from '@/types/db';

export interface ArenaChoiceOption {
  id: string;
  label: string;
  rawValue: string;
  isCorrect: boolean;
}

export interface ArenaTaskCard {
  id: string;
  signature: string;
  archetype: string;
  generatorId: string;
  difficulty: TaskDifficulty;
  format: ArenaCardFormat;
  formatBadge: string;
  isSuper: boolean;
  skillLabel: string;
  prompt: string;
  visual?: SlideVisual | null;
  hint: string;
  steps: string[];
  correctDisplay: string;
  /** Для exact_input */
  baseTask: GeneratedTask;
  placeholder?: string;
  /** Для native_choice и blitz_choice */
  choices?: ArenaChoiceOption[];
  /** Для true_false */
  claimedLabel?: string;
  isClaimTrue?: boolean;
  /** Для numeric_duel */
  duelLeftPrompt?: string;
  duelRightPrompt?: string;
  duelLeftAnswer?: string;
  duelRightAnswer?: string;
  duelCorrect?: 'left' | 'equal' | 'right';
}

export interface ArenaDeckState {
  recentSignatures: string[];
  recentArchetypes: string[];
  recentFormats: ArenaCardFormat[];
  recentTopics: string[];
  drawnCount: number;
  triggeredBossPhases: number[];
}

export function createArenaDeckState(): ArenaDeckState {
  return {
    recentSignatures: [],
    recentArchetypes: [],
    recentFormats: [],
    recentTopics: [],
    drawnCount: 0,
    triggeredBossPhases: [],
  };
}

/* ============================================================================
   БЕЗОПАСНЫЙ МАТЕМАТИЧЕСКИЙ ПАРСЕР ОТВЕТОВ И ГЕНЕРАТОР ЛОВУШЕК
   ============================================================================ */
type ParsedAnswer =
  | { kind: 'int'; value: number; suffix: '' | '%' | '°' }
  | { kind: 'dec'; value: number; decimals: number; suffix: '' | '%' | '°' }
  | { kind: 'frac'; n: number; d: number; value: number }
  | { kind: 'mixed'; w: number; n: number; d: number; value: number };

function parseSimpleAnswer(raw: string): ParsedAnswer | null {
  const trimmed = raw.trim().replace(/[−–—]/g, '-');
  if (!trimmed) return null;

  // Смешанное число: "2 1/3"
  const mixedMatch = trimmed.match(/^(\d+)\s+(\d+)\/(\d+)$/);
  if (mixedMatch) {
    const w = Number(mixedMatch[1]);
    const n = Number(mixedMatch[2]);
    const d = Number(mixedMatch[3]);
    if (d > 1 && n > 0 && n < d) {
      return { kind: 'mixed', w, n, d, value: w + n / d };
    }
    return null;
  }

  // Обыкновенная дробь: "3/4"
  const fracMatch = trimmed.match(/^(\d+)\/(\d+)$/);
  if (fracMatch) {
    const n = Number(fracMatch[1]);
    const d = Number(fracMatch[2]);
    if (d > 1 && n > 0) {
      return { kind: 'frac', n, d, value: n / d };
    }
    return null;
  }

  // Целое или десятичное число (возможно с % или °)
  let suffix: '' | '%' | '°' = '';
  let body = trimmed;
  if (body.endsWith('%')) {
    suffix = '%';
    body = body.slice(0, -1).trim();
  } else if (body.endsWith('°')) {
    suffix = '°';
    body = body.slice(0, -1).trim();
  }

  if (/^\d+$/.test(body)) {
    const value = Number(body);
    if (Number.isSafeInteger(value)) {
      return { kind: 'int', value, suffix };
    }
    return null;
  }

  if (/^\d+[,.]\d+$/.test(body)) {
    const normalized = body.replace(',', '.');
    const decPart = normalized.split('.')[1] || '';
    const value = Number(normalized);
    if (Number.isFinite(value) && decPart.length <= 4) {
      return { kind: 'dec', value, decimals: decPart.length, suffix };
    }
  }

  return null;
}

function getNumericUnitKey(parsed: ParsedAnswer): string {
  if (parsed.kind === 'int' || parsed.kind === 'dec') {
    return parsed.suffix || 'plain';
  }
  return 'plain';
}

function formatDecimalRu(val: number, maxDecimals = 4): string {
  const rounded = Number(val.toFixed(maxDecimals));
  return String(Object.is(rounded, -0) ? 0 : rounded).replace('.', ',');
}

function formatParsedForLatex(parsed: ParsedAnswer): string {
  switch (parsed.kind) {
    case 'int':
      return parsed.suffix === '%'
        ? `$${parsed.value}\\%$`
        : parsed.suffix === '°'
          ? `$${parsed.value}^\\circ$`
          : `$${parsed.value}$`;
    case 'dec': {
      const s = formatDecimalRu(parsed.value, Math.max(parsed.decimals, 2));
      return parsed.suffix === '%'
        ? `$${s}\\%$`
        : parsed.suffix === '°'
          ? `$${s}^\\circ$`
          : `$${s}$`;
    }
    case 'frac':
      return `$\\frac{${parsed.n}}{${parsed.d}}$`;
    case 'mixed':
      return `$${parsed.w}\\frac{${parsed.n}}{${parsed.d}}$`;
  }
}

function formatParsedPlain(parsed: ParsedAnswer): string {
  switch (parsed.kind) {
    case 'int':
      return `${parsed.value}${parsed.suffix}`;
    case 'dec':
      return `${formatDecimalRu(parsed.value, Math.max(parsed.decimals, 2))}${parsed.suffix}`;
    case 'frac':
      return `${parsed.n}/${parsed.d}`;
    case 'mixed':
      return `${parsed.w} ${parsed.n}/${parsed.d}`;
  }
}

function stripInputInstructions(prompt: string): string {
  return prompt
    .replace(/\s*\*\([^)]*(?:введи|запиши|через пробел|напр\.|пример|ответ)[^)]*\)\*/gi, '')
    .replace(/\s*\((?:введи|запиши|ответ\s*—|напр\.|можно дробью|несократимой)[^)$]*\)/gi, '')
    .trim();
}

function generateSmartDistractors(
  parsed: ParsedAnswer,
  task: GeneratedTask,
  rng: MathRng,
  count: number
): ParsedAnswer[] {
  const candidates: ParsedAnswer[] = [];
  const isSingleDigitQuestion =
    parsed.kind === 'int' &&
    parsed.suffix === '' &&
    parsed.value >= 0 &&
    parsed.value <= 9 &&
    /цифр/i.test(task.prompt);

  if (parsed.kind === 'int') {
    const v = parsed.value;
    const suf = parsed.suffix;

    if (isSingleDigitQuestion) {
      const digits = rng.shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
      for (const d of digits) {
        if (d !== v) candidates.push({ kind: 'int', value: d, suffix: '' });
      }
    } else {
      const rawVals: number[] = [];
      if (suf === '°') {
        rawVals.push(
          v + 10,
          v - 10,
          v + 15,
          v - 15,
          v + 30,
          v - 30,
          180 - v,
          90 - v,
          v + 5,
          v - 5
        );
      } else if (suf === '%') {
        rawVals.push(
          v + 5,
          v - 5,
          v + 10,
          v - 10,
          100 - v,
          v * 2,
          Math.round(v / 2),
          v + 15,
          v - 15
        );
      } else if (v <= 12) {
        rawVals.push(v + 1, v - 1, v + 2, v - 2, v + 3, v * 2, v + 4);
      } else if (v <= 100) {
        rawVals.push(
          v + 1,
          v - 1,
          v + 2,
          v - 2,
          v + 10,
          v - 10,
          v + 5,
          v - 5,
          v + 4,
          v - 4
        );
      } else {
        const step = v % 100 === 0 ? 100 : v % 10 === 0 ? 10 : 1;
        rawVals.push(
          v + step,
          v - step,
          v + step * 2,
          v - step * 2,
          v + step * 10,
          v - step * 5,
          Math.round(v / 10),
          v + 10,
          v - 10
        );
      }

      for (const rv of rng.shuffle(rawVals)) {
        const minOk = suf === '°' ? 5 : suf === '%' ? 1 : 0;
        const maxOk =
          suf === '°'
            ? v <= 180
              ? 180
              : 355
            : suf === '%' && v <= 100
              ? 100
              : Number.MAX_SAFE_INTEGER;
        if (
          Number.isSafeInteger(rv) &&
          rv >= minOk &&
          rv <= maxOk &&
          rv !== v
        ) {
          candidates.push({ kind: 'int', value: rv, suffix: suf });
        }
      }
    }
  } else if (parsed.kind === 'dec') {
    const v = parsed.value;
    const dec = parsed.decimals;
    const suf = parsed.suffix;
    const unit = Math.pow(10, -dec);

    const rawVals: number[] = [
      v + unit,
      v - unit,
      v + unit * 2,
      v - unit * 2,
      v + 0.1,
      v - 0.1,
      v + 1,
      v - 1,
      v * 10,
      v / 10,
    ];

    for (const rv of rng.shuffle(rawVals)) {
      const clean = Number(rv.toFixed(Math.min(4, dec + 1)));
      if (clean > 0 && Math.abs(clean - v) > 1e-9) {
        const dLen = (String(clean).split('.')[1] || '').length;
        candidates.push({
          kind: 'dec',
          value: clean,
          decimals: Math.max(1, Math.min(4, dLen)),
          suffix: suf,
        });
      }
    }
  } else if (parsed.kind === 'frac') {
    const { n, d } = parsed;
    const pairs: [number, number][] = [
      [n + 1, d],
      [n - 1, d],
      [n, d + 1],
      [n, d - 1],
      [d, n],
      [d - n, d],
      [n + 2, d],
      [n + 1, d + 1],
      [n, d + 2],
    ];

    for (const [cn, cd] of rng.shuffle(pairs)) {
      if (cn <= 0 || cd <= 1 || cn === cd) continue;
      const g = gcd(cn, cd);
      const rn = cn / g;
      const rd = cd / g;
      if (rd <= 1) continue;
      if (Math.abs(rn / rd - n / d) > 1e-9) {
        candidates.push({ kind: 'frac', n: rn, d: rd, value: rn / rd });
      }
    }
  } else if (parsed.kind === 'mixed') {
    const { w, n, d } = parsed;
    const triples: [number, number, number][] = [
      [w + 1, n, d],
      [w - 1, n, d],
      [w, n + 1, d],
      [w, n - 1, d],
      [w, d - n, d],
      [w + 1, d - n, d],
      [w, n, d + 1],
    ];

    for (const [cw, cn, cd] of rng.shuffle(triples)) {
      if (cw <= 0 || cd <= 1 || cn <= 0 || cn >= cd) continue;
      const g = gcd(cn, cd);
      const rn = cn / g;
      const rd = cd / g;
      const val = cw + rn / rd;
      if (Math.abs(val - parsed.value) > 1e-9) {
        candidates.push({ kind: 'mixed', w: cw, n: rn, d: rd, value: val });
      }
    }
  }

  const picked: ParsedAnswer[] = [];
  const seenNorm = new Set<string>([normalizeTaskAnswer(task.answer)]);
  const seenValues: number[] = [parsed.value];

  for (const cand of candidates) {
    if (picked.length >= count) break;
    const plain = formatParsedPlain(cand);
    const norm = normalizeTaskAnswer(plain);
    if (seenNorm.has(norm)) continue;
    if (seenValues.some((v) => Math.abs(v - cand.value) < 1e-9)) continue;
    if (isTaskAnswerCorrect(plain, task)) continue;

    seenNorm.add(norm);
    seenValues.push(cand.value);
    picked.push(cand);
  }

  return picked;
}

/* ============================================================================
   АДАПТИВНАЯ СЛОЖНОСТЬ И РОТАЦИЯ КОЛОДЫ
   ============================================================================ */
export function resolveArenaDifficulty(
  mode: ArenaDifficultyMode,
  streak: number,
  isSuper: boolean
): TaskDifficulty {
  if (mode !== 'adaptive') {
    if (isSuper && mode === 'base') return 'standard';
    if (isSuper && mode === 'standard') return 'pro';
    return mode;
  }

  if (isSuper) {
    return streak >= 2 ? 'pro' : 'standard';
  }
  if (streak >= 4) return 'pro';
  if (streak >= 2) return 'standard';
  return 'base';
}

function pickNextTopicId(
  topicIds: string[],
  recentTopics: string[],
  rng: MathRng
): string {
  const valid = topicIds.filter((id) => Boolean(ALL_GENERATORS[id]));
  const pool = valid.length > 0 ? valid : ['q1_properties'];
  if (pool.length === 1) return pool[0];

  const last = recentTopics[recentTopics.length - 1];
  const recentWindow = new Set(
    recentTopics.slice(-Math.min(pool.length - 1, 3))
  );

  const freshPool = pool.filter((id) => !recentWindow.has(id));
  if (freshPool.length > 0) return rng.pick(freshPool);

  const nonLast = pool.filter((id) => id !== last);
  return rng.pick(nonLast.length > 0 ? nonLast : pool);
}

function drawUniqueBaseTask(
  topicId: string,
  difficulty: TaskDifficulty,
  deck: ArenaDeckState
): GeneratedTask {
  let candidate = generateFreshTask(topicId, difficulty, deck.recentSignatures);
  const recentArchWindow = new Set(deck.recentArchetypes.slice(-4));
  const recentSigSet = new Set(deck.recentSignatures);

  // Дополнительно отсеиваем повторы архетипов из расширенного окна колоды
  for (let i = 0; i < 12; i++) {
    const arch = getTaskArchetype(candidate);
    if (!recentSigSet.has(candidate.signature) && !recentArchWindow.has(arch)) {
      return candidate;
    }
    candidate = generateFreshTask(topicId, difficulty, deck.recentSignatures);
  }
  return candidate;
}

function isDuelEligible(task: GeneratedTask): ParsedAnswer | null {
  if (task.kind !== 'input' || task.visual) return null;
  if (task.prompt.length > 105) return null;
  if (/цифр|звёздочк|\*|последовательност|составь/i.test(task.prompt)) {
    return null;
  }
  return parseSimpleAnswer(task.answer);
}

function chooseTargetFormat(
  formatMode: ArenaFormatMode,
  isSuper: boolean,
  recentFormats: ArenaCardFormat[],
  rng: MathRng
): ArenaCardFormat {
  const last1 = recentFormats[recentFormats.length - 1];
  const last2 = recentFormats[recentFormats.length - 2];

  if (formatMode === 'classic') {
    return 'exact_input';
  }

  let pool: ArenaCardFormat[];
  if (formatMode === 'blitz') {
    pool = isSuper
      ? ['blitz_choice', 'numeric_duel', 'true_false']
      : ['blitz_choice', 'blitz_choice', 'true_false', 'numeric_duel'];
  } else {
    pool = isSuper
      ? ['exact_input', 'blitz_choice', 'numeric_duel']
      : [
          'blitz_choice',
          'true_false',
          'exact_input',
          'numeric_duel',
          'blitz_choice',
        ];
  }

  // Не повторяем один и тот же формат 2 раза подряд, если есть альтернатива
  const nonRepeat = pool.filter((f) => f !== last1 && !(f === last2 && f === last1));
  return rng.pick(nonRepeat.length > 0 ? nonRepeat : pool);
}

function recordDrawn(
  deck: ArenaDeckState,
  card: ArenaTaskCard,
  extraSignatures: string[] = []
) {
  deck.recentSignatures = [
    ...deck.recentSignatures.slice(-28),
    card.signature,
    ...extraSignatures,
  ];
  deck.recentArchetypes = [
    ...deck.recentArchetypes.slice(-7),
    card.archetype,
  ];
  deck.recentFormats = [...deck.recentFormats.slice(-5), card.format];
  deck.recentTopics = [...deck.recentTopics.slice(-7), card.generatorId];
  deck.drawnCount += 1;
}

/* ============================================================================
   ГЛАВНАЯ ФУНКЦИЯ ВЫДАЧИ СЛЕДУЮЩЕЙ БОЕВОЙ КАРТОЧКИ АРЕНЫ
   ============================================================================ */
export function drawNextArenaCard(params: {
  topicIds: string[];
  difficultyMode: ArenaDifficultyMode;
  formatMode: ArenaFormatMode;
  streak: number;
  bossHpPct?: number | null;
  deck: ArenaDeckState;
}): ArenaTaskCard {
  const { topicIds, difficultyMode, formatMode, streak, bossHpPct, deck } =
    params;
  const rng = createRng();

  // Проверяем, пора ли выдать Суперудар (каждая 5-я карточка или переход фазы босса)
  let bossPhaseSuper = false;
  if (typeof bossHpPct === 'number') {
    if (bossHpPct <= 50 && !deck.triggeredBossPhases.includes(50)) {
      deck.triggeredBossPhases.push(50);
      bossPhaseSuper = true;
    } else if (bossHpPct <= 20 && !deck.triggeredBossPhases.includes(20)) {
      deck.triggeredBossPhases.push(20);
      bossPhaseSuper = true;
    }
  }

  const isSuper =
    bossPhaseSuper || (deck.drawnCount > 0 && (deck.drawnCount + 1) % 5 === 0);

  const difficulty = resolveArenaDifficulty(difficultyMode, streak, isSuper);
  const topicId = pickNextTopicId(topicIds, deck.recentTopics, rng);
  const targetFormat = chooseTargetFormat(
    formatMode,
    isSuper,
    deck.recentFormats,
    rng
  );

  // 1. Попытка собрать «⚔️ Дуэль выражений» (две короткие задачи бок о бок)
  if (targetFormat === 'numeric_duel') {
    let leftTask: GeneratedTask | null = null;
    let leftParsed: ParsedAnswer | null = null;

    for (let i = 0; i < 6; i++) {
      const t = drawUniqueBaseTask(topicId, difficulty, deck);
      const p = isDuelEligible(t);
      if (p) {
        leftTask = t;
        leftParsed = p;
        break;
      }
    }

    if (leftTask && leftParsed) {
      const leftUnit = getNumericUnitKey(leftParsed);
      const rightTopicId = pickNextTopicId(topicIds, [...deck.recentTopics, topicId], rng);

      for (let j = 0; j < 8; j++) {
        const rightCandidate = generateFreshTask(
          rightTopicId,
          difficulty,
          [...deck.recentSignatures, leftTask.signature]
        );
        const rightParsed = isDuelEligible(rightCandidate);
        if (!rightParsed) continue;
        if (getNumericUnitKey(rightParsed) !== leftUnit) continue;

        const maxV = Math.max(leftParsed.value, rightParsed.value);
        const minV = Math.min(leftParsed.value, rightParsed.value);
        if (maxV > Math.max(25, minV * 6)) continue;

        const diffVal = leftParsed.value - rightParsed.value;
        const duelCorrect: 'left' | 'equal' | 'right' =
          Math.abs(diffVal) < 1e-9
            ? 'equal'
            : diffVal > 0
              ? 'left'
              : 'right';

        const card: ArenaTaskCard = {
          id: `arena-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          signature: `duel::${leftTask.signature}::${rightCandidate.signature}`,
          archetype: 'arena::numeric_duel',
          generatorId: topicId,
          difficulty,
          format: 'numeric_duel',
          formatBadge: isSuper ? '💥 Супер-дуэль ×2' : '⚔️ Дуэль чисел',
          isSuper,
          skillLabel: `${leftTask.skillLabel} · Сравнение`,
          prompt: 'Где результат **больше**? Сравни **А** и **Б**:',
          hint: `Посчитай отдельно А и Б. Подсказка к А: ${leftTask.hint}`,
          steps: [
            `Значение А: **${formatParsedForLatex(leftParsed)}**`,
            `Значение Б: **${formatParsedForLatex(rightParsed)}**`,
          ],
          correctDisplay:
            duelCorrect === 'left'
              ? `А больше (${leftTask.answer} > ${rightCandidate.answer})`
              : duelCorrect === 'right'
                ? `Б больше (${rightCandidate.answer} > ${leftTask.answer})`
                : `Равны (${leftTask.answer} = ${rightCandidate.answer})`,
          baseTask: leftTask,
          duelLeftPrompt: stripInputInstructions(leftTask.prompt),
          duelRightPrompt: stripInputInstructions(rightCandidate.prompt),
          duelLeftAnswer: leftTask.answer,
          duelRightAnswer: rightCandidate.answer,
          duelCorrect,
        };

        recordDrawn(deck, card, [leftTask.signature, rightCandidate.signature]);
        return card;
      }
    }
  }

  // Базовая задача из генератора
  const baseTask = drawUniqueBaseTask(topicId, difficulty, deck);
  const archetype = getTaskArchetype(baseTask);

  // Если исходная задача уже с вариантами — отдаём её как быстрый выбор
  if (baseTask.kind === 'choice' && baseTask.options && baseTask.options.length >= 2) {
    const choices: ArenaChoiceOption[] = baseTask.options.map((opt, idx) => ({
      id: `opt-${idx}`,
      label: opt,
      rawValue: opt,
      isCorrect: opt === baseTask.answer || isTaskAnswerCorrect(opt, baseTask),
    }));

    const card: ArenaTaskCard = {
      id: `arena-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      signature: baseTask.signature,
      archetype,
      generatorId: topicId,
      difficulty,
      format: 'native_choice',
      formatBadge: isSuper ? '💥 Суперудар ×2' : '⚡ Блиц-выбор',
      isSuper,
      skillLabel: baseTask.skillLabel,
      prompt: baseTask.prompt,
      visual: baseTask.visual,
      hint: baseTask.hint,
      steps: baseTask.steps,
      correctDisplay: baseTask.answer,
      baseTask,
      choices,
    };

    recordDrawn(deck, card);
    return card;
  }

  const parsed = parseSimpleAnswer(baseTask.answer);

  // 2. Формат «⚖️ Верно или Ловушка»
  if (targetFormat === 'true_false' && parsed) {
    const distractors = generateSmartDistractors(parsed, baseTask, rng, 1);
    if (distractors.length > 0) {
      const isClaimTrue = rng.int(0, 1) === 0;
      const shown = isClaimTrue ? parsed : distractors[0];
      const shownLatex = formatParsedForLatex(shown);
      const trueLatex = formatParsedForLatex(parsed);

      const card: ArenaTaskCard = {
        id: `arena-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        signature: `tf::${baseTask.signature}`,
        archetype: `${archetype}::tf`,
        generatorId: topicId,
        difficulty,
        format: 'true_false',
        formatBadge: isSuper ? '💥 Супер-проверка ×2' : '⚖️ Верно / Ловушка',
        isSuper,
        skillLabel: baseTask.skillLabel,
        prompt: stripInputInstructions(baseTask.prompt),
        visual: baseTask.visual,
        hint: baseTask.hint,
        steps: baseTask.steps,
        correctDisplay: isClaimTrue
          ? `Верно (${baseTask.answer})`
          : `Ловушка! Правильный ответ: ${baseTask.answer}`,
        baseTask,
        claimedLabel: shownLatex,
        isClaimTrue,
      };

      if (!isClaimTrue) {
        card.steps = [
          ...card.steps,
          `В карточке стояла ловушка ${shownLatex}, а верный ответ — ${trueLatex}.`,
        ];
      }

      recordDrawn(deck, card, [baseTask.signature]);
      return card;
    }
  }

  // 3. Формат «⚡ Блиц-выбор (4 кнопки с умными ловушками)»
  if (
    (targetFormat === 'blitz_choice' || formatMode === 'blitz') &&
    parsed
  ) {
    const distractors = generateSmartDistractors(parsed, baseTask, rng, 3);
    if (distractors.length === 3) {
      const allOptions: ArenaChoiceOption[] = rng.shuffle([
        {
          id: 'ok',
          label: formatParsedForLatex(parsed),
          rawValue: baseTask.answer,
          isCorrect: true,
        },
        ...distractors.map((d, i) => ({
          id: `d-${i}`,
          label: formatParsedForLatex(d),
          rawValue: formatParsedPlain(d),
          isCorrect: false,
        })),
      ]);

      const card: ArenaTaskCard = {
        id: `arena-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        signature: `blitz::${baseTask.signature}`,
        archetype: `${archetype}::blitz`,
        generatorId: topicId,
        difficulty,
        format: 'blitz_choice',
        formatBadge: isSuper ? '💥 Супер-блиц ×2' : '⚡ Блиц-выбор',
        isSuper,
        skillLabel: baseTask.skillLabel,
        prompt: stripInputInstructions(baseTask.prompt),
        visual: baseTask.visual,
        hint: baseTask.hint,
        steps: baseTask.steps,
        correctDisplay: baseTask.answer,
        baseTask,
        choices: allOptions,
      };

      recordDrawn(deck, card, [baseTask.signature]);
      return card;
    }
  }

  // 4. Формат «⌨️ Точный удар (ручной ввод)»
  const card: ArenaTaskCard = {
    id: `arena-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    signature: baseTask.signature,
    archetype,
    generatorId: topicId,
    difficulty,
    format: 'exact_input',
    formatBadge: isSuper ? '💥 Суперудар ×2' : '⌨️ Точный удар',
    isSuper,
    skillLabel: baseTask.skillLabel,
    prompt: baseTask.prompt,
    visual: baseTask.visual,
    hint: baseTask.hint,
    steps: baseTask.steps,
    correctDisplay: baseTask.answer,
    baseTask,
    placeholder: baseTask.placeholder,
  };

  recordDrawn(deck, card);
  return card;
}
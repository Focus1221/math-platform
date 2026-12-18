import type { SlideVisual } from '@/types/db';

export type TaskDifficulty = 'base' | 'standard' | 'pro';

export interface GeneratedTask {
  /** Уникальная подпись задачи для защиты от повторов подряд (формат: topic::archetype::params) */
  signature: string;
  /** Явный идентификатор механики (если не задан — вычисляется из signature) */
  archetype?: string;
  /** Тип ввода: текстовый/числовой ответ или выбор кнопкой в 1 тап */
  kind: 'input' | 'choice';
  /** Условие (поддерживает Markdown и $LaTeX$) */
  prompt: string;
  /** Варианты ответа для kind === 'choice' */
  options?: string[];
  /** Эталонный ответ для отображения */
  answer: string;
  /** Дополнительные засчитываемые записи (напр. несокращённая дробь или точка вместо запятой) */
  acceptedAnswers?: string[];
  /** Подсказка в поле ввода */
  placeholder?: string;
  /** Наводящая подсказка */
  hint: string;
  /** Пошаговый разбор именно для этих чисел */
  steps: string[];
  /** Необязательная SVG-схема к условию */
  visual?: SlideVisual | null;
  /** Короткая метка навыка */
  skillLabel: string;
}

export interface MathRng {
  int(min: number, max: number): number;
  pick<T>(items: readonly T[]): T;
  shuffle<T>(items: readonly T[]): T[];
}

export type TopicGeneratorFn = (
  difficulty: TaskDifficulty,
  rng: MathRng
) => GeneratedTask;

export interface GeneratorEntry {
  id: string;
  title: string;
  quarter: 1 | 2 | 3 | 4;
  orderIndex?: number;
  gradeNumber?: number;
  generate: TopicGeneratorFn;
}

export function createRng(seed?: number): MathRng {
  let state = seed !== undefined ? seed >>> 0 : 0;

  const nextFloat = () => {
    if (seed === undefined) return Math.random();
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  return {
    int(min: number, max: number): number {
      const lo = Math.ceil(Math.min(min, max));
      const hi = Math.floor(Math.max(min, max));
      return Math.floor(nextFloat() * (hi - lo + 1)) + lo;
    },
    pick<T>(items: readonly T[]): T {
      return items[Math.floor(nextFloat() * items.length)];
    },
    shuffle<T>(items: readonly T[]): T[] {
      const copy = [...items];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(nextFloat() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    },
  };
}

/**
 * Извлекает идентификатор шаблона (механики) из подписи задачи,
 * чтобы тренажёр и Арена чередовали разные типы заданий подряд.
 */
export function extractArchetype(signature: string): string {
  const parts = signature.split('::');
  if (parts.length >= 2) {
    return `${parts[0]}::${parts[1]}`;
  }

  // Обратная совместимость со старыми сигнатурами вроде "q2-as-same-add-2-3-7"
  const tokens = signature.split('-');
  const head: string[] = [];
  for (const tok of tokens) {
    if (head.length > 0 && /^\d/.test(tok)) break;
    head.push(tok);
  }
  return head.join('-') || signature;
}

export function getTaskArchetype(task: GeneratedTask): string {
  return task.archetype || extractArchetype(task.signature);
}

export function normalizeTaskAnswer(val: string, stripUnits = true): string {
  let normalized = val
    .trim()
    .toLowerCase()
    .replace(/[−–—]/g, '-')
    .replace(/[·×*]/g, '*')
    .replace(/\./g, ',');

  if (stripUnits) {
    normalized = normalized.replace(/[%°]/g, '');
  }

  normalized = normalized
    .replace(/\s+/g, ' ')
    .replace(/\s*([/,+\-*=()])\s*/g, '$1');

  if (/^-?\d+\s+\d+\/\d+$/.test(normalized)) {
    return normalized.replace(/\s+/, ' ');
  }

  const compact = normalized.replace(/\s+/g, '');

  // Убираем незначащие нули в конце десятичной дроби: 3,20 -> 3,2; 5,00 -> 5
  if (/^-?\d+,\d+$/.test(compact)) {
    const trimmed = compact.replace(/0+$/, '').replace(/,$/, '');
    return trimmed === '-0' ? '0' : trimmed;
  }

  return compact;
}

export function isTaskAnswerCorrect(
  userInput: string,
  task: GeneratedTask
): boolean {
  const stripUnits = task.kind !== 'choice';
  const normInput = normalizeTaskAnswer(userInput, stripUnits);
  if (!normInput) return false;

  const validList = [task.answer, ...(task.acceptedAnswers || [])].map((ans) =>
    normalizeTaskAnswer(ans, stripUnits)
  );

  if (validList.includes(normInput)) return true;

  // Засчитываем записи вида "x = 5", "n = 4", "НОД = 6", "x = 1 1/2"
  const withoutVar = userInput
    .trim()
    .replace(/^[a-zа-яёA-ZА-ЯЁ]{1,6}\s*=\s*/, '');
  if (withoutVar !== userInput.trim()) {
    const normWithoutVar = normalizeTaskAnswer(withoutVar, stripUnits);
    if (normWithoutVar) {
      return validList.some(
        (ans) => !ans.includes('=') && ans === normWithoutVar
      );
    }
  }

  return false;
}
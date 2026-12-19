import { useSyncExternalStore } from 'react';
import type { TaskDifficulty } from '@/lib/math/generators';

export interface MistakeItem {
  id: string;
  generatorId: string;
  difficulty: TaskDifficulty;
  topicTitle: string;
  prompt: string;
  answer: string;
  hint?: string;
  steps?: string[];
  missCount: number;
  createdAt: number;
}

const STORAGE_KEY = 'mathhub_mistakes_v1';
const MAX_MISTAKES = 40;
const EMPTY_LIST: MistakeItem[] = [];

let cachedRaw: string | null = null;
let cachedParsed: MistakeItem[] = EMPTY_LIST;
const listeners = new Set<() => void>();

function notify() {
  for (const fn of listeners) fn();
}

function readSnapshot(): MistakeItem[] {
  if (typeof window === 'undefined') return EMPTY_LIST;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === cachedRaw) return cachedParsed;
    cachedRaw = raw;
    if (!raw) {
      cachedParsed = EMPTY_LIST;
      return cachedParsed;
    }
    const parsed = JSON.parse(raw);
    cachedParsed = Array.isArray(parsed) ? (parsed as MistakeItem[]) : EMPTY_LIST;
    return cachedParsed;
  } catch {
    return EMPTY_LIST;
  }
}

function writeSnapshot(items: MistakeItem[]) {
  if (typeof window === 'undefined') return;
  try {
    const trimmed = items.slice(0, MAX_MISTAKES);
    const raw = JSON.stringify(trimmed);
    cachedRaw = raw;
    cachedParsed = trimmed;
    window.localStorage.setItem(STORAGE_KEY, raw);
    notify();
  } catch {
    // Игнорируем ограничения квоты приватного режима
  }
}

export function subscribeMistakes(cb: () => void): () => void {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) cb();
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', onStorage);
  }
  return () => {
    listeners.delete(cb);
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', onStorage);
    }
  };
}

export function useMistakes(): MistakeItem[] {
  return useSyncExternalStore(
    subscribeMistakes,
    readSnapshot,
    () => EMPTY_LIST
  );
}

export function recordMistake(input: {
  generatorId: string;
  difficulty: TaskDifficulty;
  topicTitle: string;
  prompt: string;
  answer: string;
  hint?: string;
  steps?: string[];
}) {
  const prompt = input.prompt.trim().slice(0, 260);
  const answer = input.answer.trim().slice(0, 100);
  if (!prompt || !answer) return;

  const current = readSnapshot();
  const id = `${input.generatorId}:${prompt}`;
  const existing = current.find((m) => m.id === id);

  const next: MistakeItem[] = existing
    ? [
        { ...existing, missCount: existing.missCount + 1, createdAt: Date.now() },
        ...current.filter((m) => m.id !== id),
      ]
    : [
        {
          id,
          generatorId: input.generatorId,
          difficulty: input.difficulty,
          topicTitle: input.topicTitle.slice(0, 120),
          prompt,
          answer,
          hint: input.hint?.slice(0, 220),
          steps: input.steps?.slice(0, 6),
          missCount: 1,
          createdAt: Date.now(),
        },
        ...current,
      ];

  writeSnapshot(next);

  // Асинхронная синхронизация в Supabase (если таблица подключена и пользователь вошёл)
  if (typeof window !== 'undefined') {
    fetch('/api/student/mistakes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        generatorId: input.generatorId,
        difficulty: input.difficulty,
        topicTitle: input.topicTitle,
        prompt,
        answer,
      }),
    }).catch(() => {});
  }
}

export function resolveMistake(id: string): void {
  const current = readSnapshot();
  const target = current.find((m) => m.id === id);
  writeSnapshot(current.filter((m) => m.id !== id));

  if (typeof window !== 'undefined' && target) {
    fetch('/api/student/mistakes', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        generatorId: target.generatorId,
        prompt: target.prompt,
      }),
    }).catch(() => {});
  }
}

export function clearAllMistakes(): void {
  writeSnapshot([]);
}

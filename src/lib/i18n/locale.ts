import { useSyncExternalStore } from 'react';

export type Locale = 'ru' | 'kk';

const STORAGE_KEY = 'mathhub_lang_v1';
const listeners = new Set<() => void>();
let cachedLocale: Locale = 'ru';
let initialized = false;

function readLocale(): Locale {
  if (typeof window === 'undefined') return 'ru';
  if (initialized) return cachedLocale;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    cachedLocale = raw === 'kk' ? 'kk' : 'ru';
    initialized = true;
    document.documentElement.lang = cachedLocale;
    return cachedLocale;
  } catch {
    return 'ru';
  }
}

export function setLocale(next: Locale) {
  cachedLocale = next;
  initialized = true;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
      document.cookie = `mathhub_lang=${next}; path=/; max-age=31536000; SameSite=Lax`;
      document.documentElement.lang = next;
    } catch {
      // Игнорируем ограничения приватного режима
    }
  }
  for (const fn of listeners) fn();
}

export function subscribeLocale(cb: () => void): () => void {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) {
      initialized = false;
      cb();
    }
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

export function useLocale(): Locale {
  return useSyncExternalStore(subscribeLocale, readLocale, () => 'ru');
}

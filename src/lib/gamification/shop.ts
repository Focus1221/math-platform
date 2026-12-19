'use client';

import { useSyncExternalStore } from 'react';
import {
  SHOP_ITEMS,
  getAvailableCoins,
  getTotalCoinsFromXp,
  getUnlockedShopAvatars,
  type ShopItem,
  type ShopItemKind,
  type StudentShopState,
} from './shopCatalog';

export {
  SHOP_ITEMS,
  getAvailableCoins,
  getTotalCoinsFromXp,
  getUnlockedShopAvatars,
  type ShopItem,
  type ShopItemKind,
  type StudentShopState,
};

const DEFAULT_STATE: StudentShopState = {
  ownedIds: [],
  equippedAvatar: null,
  equippedTitle: null,
  spentCoins: 0,
  freezeCharges: 0,
  lastFreezeDate: null,
};

const STORAGE_KEY = 'mathhub_shop_v1';
let cachedRaw: string | null = null;
let cachedState: StudentShopState = DEFAULT_STATE;
const listeners = new Set<() => void>();

function notify() {
  for (const fn of listeners) fn();
}

function readShopSnapshot(): StudentShopState {
  if (typeof window === 'undefined') return DEFAULT_STATE;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === cachedRaw) return cachedState;
    cachedRaw = raw;
    if (!raw) {
      cachedState = DEFAULT_STATE;
      return cachedState;
    }
    const parsed = JSON.parse(raw) as Partial<StudentShopState>;
    cachedState = {
      ownedIds: Array.isArray(parsed.ownedIds)
        ? parsed.ownedIds.filter((x): x is string => typeof x === 'string')
        : [],
      equippedAvatar:
        typeof parsed.equippedAvatar === 'string' ? parsed.equippedAvatar : null,
      equippedTitle:
        typeof parsed.equippedTitle === 'string' ? parsed.equippedTitle : null,
      spentCoins: Math.max(0, Number(parsed.spentCoins || 0)),
      freezeCharges: Math.max(0, Math.min(2, Number(parsed.freezeCharges || 0))),
      lastFreezeDate:
        typeof parsed.lastFreezeDate === 'string' ? parsed.lastFreezeDate : null,
    };
    return cachedState;
  } catch {
    return DEFAULT_STATE;
  }
}

function writeShopSnapshot(next: StudentShopState) {
  if (typeof window === 'undefined') return;
  try {
    const raw = JSON.stringify(next);
    cachedRaw = raw;
    cachedState = next;
    window.localStorage.setItem(STORAGE_KEY, raw);
    notify();
  } catch {
    // Игнорируем ограничения приватного режима
  }
}

export function subscribeShop(cb: () => void): () => void {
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

export function useShopState(): StudentShopState {
  return useSyncExternalStore(
    subscribeShop,
    readShopSnapshot,
    () => DEFAULT_STATE
  );
}

export function hydrateShopFromServer(serverState: Partial<StudentShopState> | null) {
  if (!serverState || typeof window === 'undefined') return;
  const local = readShopSnapshot();
  const mergedOwned = Array.from(
    new Set([
      ...local.ownedIds,
      ...(Array.isArray(serverState.ownedIds) ? serverState.ownedIds : []),
    ])
  );
  const merged: StudentShopState = {
    ownedIds: mergedOwned,
    equippedAvatar: local.equippedAvatar ?? serverState.equippedAvatar ?? null,
    equippedTitle: local.equippedTitle ?? serverState.equippedTitle ?? null,
    spentCoins: Math.max(local.spentCoins, Number(serverState.spentCoins || 0)),
    freezeCharges: Math.max(
      local.freezeCharges,
      Math.min(2, Number(serverState.freezeCharges || 0))
    ),
    lastFreezeDate: local.lastFreezeDate || serverState.lastFreezeDate || null,
  };
  writeShopSnapshot(merged);
}

export async function buyShopItem(
  itemId: string,
  currentXp: number
): Promise<{ ok: boolean; error?: string; state: StudentShopState }> {
  const item = SHOP_ITEMS.find((i) => i.id === itemId);
  const current = readShopSnapshot();
  if (!item) return { ok: false, error: 'Товар не найден', state: current };

  const available = getAvailableCoins(currentXp, current.spentCoins);
  if (available < item.priceCoins) {
    return {
      ok: false,
      error: `Нужно ещё ${item.priceCoins - available} 🪙`,
      state: current,
    };
  }

  if (item.kind === 'freeze') {
    if (current.freezeCharges >= 2) {
      return {
        ok: false,
        error: 'У тебя уже максимум заморозок (2 шт.)',
        state: current,
      };
    }
    const next: StudentShopState = {
      ...current,
      spentCoins: current.spentCoins + item.priceCoins,
      freezeCharges: Math.min(2, current.freezeCharges + 1),
    };
    writeShopSnapshot(next);
    fetch('/api/student/shop', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'purchase', itemId, state: next }),
    }).catch(() => {});
    return { ok: true, state: next };
  }

  if (current.ownedIds.includes(item.id)) {
    return { ok: true, state: current };
  }

  const next: StudentShopState = {
    ...current,
    ownedIds: [...current.ownedIds, item.id],
    spentCoins: current.spentCoins + item.priceCoins,
    equippedAvatar: item.kind === 'avatar' ? item.value : current.equippedAvatar,
    equippedTitle: item.kind === 'title' ? item.value : current.equippedTitle,
  };
  writeShopSnapshot(next);

  fetch('/api/student/shop', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'purchase', itemId, state: next }),
  }).catch(() => {});

  return { ok: true, state: next };
}

export function equipShopItem(itemId: string | null, kind: 'avatar' | 'title') {
  const current = readShopSnapshot();
  let nextVal: string | null = null;
  if (itemId) {
    const item = SHOP_ITEMS.find((i) => i.id === itemId && i.kind === kind);
    if (!item || !current.ownedIds.includes(item.id)) return;
    nextVal = item.value;
  }
  const next: StudentShopState =
    kind === 'avatar'
      ? { ...current, equippedAvatar: nextVal }
      : { ...current, equippedTitle: nextVal };

  writeShopSnapshot(next);
  fetch('/api/student/shop', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'sync', state: next }),
  }).catch(() => {});
}

export async function activateStreakFreeze(
  todayIso: string
): Promise<{ ok: boolean; message: string }> {
  const current = readShopSnapshot();
  if (current.freezeCharges <= 0) {
    return { ok: false, message: 'Нет зарядов заморозки — купи в магазине!' };
  }
  if (current.lastFreezeDate === todayIso) {
    return { ok: false, message: 'Стрик на сегодня уже защищён ❄️' };
  }

  try {
    const res = await fetch('/api/student/shop', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'use_freeze',
        state: {
          ...current,
          freezeCharges: Math.max(0, current.freezeCharges - 1),
          lastFreezeDate: todayIso,
        },
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      return { ok: false, message: data.error || 'Не удалось активировать заморозку' };
    }
    writeShopSnapshot({
      ...current,
      freezeCharges: Math.max(0, current.freezeCharges - 1),
      lastFreezeDate: todayIso,
    });
    return { ok: true, message: '❄️ Стрик на сегодня защищён!' };
  } catch {
    return { ok: false, message: 'Нет связи с сервером' };
  }
}

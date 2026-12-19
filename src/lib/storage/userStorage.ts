'use client';

const LAST_LESSON_PREFIX = 'mathhub_last_lesson';
const BOARD_V3_PREFIX = 'mathhub_board_v3_';
const LEGACY_SHARED_USER_KEYS = [
  'mathhub_last_lesson',
  'mathhub_shop_v1',
  'mathhub_mistakes_v1',
  'mathhub_daily_solved_v1',
];

export function getUserScopeId(userId?: string | null): string {
  return userId && userId.trim() ? userId.trim() : 'guest';
}

export function getLastLessonStorageKey(userId?: string | null): string {
  return `${LAST_LESSON_PREFIX}_${getUserScopeId(userId)}`;
}

export function getBoardStorageKey(
  topicId?: string | null,
  userId?: string | null
): string {
  return `${BOARD_V3_PREFIX}${getUserScopeId(userId)}_${topicId || 'global'}`;
}

/**
 * Очищает локальное состояние пользователя (последний урок, доски, магазин,
 * банк ошибок, задачу дня и кеш страниц SW) при выходе на общем школьном ПК.
 */
export async function clearUserLocalState(userId?: string | null): Promise<void> {
  if (typeof window === 'undefined') return;

  const scope = getUserScopeId(userId);
  const scopedLastLesson = getLastLessonStorageKey(userId);
  const scopedBoardPrefix = `${BOARD_V3_PREFIX}${scope}_`;
  const scopedHwDraftPrefix = `mathhub_hw_drafts_${scope}_`;

  try {
    const keysToDelete: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (!key) continue;

      if (
        key === scopedLastLesson ||
        LEGACY_SHARED_USER_KEYS.includes(key) ||
        key.startsWith(scopedBoardPrefix) ||
        key.startsWith(scopedHwDraftPrefix) ||
        // Старые неизолированные ключи доски вида mathhub_board_v3_<topicId|global>
        (key.startsWith(BOARD_V3_PREFIX) &&
          !key.slice(BOARD_V3_PREFIX.length).includes('_'))
      ) {
        keysToDelete.push(key);
      }
    }

    for (const key of keysToDelete) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Игнорируем ограничения приватного режима
  }

  try {
    if ('caches' in window) {
      await window.caches.delete('mathhub-pages-v2');
    }
  } catch {
    // Игнорируем ошибки Cache Storage
  }
}

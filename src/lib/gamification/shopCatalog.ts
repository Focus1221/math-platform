export type ShopItemKind = 'avatar' | 'title' | 'freeze';

export interface ShopItem {
  id: string;
  kind: ShopItemKind;
  icon: string;
  name: string;
  description: string;
  priceCoins: number;
  value: string;
}

export interface StudentShopState {
  ownedIds: string[];
  equippedAvatar: string | null;
  equippedTitle: string | null;
  spentCoins: number;
  freezeCharges: number;
  lastFreezeDate: string | null;
}

export const SHOP_ITEMS: ShopItem[] = [
  // Эксклюзивные аватары для Арены и профиля
  {
    id: 'avatar_wizard',
    kind: 'avatar',
    icon: '🧙',
    name: 'Волшебник формул',
    description: 'Эксклюзивный аватар в профиле и на Арене',
    priceCoins: 20,
    value: '🧙',
  },
  {
    id: 'avatar_alien',
    kind: 'avatar',
    icon: '👾',
    name: 'Космо-математик',
    description: 'Пиксельный аватар для матчей Арены',
    priceCoins: 25,
    value: '👾',
  },
  {
    id: 'avatar_ninja',
    kind: 'avatar',
    icon: '🥷',
    name: 'Ниндзя дробей',
    description: 'Скрытный мастер быстрых вычислений',
    priceCoins: 35,
    value: '🥷',
  },
  {
    id: 'avatar_robot',
    kind: 'avatar',
    icon: '🤖',
    name: 'Кибер-гений',
    description: 'Считает без единой ошибки',
    priceCoins: 40,
    value: '🤖',
  },
  {
    id: 'avatar_dragon',
    kind: 'avatar',
    icon: '🐉',
    name: 'Дракон Арены',
    description: 'Легендарный аватар для покорителей боссов',
    priceCoins: 55,
    value: '🐉',
  },
  {
    id: 'avatar_crown',
    kind: 'avatar',
    icon: '👑',
    name: 'Король счёта',
    description: 'Золотая корона для чемпионов класса',
    priceCoins: 75,
    value: '👑',
  },
  // Титулы профиля
  {
    id: 'title_star',
    kind: 'title',
    icon: '✨',
    name: 'Звёздный математик',
    description: 'Отображается рядом с твоим уровнем',
    priceCoins: 20,
    value: '✨ Звёздный математик',
  },
  {
    id: 'title_fractions',
    kind: 'title',
    icon: '🍕',
    name: 'Магистр дробей',
    description: 'Почётный титул знатока долей и процентов',
    priceCoins: 30,
    value: '🍕 Магистр дробей',
  },
  {
    id: 'title_architect',
    kind: 'title',
    icon: '📐',
    name: 'Архитектор чисел',
    description: 'Титул для ценителей точности и геометрии',
    priceCoins: 45,
    value: '📐 Архитектор чисел',
  },
  {
    id: 'title_olympiad',
    kind: 'title',
    icon: '🏆',
    name: 'Юный олимпиец',
    description: 'Титул решателя нестандартных задач',
    priceCoins: 60,
    value: '🏆 Юный олимпиец',
  },
  // Защита стрика
  {
    id: 'streak_freeze',
    kind: 'freeze',
    icon: '❄️',
    name: 'Заморозка стрика',
    description:
      'Сохранит твою серию дней, если сегодня нет времени на урок (до 2 зарядов)',
    priceCoins: 30,
    value: 'freeze',
  },
];

export function getTotalCoinsFromXp(xp: number): number {
  return Math.floor(Math.max(0, Number(xp) || 0) / 10);
}

export function getAvailableCoins(xp: number, spentCoins: number): number {
  return Math.max(0, getTotalCoinsFromXp(xp) - Math.max(0, spentCoins));
}

export function getUnlockedShopAvatars(state: StudentShopState): string[] {
  return SHOP_ITEMS.filter(
    (item) => item.kind === 'avatar' && state.ownedIds.includes(item.id)
  ).map((item) => item.value);
}

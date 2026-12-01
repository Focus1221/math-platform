import type { TaskDifficulty } from '@/lib/math/generators';

export type ArenaMode = 'boss' | 'battle';
export type ArenaPhase = 'lobby' | 'playing' | 'finished';
export type ArenaDifficultyMode = 'adaptive' | TaskDifficulty;
export type ArenaFormatMode = 'mix' | 'blitz' | 'classic';
export type ArenaCardFormat =
  | 'native_choice'
  | 'blitz_choice'
  | 'true_false'
  | 'numeric_duel'
  | 'exact_input';

export interface ArenaBossDef {
  id: string;
  name: string;
  title: string;
  emoji: string;
  gradient: string;
  quarter?: 1 | 2 | 3 | 4;
  defaultGeneratorId: string;
}

export const ARENA_BOSSES: ArenaBossDef[] = [
  {
    id: 'golem',
    name: 'Голем Уравнений',
    title: 'Хранитель натуральных чисел',
    emoji: '🗿',
    gradient: 'from-indigo-600 via-blue-600 to-cyan-600',
    quarter: 1,
    defaultGeneratorId: 'q1_equations',
  },
  {
    id: 'dragon',
    name: 'Дракон Дробей',
    title: 'Повелитель общих знаменателей',
    emoji: '🐉',
    gradient: 'from-rose-600 via-orange-600 to-amber-500',
    quarter: 2,
    defaultGeneratorId: 'q2_add_sub_frac',
  },
  {
    id: 'cyborg',
    name: 'Киборг Десятичных',
    title: 'Мастер бегущей запятой',
    emoji: '🤖',
    gradient: 'from-emerald-600 via-teal-600 to-sky-600',
    quarter: 3,
    defaultGeneratorId: 'q3_dec_add_sub',
  },
  {
    id: 'sphinx',
    name: 'Сфинкс Процентов',
    title: 'Страж углов и диаграмм',
    emoji: '🦁',
    gradient: 'from-amber-500 via-orange-500 to-fuchsia-600',
    quarter: 4,
    defaultGeneratorId: 'q4_percent_calc',
  },
  {
    id: 'titan',
    name: 'Космический Титан',
    title: 'Финальный босс 5 класса',
    emoji: '👾',
    gradient: 'from-violet-700 via-purple-600 to-pink-600',
    defaultGeneratorId: 'q4_final_review',
  },
];

export const PLAYER_AVATARS = [
  '🦊',
  '🐼',
  '🐯',
  '🦁',
  '🐸',
  '🦉',
  '🦄',
  '🐙',
  '🦖',
  '🚀',
  '⚡',
  '🌟',
];

export interface ArenaPlayer {
  id: string;
  name: string;
  avatar: string;
  score: number;
  damage: number;
  solved: number;
  streak: number;
  bestStreak: number;
}

export interface ArenaHitFeedItem {
  id: string;
  playerName: string;
  avatar: string;
  amount: number;
  isCrit: boolean;
  isSuper?: boolean;
  formatLabel?: string;
}

export interface ArenaRoomState {
  code: string;
  mode: ArenaMode;
  phase: ArenaPhase;
  /** Основной ID темы (для обратной совместимости) */
  generatorId: string;
  /** Полный список тем в боевой колоде */
  generatorIds: string[];
  topicTitle: string;
  /** Базовая сложность или адаптивная лестница */
  difficulty: TaskDifficulty;
  difficultyMode: ArenaDifficultyMode;
  /** Режим форматов карточек */
  formatMode: ArenaFormatMode;
  bossId: string;
  bossMaxHp: number;
  bossHp: number;
  durationSec: number;
  endsAt: number | null;
  victory: boolean | null;
  players: ArenaPlayer[];
  recentHits: ArenaHitFeedItem[];
}

export interface PlayerJoinPayload {
  id: string;
  name: string;
  avatar: string;
}

export interface PlayerHitPayload {
  id: string;
  name: string;
  avatar: string;
  damage: number;
  points: number;
  streak: number;
  isSuper?: boolean;
  formatLabel?: string;
}

export function generateArenaCode(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}

export function pickBossForQuarter(quarter?: number): ArenaBossDef {
  return (
    ARENA_BOSSES.find((b) => b.quarter === quarter) || ARENA_BOSSES[4]
  );
}

export function pickBossForGenerator(
  generatorId: string,
  quarter?: number
): ArenaBossDef {
  const byId = (id: string) =>
    ARENA_BOSSES.find((b) => b.id === id) || ARENA_BOSSES[4];

  if (generatorId === 'q4_final_review') return byId('titan');

  if (
    generatorId.includes('_dec_') ||
    generatorId.includes('_sets_') ||
    generatorId === 'q3_joint_work' ||
    generatorId === 'q3_soch'
  ) {
    return byId('cyborg');
  }

  if (
    generatorId.includes('frac') ||
    generatorId.includes('mixed') ||
    generatorId.includes('common') ||
    generatorId.includes('reciprocal') ||
    generatorId === 'q2_soch'
  ) {
    return byId('dragon');
  }

  if (generatorId.startsWith('q4_') || quarter === 4) return byId('sphinx');
  if (generatorId.startsWith('q1_') || quarter === 1) return byId('golem');

  return pickBossForQuarter(quarter);
}

export function calcHitReward(
  nextStreak: number,
  opts?: {
    difficulty?: TaskDifficulty;
    isSuper?: boolean;
    isExactInput?: boolean;
  }
): {
  damage: number;
  points: number;
  isCrit: boolean;
  isSuper: boolean;
} {
  const diff = opts?.difficulty || 'base';
  const isCrit = nextStreak >= 3;
  const isSuper = Boolean(opts?.isSuper);
  const isExact = Boolean(opts?.isExactInput);

  const tierDamage = diff === 'pro' ? 30 : diff === 'standard' ? 25 : 20;
  const tierPoints = diff === 'pro' ? 140 : diff === 'standard' ? 120 : 100;

  let damage = tierDamage + (isExact ? 5 : 0);
  let points = tierPoints + (isExact ? 25 : 0);

  if (isCrit) {
    damage = Math.round(damage * 1.45);
    points += 45 + Math.min(nextStreak, 8) * 15;
  }

  if (isSuper) {
    damage = Math.round(damage * 2);
    points = Math.round(points * 2);
  }

  return { damage, points, isCrit, isSuper };
}

export function formatArenaTimer(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function getBossStage(hp: number, maxHp: number): {
  stage: 1 | 2 | 3;
  badge: string;
} {
  const ratio = maxHp > 0 ? hp / maxHp : 1;
  if (ratio <= 0.2) {
    return { stage: 3, badge: '⚡ ФИНАЛЬНЫЙ ЩИТ' };
  }
  if (ratio <= 0.5) {
    return { stage: 2, badge: '🔥 ЯРОСТЬ БОССА' };
  }
  return { stage: 1, badge: '⚔️ БОЙ ИДЁТ' };
}
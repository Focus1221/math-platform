import type { TaskDifficulty } from '@/lib/math/generators';

export type ArenaMode = 'boss' | 'battle';
export type ArenaPhase = 'lobby' | 'playing' | 'finished';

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
}

export interface ArenaRoomState {
  code: string;
  mode: ArenaMode;
  phase: ArenaPhase;
  generatorId: string;
  topicTitle: string;
  difficulty: TaskDifficulty;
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

  // Десятичные дроби, множества и совместная работа -> Киборг
  if (
    generatorId.includes('_dec_') ||
    generatorId.includes('_sets_') ||
    generatorId === 'q3_joint_work' ||
    generatorId === 'q3_soch'
  ) {
    return byId('cyborg');
  }

  // Все темы на обыкновенные дроби (включая 1-ю четверть №15–19 и 3-ю №29) -> Дракон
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

export function calcHitReward(nextStreak: number): {
  damage: number;
  points: number;
  isCrit: boolean;
} {
  const isCrit = nextStreak >= 3;
  const damage = isCrit ? 35 : 20;
  const points = isCrit ? 150 + Math.min(nextStreak, 8) * 15 : 100;
  return { damage, points, isCrit };
}

export function formatArenaTimer(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
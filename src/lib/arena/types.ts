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
}

export const ARENA_BOSSES: ArenaBossDef[] = [
  {
    id: 'golem',
    name: 'Голем Уравнений',
    title: 'Хранитель натуральных чисел',
    emoji: '🗿',
    gradient: 'from-indigo-600 via-blue-600 to-cyan-600',
    quarter: 1,
  },
  {
    id: 'dragon',
    name: 'Дракон Дробей',
    title: 'Повелитель общих знаменателей',
    emoji: '🐉',
    gradient: 'from-rose-600 via-orange-600 to-amber-500',
    quarter: 2,
  },
  {
    id: 'cyborg',
    name: 'Киборг Десятичных',
    title: 'Мастер бегущей запятой',
    emoji: '🤖',
    gradient: 'from-emerald-600 via-teal-600 to-sky-600',
    quarter: 3,
  },
  {
    id: 'sphinx',
    name: 'Сфинкс Процентов',
    title: 'Страж углов и диаграмм',
    emoji: '🦁',
    gradient: 'from-amber-500 via-orange-500 to-fuchsia-600',
    quarter: 4,
  },
  {
    id: 'titan',
    name: 'Космический Титан',
    title: 'Финальный босс 5 класса',
    emoji: '👾',
    gradient: 'from-violet-700 via-purple-600 to-pink-600',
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
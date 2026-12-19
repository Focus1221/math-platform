import type { TaskDifficulty } from '@/lib/math/generators';

export type ArenaMode = 'boss' | 'battle' | 'teams';
export type ArenaPhase = 'lobby' | 'playing' | 'finished';
export type ArenaDifficultyMode = 'adaptive' | TaskDifficulty;
export type ArenaFormatMode = 'mix' | 'blitz' | 'classic';
export type ArenaCardFormat =
  | 'native_choice'
  | 'blitz_choice'
  | 'true_false'
  | 'numeric_duel'
  | 'exact_input';

export interface ArenaTeamDef {
  id: number;
  name: string;
  emoji: string;
  barCls: string;
  badgeCls: string;
  cardCls: string;
}

export const ARENA_TEAMS: ArenaTeamDef[] = [
  {
    id: 1,
    name: 'Команда 1 · Волна',
    emoji: '💧',
    barCls: 'from-sky-500 to-blue-600',
    badgeCls: 'bg-sky-100 text-sky-800 border-sky-300',
    cardCls: 'border-sky-300 bg-sky-50/70',
  },
  {
    id: 2,
    name: 'Команда 2 · Лес',
    emoji: '🌿',
    barCls: 'from-emerald-500 to-teal-600',
    badgeCls: 'bg-emerald-100 text-emerald-800 border-emerald-300',
    cardCls: 'border-emerald-300 bg-emerald-50/70',
  },
  {
    id: 3,
    name: 'Команда 3 · Пламя',
    emoji: '🔥',
    barCls: 'from-amber-500 to-orange-600',
    badgeCls: 'bg-amber-100 text-amber-900 border-amber-300',
    cardCls: 'border-amber-300 bg-amber-50/70',
  },
  {
    id: 4,
    name: 'Команда 4 · Молния',
    emoji: '⚡',
    barCls: 'from-violet-500 to-fuchsia-600',
    badgeCls: 'bg-violet-100 text-violet-800 border-violet-300',
    cardCls: 'border-violet-300 bg-violet-50/70',
  },
];

export interface ArenaMistakeStat {
  key: string;
  prompt: string;
  answer: string;
  missCount: number;
}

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
  teamId?: number;
  score: number;
  damage: number;
  solved: number;
  wrong: number;
  streak: number;
  bestStreak: number;
}

export interface ArenaHitFeedItem {
  id: string;
  kind?: 'hit' | 'miss';
  playerName: string;
  avatar: string;
  amount: number;
  isCrit: boolean;
  isSuper?: boolean;
  formatLabel?: string;
}

export interface ArenaRoomState {
  code: string;
  hostToken?: string;
  mode: ArenaMode;
  teamCount?: 2 | 3 | 4;
  phase: ArenaPhase;
  generatorId: string;
  generatorIds: string[];
  topicTitle: string;
  difficulty: TaskDifficulty;
  difficultyMode: ArenaDifficultyMode;
  formatMode: ArenaFormatMode;
  bossId: string;
  bossMaxHp: number;
  bossHp: number;
  durationSec: number;
  endsAt: number | null;
  hostNow?: number;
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

export interface PlayerMissPayload {
  id: string;
  name: string;
  avatar: string;
  penaltyPoints: number;
  bossHeal: number;
  prompt?: string;
  correctAnswer?: string;
}

export function generateArenaCode(): string {
  const range = 9000;
  const maxValid = Math.floor(0x100000000 / range) * range;
  const buf = new Uint32Array(1);

  while (true) {
    globalThis.crypto.getRandomValues(buf);
    if (buf[0] < maxValid) {
      return String(1000 + (buf[0] % range));
    }
  }
}

export function generateHostToken(): string {
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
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
    cardFormat?: ArenaCardFormat;
  }
): {
  damage: number;
  points: number;
  isCrit: boolean;
  isSuper: boolean;
} {
  const diff = opts?.difficulty || 'base';
  const format = opts?.cardFormat || 'blitz_choice';
  const isCrit = nextStreak >= 3;
  const isSuper = Boolean(opts?.isSuper);

  const tierBonusDmg = diff === 'pro' ? 10 : diff === 'standard' ? 5 : 0;
  const tierBonusPts = diff === 'pro' ? 40 : diff === 'standard' ? 20 : 0;

  // В «Верно/Ловушка» (50/50) базовая награда ниже, чтобы случайное нажатие не давало плюса
  const baseDamage =
    format === 'true_false'
      ? 15
      : format === 'exact_input'
        ? 25
        : 20;
  const basePoints =
    format === 'true_false'
      ? 60
      : format === 'exact_input'
        ? 130
        : 100;

  let damage = baseDamage + tierBonusDmg;
  let points = basePoints + tierBonusPts;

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

export function calcMissPenalty(opts: {
  cardFormat: ArenaCardFormat;
  consecutiveMisses: number;
  elapsedMs: number;
}): {
  penaltyPoints: number;
  bossHeal: number;
  freezeMs: number;
  tooFast: boolean;
} {
  const tooFast = opts.elapsedMs < 1200;
  const misses = Math.max(1, opts.consecutiveMisses);

  // Штраф сбалансирован так, чтобы при угадывании наугад игрок уходил в 0 или минус
  const penaltyPoints =
    opts.cardFormat === 'true_false'
      ? 65
      : opts.cardFormat === 'exact_input'
        ? 30
        : 50;

  const bossHeal = opts.cardFormat === 'exact_input' ? 10 : 15;

  let freezeMs =
    opts.cardFormat === 'exact_input'
      ? misses >= 2
        ? 3500
        : 2000
      : misses === 1
        ? 2500
        : misses === 2
          ? 4000
          : 6000;

  if (tooFast) {
    freezeMs += 2000;
  }

  return { penaltyPoints, bossHeal, freezeMs, tooFast };
}

export function calcAccuracy(solved: number, wrong: number): number {
  const total = solved + wrong;
  if (total <= 0) return 100;
  return Math.round((solved / total) * 100);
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
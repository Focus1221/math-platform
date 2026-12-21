'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { createClient } from '@/lib/supabase/client';
import ConfettiBurst from '@/components/ui/ConfettiBurst';
import MathMarkdown from '@/components/lesson/MathMarkdown';
import ArenaFoTransferModal from './ArenaFoTransferModal';
import { playSound } from '@/lib/audio/sound';
import {
  ALL_GENERATORS,
  GENERATOR_LIST,
  type TaskDifficulty,
} from '@/lib/math/generators';
import {
  ARENA_BOSSES,
  ARENA_TEAMS,
  calcAccuracy,
  formatArenaTimer,
  generateArenaCode,
  generateHostToken,
  getBossStage,
  pickBossForGenerator,
  pickBossForQuarter,
  type ArenaDifficultyMode,
  type ArenaFormatMode,
  type ArenaHitFeedItem,
  type ArenaMistakeStat,
  type ArenaMode,
  type ArenaPhase,
  type ArenaPlayer,
  type ArenaRoomState,
  type PlayerHitPayload,
  type PlayerJoinPayload,
  type PlayerMissPayload,
} from '@/lib/arena/types';
import type { RealtimeChannel } from '@supabase/supabase-js';

interface Props {
  onExit: () => void;
}

const MAX_ARENA_PLAYERS = 60;
const PLAYER_HIT_COOLDOWN_MS = 550;
const PLAYER_MISS_COOLDOWN_MS = 1200;

const HP_PRESETS = [
  { value: 250, label: '250 HP (разминка)' },
  { value: 500, label: '500 HP (10–15 уч.)' },
  { value: 800, label: '800 HP (целый класс)' },
  { value: 1200, label: '1200 HP (мега-босс)' },
];

const DURATION_PRESETS = [
  { value: 120, label: '2 мин' },
  { value: 180, label: '3 мин' },
  { value: 300, label: '5 мин' },
];

const DIFF_OPTIONS: { id: ArenaDifficultyMode; label: string }[] = [
  { id: 'adaptive', label: '✨ Динамика' },
  { id: 'base', label: '🌱 База' },
  { id: 'standard', label: '⚡ Станд.' },
  { id: 'pro', label: '🔥 Профи' },
];

const FORMAT_OPTIONS: {
  id: ArenaFormatMode;
  label: string;
  desc: string;
}[] = [
  {
    id: 'mix',
    label: '🎲 Полный микс',
    desc: 'Блиц + Ловушки + Дуэли + Точный ввод + Суперудары ×2',
  },
  {
    id: 'blitz',
    label: '⚡ Супер-блиц (1 тап)',
    desc: 'Только быстрые кнопочные атаки без клавиатуры',
  },
  {
    id: 'classic',
    label: '⌨️ Классика',
    desc: 'Упор на самостоятельный ввод ответа',
  },
];

function clampInt(raw: unknown, min: number, max: number): number {
  const num = Number(raw);
  if (!Number.isFinite(num)) return min;
  return Math.max(min, Math.min(max, Math.round(num)));
}

function cleanPlayerName(raw: unknown, fallback = 'Игрок'): string {
  const text = String(raw || '').trim().slice(0, 24);
  return text || fallback;
}

function pickBalancedTeamId(players: ArenaPlayer[], teamCount: number): number {
  const counts = Array.from({ length: teamCount }, (_, i) => ({
    id: i + 1,
    count: players.filter((p) => p.teamId === i + 1).length,
  }));
  counts.sort((a, b) => a.count - b.count || a.id - b.id);
  return counts[0]?.id || 1;
}

export default function ArenaHostView({ onExit }: Props) {
  const supabase = useMemo(() => createClient(), []);

  // Настройки до открытия лобби
  const [roomCode, setRoomCode] = useState<string>('');
  const [hostToken, setHostToken] = useState<string>('');
  const [mode, setMode] = useState<ArenaMode>('boss');
  const [teamCount, setTeamCount] = useState<2 | 3 | 4>(3);
  const [gradeFilter, setGradeFilter] = useState<5 | 6>(5);
  const [selectedGeneratorIds, setSelectedGeneratorIds] = useState<string[]>([
    'q1_natural',
  ]);
  const [topicQuarterTab, setTopicQuarterTab] = useState<1 | 2 | 3 | 4>(1);
  const [multiSelectOpen, setMultiSelectOpen] = useState<boolean>(false);
  const [difficultyMode, setDifficultyMode] =
    useState<ArenaDifficultyMode>('adaptive');
  const [formatMode, setFormatMode] = useState<ArenaFormatMode>('mix');
  const [bossId, setBossId] = useState<string>('golem');
  const [bossMaxHp, setBossMaxHp] = useState<number>(500);
  const [durationSec, setDurationSec] = useState<number>(180);

  // Живое состояние комнаты
  const [phase, setPhase] = useState<ArenaPhase>('lobby');
  const [bossHp, setBossHp] = useState<number>(500);
  const [endsAt, setEndsAt] = useState<number | null>(null);
  const [remainingSec, setRemainingSec] = useState<number>(180);
  const [victory, setVictory] = useState<boolean | null>(null);
  const [players, setPlayers] = useState<ArenaPlayer[]>([]);
  const [recentHits, setRecentHits] = useState<ArenaHitFeedItem[]>([]);
  const [mistakes, setMistakes] = useState<ArenaMistakeStat[]>([]);
  const [revealedMistakes, setRevealedMistakes] = useState<Record<string, boolean>>({});
  const [foModalOpen, setFoModalOpen] = useState<boolean>(false);
  const [bossShakeKey, setBossShakeKey] = useState<number>(0);
  const [confettiKey, setConfettiKey] = useState<number>(0);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [channelReady, setChannelReady] = useState<boolean>(false);
  const [reconnectTick, setReconnectTick] = useState<number>(0);

  const channelRef = useRef<RealtimeChannel | null>(null);
  const stateRef = useRef<ArenaRoomState | null>(null);
  const lastHitAtRef = useRef(new Map<string, number>());
  const lastMissAtRef = useRef(new Map<string, number>());

  const groupedGenerators = useMemo(() => {
    const groups: Record<1 | 2 | 3 | 4, typeof GENERATOR_LIST> = {
      1: [],
      2: [],
      3: [],
      4: [],
    };
    for (const item of GENERATOR_LIST) {
      if ((item.gradeNumber ?? 5) !== gradeFilter) continue;
      groups[item.quarter].push(item);
    }
    return groups;
  }, [gradeFilter]);

  const primaryGeneratorId = selectedGeneratorIds[0] || 'q1_natural';
  const primaryGen = ALL_GENERATORS[primaryGeneratorId] || GENERATOR_LIST[0];

  const topicTitle = useMemo(() => {
    if (selectedGeneratorIds.length === 1) {
      return primaryGen?.title || 'Математика';
    }
    const quarters = Array.from(
      new Set(
        selectedGeneratorIds
          .map((id) => ALL_GENERATORS[id]?.quarter)
          .filter(Boolean)
      )
    );
    if (quarters.length === 1) {
      const q = quarters[0] as 1 | 2 | 3 | 4;
      const nonSochCount = groupedGenerators[q].filter(
        (g) => !g.id.endsWith('_soch') && g.id !== 'q4_final_review'
      ).length;
      if (selectedGeneratorIds.length >= nonSochCount) {
        return `Микс ${q}-й четверти (${selectedGeneratorIds.length} тем)`;
      }
      return `${q} четверть · Микс (${selectedGeneratorIds.length} тем)`;
    }
    if (selectedGeneratorIds.length >= 20) {
      return `Супер-микс (${selectedGeneratorIds.length} тем)`;
    }
    return `Сборный микс (${selectedGeneratorIds.length} тем)`;
  }, [selectedGeneratorIds, primaryGen?.title, groupedGenerators]);

  const activeBoss =
    ARENA_BOSSES.find((b) => b.id === bossId) || ARENA_BOSSES[0];

  const fallbackDifficulty: TaskDifficulty =
    difficultyMode === 'adaptive' ? 'base' : difficultyMode;

  const currentSnapshot: ArenaRoomState = useMemo(
    () => ({
      code: roomCode,
      hostToken,
      mode,
      teamCount,
      phase,
      generatorId: primaryGeneratorId,
      generatorIds: selectedGeneratorIds,
      topicTitle,
      difficulty: fallbackDifficulty,
      difficultyMode,
      formatMode,
      bossId,
      bossMaxHp,
      bossHp,
      durationSec,
      endsAt,
      victory,
      players,
      recentHits,
    }),
    [
      roomCode,
      hostToken,
      mode,
      teamCount,
      phase,
      primaryGeneratorId,
      selectedGeneratorIds,
      topicTitle,
      fallbackDifficulty,
      difficultyMode,
      formatMode,
      bossId,
      bossMaxHp,
      bossHp,
      durationSec,
      endsAt,
      victory,
      players,
      recentHits,
    ]
  );

  useEffect(() => {
    stateRef.current = currentSnapshot;
  }, [currentSnapshot]);

  const broadcastState = useCallback((nextState: ArenaRoomState) => {
    const ch = channelRef.current;
    if (!ch) return;
    void ch.send({
      type: 'broadcast',
      event: 'state_sync',
      payload: {
        ...nextState,
        hostNow: Date.now(),
      },
    });
  }, []);

  // Генерация QR-кода для проектора
  useEffect(() => {
    if (!roomCode) return;
    const url = `${window.location.origin}/arena?code=${roomCode}`;
    QRCode.toDataURL(url, {
      width: 220,
      margin: 1,
      color: { dark: '#0F172A', light: '#FFFFFF' },
    })
      .then(setQrDataUrl)
      .catch(() => {});
  }, [roomCode]);

  // Подключение к Supabase Realtime каналу комнаты
  useEffect(() => {
    if (!roomCode) return;

    let cancelled = false;
    const channel = supabase.channel(`arena:${roomCode}`, {
      config: { broadcast: { self: false } },
    });
    channelRef.current = channel;

    channel
      .on('broadcast', { event: 'player_join' }, ({ payload }) => {
        const data = payload as Partial<PlayerJoinPayload>;
        if (!data?.id || !data?.name) return;

        const safeName = cleanPlayerName(data.name);
        const safeAvatar = String(data.avatar || '🦊').slice(0, 4);

        const snap = stateRef.current;
        if (!snap) return;

        const exists = snap.players.some((p) => p.id === data.id);
        if (!exists && snap.players.length >= MAX_ARENA_PLAYERS) return;

        playSound('click');
        const nextTeamCount = snap.teamCount || 3;
        const nextPlayers = exists
          ? snap.players.map((p) =>
              p.id === data.id
                ? {
                    ...p,
                    name: safeName,
                    avatar: safeAvatar || p.avatar,
                    teamId:
                      snap.mode === 'teams'
                        ? p.teamId || pickBalancedTeamId(snap.players, nextTeamCount)
                        : p.teamId,
                  }
                : p
            )
          : [
              ...snap.players,
              {
                id: data.id,
                name: safeName,
                avatar: safeAvatar,
                teamId:
                  snap.mode === 'teams'
                    ? pickBalancedTeamId(snap.players, nextTeamCount)
                    : undefined,
                score: 0,
                damage: 0,
                solved: 0,
                wrong: 0,
                streak: 0,
                bestStreak: 0,
              },
            ];

        setPlayers(nextPlayers);
        const nextState: ArenaRoomState = { ...snap, players: nextPlayers };
        stateRef.current = nextState;
        broadcastState(nextState);
      })
      .on('broadcast', { event: 'request_state' }, () => {
        if (stateRef.current) {
          broadcastState(stateRef.current);
        }
      })
      .on('broadcast', { event: 'player_hit' }, ({ payload }) => {
        const hit = payload as Partial<PlayerHitPayload>;
        const snap = stateRef.current;
        if (!snap || snap.phase !== 'playing' || !hit?.id) return;

        // Антиспам-кулдаун на удары одного игрока
        const nowMs = Date.now();
        const prevHitMs = lastHitAtRef.current.get(hit.id) || 0;
        if (nowMs - prevHitMs < PLAYER_HIT_COOLDOWN_MS) return;

        const exists = snap.players.some((p) => p.id === hit.id);
        if (!exists && snap.players.length >= MAX_ARENA_PLAYERS) return;

        lastHitAtRef.current.set(hit.id, nowMs);

        const isSuper = Boolean(hit.isSuper);
        // Верхние границы соответствуют максимумам calcHitReward (защита от подмены пакетов)
        const dmg = clampInt(hit.damage, 0, isSuper ? 110 : 60);
        const pts = clampInt(hit.points, 0, isSuper ? 700 : 360);
        const streak = clampInt(hit.streak, 0, 100);
        const isCrit = streak >= 3;
        const safeName = cleanPlayerName(hit.name);
        const safeAvatar = String(hit.avatar || '🦊').slice(0, 4);

        const nextPlayers: ArenaPlayer[] = exists
          ? snap.players.map((p) =>
              p.id === hit.id
                ? {
                    ...p,
                    name: hit.name ? safeName : p.name,
                    avatar: hit.avatar ? safeAvatar : p.avatar,
                    score: p.score + pts,
                    damage: p.damage + dmg,
                    solved: p.solved + 1,
                    streak,
                    bestStreak: Math.max(p.bestStreak, streak),
                  }
                : p
            )
          : [
              ...snap.players,
              {
                id: hit.id,
                name: safeName,
                avatar: safeAvatar,
                teamId:
                  snap.mode === 'teams'
                    ? pickBalancedTeamId(snap.players, snap.teamCount || 3)
                    : undefined,
                score: pts,
                damage: dmg,
                solved: 1,
                wrong: 0,
                streak,
                bestStreak: streak,
              },
            ];

        const nextHp =
          snap.mode === 'boss' ? Math.max(0, snap.bossHp - dmg) : snap.bossHp;
        const bossDefeated = snap.mode === 'boss' && nextHp <= 0;

        const feedItem: ArenaHitFeedItem = {
          id: `${nowMs}-${Math.random().toString(36).slice(2, 6)}`,
          kind: 'hit',
          playerName: safeName,
          avatar: safeAvatar,
          amount: snap.mode === 'boss' ? dmg : pts,
          isCrit,
          isSuper,
          formatLabel: hit.formatLabel
            ? String(hit.formatLabel).slice(0, 32)
            : undefined,
        };
        const nextHits = [feedItem, ...snap.recentHits].slice(0, 6);

        setPlayers(nextPlayers);
        setBossHp(nextHp);
        setRecentHits(nextHits);

        if (snap.mode === 'boss') {
          setBossShakeKey((k) => k + 1);
        }

        if (bossDefeated) {
          playSound('celebrate');
          setPhase('finished');
          setVictory(true);
          setConfettiKey((k) => k + 1);
          const doneState: ArenaRoomState = {
            ...snap,
            phase: 'finished',
            bossHp: 0,
            victory: true,
            players: nextPlayers,
            recentHits: nextHits,
          };
          stateRef.current = doneState;
          broadcastState(doneState);
        } else {
          playSound(isSuper || isCrit ? 'celebrate' : 'success');
          const nextState: ArenaRoomState = {
            ...snap,
            bossHp: nextHp,
            players: nextPlayers,
            recentHits: nextHits,
          };
          stateRef.current = nextState;
          broadcastState(nextState);
        }
      })
      .on('broadcast', { event: 'player_miss' }, ({ payload }) => {
        const miss = payload as Partial<PlayerMissPayload>;
        const snap = stateRef.current;
        if (!snap || snap.phase !== 'playing' || !miss?.id) return;

        // Антиспам-кулдаун на промахи (защита от накрутки лечения босса)
        const nowMs = Date.now();
        const prevMissMs = lastMissAtRef.current.get(miss.id) || 0;
        if (nowMs - prevMissMs < PLAYER_MISS_COOLDOWN_MS) return;

        const exists = snap.players.some((p) => p.id === miss.id);
        if (!exists && snap.players.length >= MAX_ARENA_PLAYERS) return;

        lastMissAtRef.current.set(miss.id, nowMs);

        const penalty = clampInt(miss.penaltyPoints, 0, 80);
        const heal = clampInt(miss.bossHeal, 0, 20);
        const safeName = cleanPlayerName(miss.name);
        const safeAvatar = String(miss.avatar || '🦊').slice(0, 4);

        const missPrompt = String(miss.prompt || '').trim().slice(0, 220);
        const missAnswer = String(miss.correctAnswer || '').trim().slice(0, 80);
        if (missPrompt) {
          setMistakes((prev) => {
            const key = `${missPrompt}|${missAnswer}`;
            const idx = prev.findIndex((m) => m.key === key);
            if (idx >= 0) {
              return prev.map((m, i) =>
                i === idx ? { ...m, missCount: m.missCount + 1 } : m
              );
            }
            return [
              ...prev.slice(-24),
              { key, prompt: missPrompt, answer: missAnswer, missCount: 1 },
            ];
          });
        }

        const nextPlayers: ArenaPlayer[] = exists
          ? snap.players.map((p) =>
              p.id === miss.id
                ? {
                    ...p,
                    name: miss.name ? safeName : p.name,
                    avatar: miss.avatar ? safeAvatar : p.avatar,
                    score: Math.max(0, p.score - penalty),
                    wrong: (p.wrong || 0) + 1,
                    streak: 0,
                  }
                : p
            )
          : [
              ...snap.players,
              {
                id: miss.id,
                name: safeName,
                avatar: safeAvatar,
                teamId:
                  snap.mode === 'teams'
                    ? pickBalancedTeamId(snap.players, snap.teamCount || 3)
                    : undefined,
                score: 0,
                damage: 0,
                solved: 0,
                wrong: 1,
                streak: 0,
                bestStreak: 0,
              },
            ];

        const nextHp =
          snap.mode === 'boss'
            ? Math.min(snap.bossMaxHp, snap.bossHp + heal)
            : snap.bossHp;

        const feedItem: ArenaHitFeedItem = {
          id: `${nowMs}-${Math.random().toString(36).slice(2, 6)}`,
          kind: 'miss',
          playerName: safeName,
          avatar: safeAvatar,
          amount: snap.mode === 'boss' ? heal : penalty,
          isCrit: false,
        };
        const nextHits = [feedItem, ...snap.recentHits].slice(0, 6);

        playSound('error');
        setPlayers(nextPlayers);
        setBossHp(nextHp);
        setRecentHits(nextHits);

        const nextState: ArenaRoomState = {
          ...snap,
          bossHp: nextHp,
          players: nextPlayers,
          recentHits: nextHits,
        };
        stateRef.current = nextState;
        broadcastState(nextState);
      })
      .subscribe((status) => {
        if (cancelled) return;
        if (status === 'SUBSCRIBED') {
          setChannelReady(true);
          if (stateRef.current) {
            broadcastState(stateRef.current);
          }
        } else if (
          status === 'CLOSED' ||
          status === 'CHANNEL_ERROR' ||
          status === 'TIMED_OUT'
        ) {
          setChannelReady(false);
        }
      });

    return () => {
      cancelled = true;
      setChannelReady(false);
      channelRef.current = null;
      void supabase.removeChannel(channel);
    };
  }, [roomCode, reconnectTick, supabase, broadcastState]);

  // Авто-переподключение при возврате на вкладку или восстановлении сети
  useEffect(() => {
    if (!roomCode) return;

    const handleResume = () => {
      if (document.visibilityState === 'visible' && !channelReady) {
        setReconnectTick((t) => t + 1);
      }
    };

    window.addEventListener('online', handleResume);
    document.addEventListener('visibilitychange', handleResume);
    return () => {
      window.removeEventListener('online', handleResume);
      document.removeEventListener('visibilitychange', handleResume);
    };
  }, [roomCode, channelReady]);

  // Регулярный heartbeat состояния каждые 2.5 сек во всех фазах (включая finished)
  useEffect(() => {
    if (!roomCode || !channelReady) return;

    const id = setInterval(() => {
      if (stateRef.current) {
        broadcastState(stateRef.current);
      }
    }, 2500);

    return () => clearInterval(id);
  }, [roomCode, channelReady, broadcastState]);

  const finishGame = useCallback(
    (isVictory: boolean) => {
      const snap = stateRef.current;
      if (!snap || snap.phase === 'finished') return;

      playSound('celebrate');
      setPhase('finished');
      setVictory(isVictory);
      setConfettiKey((k) => k + 1);

      const doneState: ArenaRoomState = {
        ...snap,
        phase: 'finished',
        victory: isVictory,
      };
      stateRef.current = doneState;
      broadcastState(doneState);
    },
    [broadcastState]
  );

  // Живой таймер раунда
  useEffect(() => {
    if (phase !== 'playing' || !endsAt) return;

    const tick = () => {
      const left = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
      setRemainingSec(left);
      if (left <= 0) {
        finishGame(mode !== 'boss');
      }
    };

    tick();
    const id = setInterval(tick, 500);
    return () => clearInterval(id);
  }, [phase, endsAt, mode, finishGame]);

  function handleOpenLobby() {
    playSound('click');
    const code = generateArenaCode();
    const nextToken = generateHostToken();
    lastHitAtRef.current.clear();
    lastMissAtRef.current.clear();
    setRoomCode(code);
    setHostToken(nextToken);
    setPhase('lobby');
    setBossHp(bossMaxHp);
    setVictory(null);
    setPlayers([]);
    setRecentHits([]);
    setMistakes([]);
    setRevealedMistakes({});
    setRemainingSec(durationSec);
  }

  function handleShuffleTeams() {
    const snap = stateRef.current;
    if (!snap || snap.mode !== 'teams') return;
    playSound('click');
    const shuffled = [...snap.players].sort(() => Math.random() - 0.5);
    const assigned = shuffled.map((p, idx) => ({
      ...p,
      teamId: (idx % teamCount) + 1,
    }));
    setPlayers(assigned);
    const nextState: ArenaRoomState = { ...snap, players: assigned };
    stateRef.current = nextState;
    broadcastState(nextState);
  }

  function handleStartMatch() {
    const snap = stateRef.current;
    if (!snap) return;

    playSound('celebrate');
    lastHitAtRef.current.clear();
    lastMissAtRef.current.clear();
    const now = Date.now();
    const nextEndsAt = now + durationSec * 1000;
    const resetPlayers = snap.players.map((p, idx) => ({
      ...p,
      teamId: snap.mode === 'teams' ? p.teamId || (idx % teamCount) + 1 : p.teamId,
      score: 0,
      damage: 0,
      solved: 0,
      wrong: 0,
      streak: 0,
      bestStreak: 0,
    }));

    setPhase('playing');
    setBossHp(bossMaxHp);
    setEndsAt(nextEndsAt);
    setRemainingSec(durationSec);
    setVictory(null);
    setPlayers(resetPlayers);
    setRecentHits([]);
    setMistakes([]);
    setRevealedMistakes({});

    const startedState: ArenaRoomState = {
      ...snap,
      phase: 'playing',
      bossHp: bossMaxHp,
      bossMaxHp,
      endsAt: nextEndsAt,
      victory: null,
      players: resetPlayers,
      recentHits: [],
    };
    stateRef.current = startedState;
    broadcastState(startedState);
  }

  function handleSelectSingleTopic(nextGenId: string) {
    setSelectedGeneratorIds([nextGenId]);
    const gen = ALL_GENERATORS[nextGenId];
    if (gen) {
      setBossId(pickBossForGenerator(nextGenId, gen.quarter).id);
    }
  }

  function handleToggleTopicInMix(genId: string) {
    playSound('click');
    setSelectedGeneratorIds((prev) => {
      if (prev.includes(genId)) {
        return prev.length > 1 ? prev.filter((id) => id !== genId) : prev;
      }
      return [...prev, genId];
    });
  }

  function applyQuarterPreset(q: 1 | 2 | 3 | 4 | 'all') {
    playSound('click');
    if (q === 'all') {
      const allIds = GENERATOR_LIST.filter(
        (g) =>
          (g.gradeNumber ?? 5) === gradeFilter &&
          !g.id.endsWith('_soch') &&
          g.id !== 'q4_final_review'
      ).map((g) => g.id);
      if (allIds.length > 0) setSelectedGeneratorIds(allIds);
      setBossId('titan');
      setMultiSelectOpen(false);
      return;
    }

    const ids = groupedGenerators[q]
      .filter((g) => !g.id.endsWith('_soch') && g.id !== 'q4_final_review')
      .map((g) => g.id);
    if (ids.length > 0) setSelectedGeneratorIds(ids);
    setTopicQuarterTab(q);
    setBossId(pickBossForQuarter(q).id);
  }

  function handleSwitchArenaGrade(nextGrade: 5 | 6) {
    if (nextGrade === gradeFilter) return;
    playSound('click');
    setGradeFilter(nextGrade);
    const first = GENERATOR_LIST.find((g) => (g.gradeNumber ?? 5) === nextGrade);
    if (first) {
      setSelectedGeneratorIds([first.id]);
      setTopicQuarterTab(first.quarter);
      setBossId(pickBossForGenerator(first.id, first.quarter).id);
    }
  }

  function handleSelectBoss(nextBossId: string) {
    playSound('click');
    setBossId(nextBossId);
  }

  const sortedPlayers = useMemo(() => {
    return [...players].sort((a, b) => {
      const primaryDiff =
        mode === 'boss' ? b.damage - a.damage : b.score - a.score;
      if (primaryDiff !== 0) return primaryDiff;
      return calcAccuracy(b.solved, b.wrong || 0) - calcAccuracy(a.solved, a.wrong || 0);
    });
  }, [players, mode]);

  function exportArenaCsv() {
    const esc = (v: string | number) => {
      let s = String(v);
      if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
      return `"${s.replace(/"/g, '""')}"`;
    };
    const headers = [
      'Место',
      'Ученик',
      ...(mode === 'teams' ? ['Команда'] : []),
      mode === 'boss' ? 'Урон' : 'Очки',
      'Верно',
      'Ошибок',
      'Точность %',
      'Макс. серия',
    ];
    const rows = sortedPlayers.map((p, idx) => [
      idx + 1,
      p.name,
      ...(mode === 'teams'
        ? [ARENA_TEAMS.find((t) => t.id === p.teamId)?.name || '']
        : []),
      mode === 'boss' ? p.damage : p.score,
      p.solved,
      p.wrong || 0,
      calcAccuracy(p.solved, p.wrong || 0),
      p.bestStreak,
    ]);
    const csv =
      '\uFEFF' + [headers.map(esc).join(';'), ...rows.map((r) => r.map(esc).join(';'))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `arena-${roomCode || 'results'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const teamStandings = useMemo(() => {
    const activeTeams = ARENA_TEAMS.slice(0, teamCount);
    return activeTeams
      .map((team) => {
        const members = players.filter((p) => p.teamId === team.id);
        const totalScore = members.reduce((s, p) => s + p.score, 0);
        const totalSolved = members.reduce((s, p) => s + p.solved, 0);
        const totalWrong = members.reduce((s, p) => s + (p.wrong || 0), 0);
        return {
          team,
          members,
          totalScore,
          totalSolved,
          accuracy: calcAccuracy(totalSolved, totalWrong),
        };
      })
      .sort((a, b) => b.totalScore - a.totalScore || b.totalSolved - a.totalSolved);
  }, [players, teamCount]);

  const topMistakes = useMemo(() => {
    return [...mistakes].sort((a, b) => b.missCount - a.missCount).slice(0, 3);
  }, [mistakes]);

  const maxMetric = Math.max(
    1,
    ...sortedPlayers.map((p) => (mode === 'boss' ? p.damage : p.score))
  );
  const hpPct = Math.max(
    0,
    Math.min(100, Math.round((bossHp / bossMaxHp) * 100))
  );
  const bossStage = getBossStage(bossHp, bossMaxHp);

  /* =====================================================================
     ЭКРАН 1: НАСТРОЙКА КОМНАТЫ
     ===================================================================== */
  if (!roomCode) {
    return (
      <div className="max-w-3xl mx-auto bg-white rounded-3xl border-2 border-indigo-200 shadow-sm p-5 sm:p-7 space-y-5 animate-pop">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
              ⚔️ Создать Математическую Арену
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              Умная колода чередует блиц-выбор, ловушки «Верно/Нет», дуэли чисел и суперудары ×2, а промахи штрафуются.
            </p>
          </div>
          <button
            type="button"
            onClick={onExit}
            className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 whitespace-nowrap shrink-0"
          >
            ← Назад
          </button>
        </div>

        {/* Режим игры */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            type="button"
            onClick={() => {
              playSound('click');
              setMode('boss');
            }}
            className={`text-left p-4 rounded-2xl border-2 transition space-y-1.5 ${
              mode === 'boss'
                ? 'bg-rose-50 border-rose-500 ring-2 ring-rose-200'
                : 'bg-slate-50 border-slate-200 hover:border-indigo-300'
            }`}
          >
            <div className="text-2xl">🐉</div>
            <div className="text-sm font-extrabold text-slate-900">
              Босс-файт
            </div>
            <p className="text-xs text-slate-600">
              Весь класс атакует босса вместе! На 50% и 20% HP открываются Суперудары ×2.
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              playSound('click');
              setMode('battle');
            }}
            className={`text-left p-4 rounded-2xl border-2 transition space-y-1.5 ${
              mode === 'battle'
                ? 'bg-indigo-50 border-indigo-500 ring-2 ring-indigo-200'
                : 'bg-slate-50 border-slate-200 hover:border-indigo-300'
            }`}
          >
            <div className="text-2xl">🏆</div>
            <div className="text-sm font-extrabold text-slate-900">
              Баттл (Личный)
            </div>
            <p className="text-xs text-slate-600">
              Личная гонка на очки и точность — в финале подиум Топ-3 и начисление XP.
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              playSound('click');
              setMode('teams');
            }}
            className={`text-left p-4 rounded-2xl border-2 transition space-y-1.5 ${
              mode === 'teams'
                ? 'bg-emerald-50 border-emerald-500 ring-2 ring-emerald-200'
                : 'bg-slate-50 border-slate-200 hover:border-indigo-300'
            }`}
          >
            <div className="text-2xl">🛡️</div>
            <div className="text-sm font-extrabold text-slate-900">
              Битва команд
            </div>
            <p className="text-xs text-slate-600">
              Класс делится на 2–4 команды по рядам/группам КСП с общим счётом команды!
            </p>
          </button>
        </div>

        {mode === 'teams' && (
          <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-emerald-950">
              🛡️ Сколько команд участвует?
            </span>
            <div className="inline-flex p-1 bg-white rounded-xl border border-emerald-200 gap-1">
              {([2, 3, 4] as const).map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => {
                    playSound('click');
                    setTeamCount(cnt);
                  }}
                  className={`px-3 py-1 rounded-lg text-xs font-extrabold transition ${
                    teamCount === cnt
                      ? 'bg-emerald-600 text-white'
                      : 'text-emerald-900 hover:bg-emerald-50'
                  }`}
                >
                  {cnt} команды
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Выбор тем: 1 тема, готовый микс четверти или свой набор тем */}
        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex p-0.5 bg-white rounded-xl border border-slate-200">
                {([5, 6] as const).map((gr) => (
                  <button
                    key={gr}
                    type="button"
                    onClick={() => handleSwitchArenaGrade(gr)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition ${
                      gradeFilter === gr
                        ? 'bg-indigo-600 text-white shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {gr} класс
                  </button>
                ))}
              </div>
              <label className="text-xs font-extrabold text-slate-700">
                📚 Колода:{' '}
                <span className="text-indigo-700">{topicTitle}</span>
              </label>
            </div>
            <button
              type="button"
              onClick={() => {
                playSound('click');
                setMultiSelectOpen((v) => !v);
              }}
              className={`px-3 py-1 rounded-xl text-[11px] font-extrabold border transition ${
                multiSelectOpen
                  ? 'bg-indigo-600 text-white border-indigo-700'
                  : 'bg-white text-indigo-700 border-indigo-200 hover:bg-indigo-50'
              }`}
            >
              {multiSelectOpen
                ? '✓ Готово'
                : `☑️ Собрать свой микс (${selectedGeneratorIds.length})`}
            </button>
          </div>

          {/* Быстрые пресеты колоды */}
          <div className="flex flex-wrap gap-1.5">
            {([1, 2, 3, 4] as const).map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => applyQuarterPreset(q)}
                className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-indigo-50 border border-slate-200 hover:border-indigo-300 text-[11px] font-extrabold text-slate-700 transition"
              >
                🎯 Вся {q} четверть
              </button>
            ))}
            <button
              type="button"
              onClick={() => applyQuarterPreset('all')}
              className="px-2.5 py-1.5 rounded-xl bg-violet-50 hover:bg-violet-100 border border-violet-200 text-[11px] font-extrabold text-violet-800 transition"
            >
              🌟 Супер-микс {gradeFilter} класса
            </button>
          </div>

          {!multiSelectOpen ? (
            <select
              value={primaryGeneratorId}
              onChange={(e) => handleSelectSingleTopic(e.target.value)}
              className="w-full px-3.5 py-2.5 text-xs sm:text-sm font-bold bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-indigo-500"
            >
              {([1, 2, 3, 4] as const).map((q) => (
                <optgroup key={q} label={`${q} четверть`}>
                  {groupedGenerators[q].map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {entry.title}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          ) : (
            <div className="space-y-2.5 pt-1 animate-pop">
              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex p-1 bg-white rounded-xl border border-slate-200">
                  {([1, 2, 3, 4] as const).map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => setTopicQuarterTab(q)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition ${
                        topicQuarterTab === q
                          ? 'bg-indigo-600 text-white'
                          : 'text-slate-600'
                      }`}
                    >
                      {q} четв.
                    </button>
                  ))}
                </div>
                <span className="text-[11px] font-bold text-slate-500">
                  Выбрано тем: <strong>{selectedGeneratorIds.length}</strong>
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-48 overflow-y-auto pr-1">
                {groupedGenerators[topicQuarterTab].map((entry) => {
                  const checked = selectedGeneratorIds.includes(entry.id);
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() => handleToggleTopicInMix(entry.id)}
                      className={`text-left px-3 py-2 rounded-xl border text-xs font-bold transition flex items-center gap-2 ${
                        checked
                          ? 'bg-indigo-50 border-indigo-400 text-indigo-900'
                          : 'bg-white border-slate-200 text-slate-600 hover:border-indigo-300'
                      }`}
                    >
                      <span
                        className={`w-4 h-4 rounded-md flex items-center justify-center text-[10px] shrink-0 ${
                          checked
                            ? 'bg-indigo-600 text-white'
                            : 'border border-slate-300'
                        }`}
                      >
                        {checked ? '✓' : ''}
                      </span>
                      <span className="truncate">{entry.title}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Сложность и формат карточек */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="block text-xs font-extrabold text-slate-700">
              Сложность задач
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              {DIFF_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    playSound('click');
                    setDifficultyMode(opt.id);
                  }}
                  className={`py-2 px-2.5 rounded-xl border-2 text-xs font-extrabold transition ${
                    difficultyMode === opt.id
                      ? 'bg-indigo-600 border-indigo-700 text-white'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-indigo-300'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-extrabold text-slate-700">
              Форматы атак в колоде
            </label>
            <div className="space-y-1.5">
              {FORMAT_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    playSound('click');
                    setFormatMode(opt.id);
                  }}
                  className={`w-full text-left px-3 py-2 rounded-xl border-2 transition ${
                    formatMode === opt.id
                      ? 'bg-emerald-50 border-emerald-500 text-emerald-950'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-indigo-300'
                  }`}
                >
                  <div className="text-xs font-extrabold">{opt.label}</div>
                  <div className="text-[10px] opacity-75 leading-snug">
                    {opt.desc}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Выбор босса и HP */}
        {mode === 'boss' && (
          <div className="space-y-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-extrabold text-slate-700">
                Выбери Босса
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {ARENA_BOSSES.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => handleSelectBoss(b.id)}
                    className={`p-2.5 rounded-2xl border-2 text-center transition ${
                      bossId === b.id
                        ? 'bg-indigo-50 border-indigo-500 scale-[1.02]'
                        : 'bg-white border-slate-200 hover:border-indigo-300'
                    }`}
                  >
                    <div className="text-2xl">{b.emoji}</div>
                    <div className="text-[11px] font-extrabold text-slate-800 mt-1 leading-tight">
                      {b.name}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-extrabold text-slate-700">
                Здоровье Босса (HP)
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {HP_PRESETS.map((hp) => (
                  <button
                    key={hp.value}
                    type="button"
                    onClick={() => {
                      playSound('click');
                      setBossMaxHp(hp.value);
                    }}
                    className={`py-2 px-2.5 rounded-xl border-2 text-xs font-extrabold transition ${
                      bossMaxHp === hp.value
                        ? 'bg-rose-600 border-rose-700 text-white'
                        : 'bg-slate-50 border-slate-200 text-slate-700'
                    }`}
                  >
                    {hp.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Время раунда и запуск */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="flex items-center gap-2">
            <span className="text-xs font-extrabold text-slate-700">
              ⏱️ Лимит времени:
            </span>
            <div className="inline-flex p-1 bg-slate-100 rounded-xl">
              {DURATION_PRESETS.map((d) => (
                <button
                  key={d.value}
                  type="button"
                  onClick={() => {
                    playSound('click');
                    setDurationSec(d.value);
                  }}
                  className={`px-3 py-1 rounded-lg text-xs font-extrabold transition ${
                    durationSec === d.value
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'text-slate-600'
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={handleOpenLobby}
            className="btn-tactile px-7 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 border-indigo-800 text-white text-sm sm:text-base font-extrabold shadow-sm"
          >
            🚀 Открыть лобби →
          </button>
        </div>
      </div>
    );
  }

  /* =====================================================================
     ЭКРАН 2: ЛОББИ (КОД + QR + СПИСОК ПОДКЛЮЧЁННЫХ УЧЕНИКОВ)
     ===================================================================== */
  if (phase === 'lobby') {
    const diffLabel =
      DIFF_OPTIONS.find((d) => d.id === difficultyMode)?.label || 'Динамика';
    const fmtLabel =
      FORMAT_OPTIONS.find((f) => f.id === formatMode)?.label || 'Полный микс';

    return (
      <div className="max-w-5xl mx-auto space-y-5 animate-pop">
        <div
          className={`rounded-3xl bg-gradient-to-br ${activeBoss.gradient} text-white p-6 sm:p-8 shadow-lg`}
        >
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="space-y-3 text-center md:text-left">
              <div className="flex flex-wrap items-center justify-center md:justify-start gap-1.5 text-xs font-extrabold">
                <span className="px-3 py-1 rounded-full bg-white/20">
                  {mode === 'boss'
                    ? `${activeBoss.emoji} Босс-файт`
                    : mode === 'teams'
                      ? `🛡️ Битва команд (${teamCount})`
                      : '🏆 Баттл класса'}
                </span>
                <span className="px-3 py-1 rounded-full bg-white/20">
                  {topicTitle}
                </span>
                <span className="px-2.5 py-1 rounded-full bg-black/20">
                  {diffLabel} · {fmtLabel}
                </span>
              </div>
              <div className="text-xs sm:text-sm text-white/90 font-bold">
                Зайдите на <strong>MathHub → Арена</strong> и введите код:
              </div>
              <div className="font-mono text-6xl sm:text-7xl font-black tracking-[0.2em] drop-shadow-sm">
                {roomCode}
              </div>
              <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 text-xs font-bold text-white/90">
                <span>
                  {channelReady
                    ? '🟢 Эфир активен — ждём подключения учеников'
                    : '⏳ Подключаем канал Арены...'}
                </span>
                {!channelReady && (
                  <button
                    type="button"
                    onClick={() => setReconnectTick((t) => t + 1)}
                    className="px-2.5 py-1 rounded-lg bg-white/20 hover:bg-white/30 text-white text-[11px] font-extrabold"
                  >
                    ↻ Переподключить
                  </button>
                )}
              </div>
            </div>

            {qrDataUrl && (
              <div className="p-3 rounded-3xl bg-white shadow-xl shrink-0 text-center space-y-1">
                <img
                  src={qrDataUrl}
                  alt={`QR ${roomCode}`}
                  className="w-40 h-40 sm:w-44 sm:h-44 rounded-2xl"
                />
                <div className="text-[11px] font-extrabold text-slate-600">
                  Сканируй камерой
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Подключённые игроки */}
        <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
              🎮 В комнате:{' '}
              <span className="text-indigo-600">{players.length}</span>{' '}
              {players.length === 1 ? 'ученик' : 'учеников'}
            </h3>

            <div className="flex flex-wrap items-center gap-2">
              {mode === 'teams' && players.length >= 2 && (
                <button
                  type="button"
                  onClick={handleShuffleTeams}
                  className="px-3.5 py-2.5 rounded-2xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-xs sm:text-sm font-extrabold text-emerald-800"
                >
                  🔀 Перемешать команды
                </button>
              )}
              <button
                type="button"
                onClick={() => setRoomCode('')}
                className="px-4 py-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-xs sm:text-sm font-bold text-slate-700"
              >
                ⚙ Изменить настройки
              </button>
              <button
                type="button"
                disabled={!channelReady}
                onClick={handleStartMatch}
                className="btn-tactile px-6 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 border-emerald-800 disabled:opacity-50 text-white text-sm sm:text-base font-extrabold shadow-xs"
              >
                ⚔️ Начать бой!
              </button>
            </div>
          </div>

          {players.length === 0 ? (
            <div className="p-8 rounded-2xl bg-slate-50 border border-dashed border-slate-300 text-center text-sm font-semibold text-slate-500">
              Как только ученики введут код <strong>{roomCode}</strong>, их имена и аватары появятся здесь мгновенно.
            </div>
          ) : mode === 'teams' ? (
            <div
              className={`grid grid-cols-1 gap-3 ${
                teamCount === 2
                  ? 'sm:grid-cols-2'
                  : teamCount === 3
                    ? 'sm:grid-cols-3'
                    : 'sm:grid-cols-2 lg:grid-cols-4'
              }`}
            >
              {ARENA_TEAMS.slice(0, teamCount).map((team) => {
                const members = players.filter((p) => p.teamId === team.id);
                return (
                  <div
                    key={team.id}
                    className={`rounded-2xl border-2 p-3.5 space-y-2 ${team.cardCls}`}
                  >
                    <div className="flex items-center justify-between text-xs font-extrabold">
                      <span>
                        {team.emoji} {team.name}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-white/80">
                        {members.length}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {members.length === 0 ? (
                        <span className="text-[11px] text-slate-400">
                          Ждём игроков...
                        </span>
                      ) : (
                        members.map((p) => (
                          <span
                            key={p.id}
                            className="px-2.5 py-1 rounded-xl bg-white border border-slate-200 text-xs font-extrabold text-slate-800 flex items-center gap-1 animate-pop"
                          >
                            <span>{p.avatar}</span>
                            <span>{p.name}</span>
                          </span>
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="flex flex-wrap gap-2.5">
              {players.map((p) => (
                <div
                  key={p.id}
                  className="px-4 py-2.5 rounded-2xl bg-indigo-50 border-2 border-indigo-200 flex items-center gap-2 text-sm font-extrabold text-indigo-950 animate-pop"
                >
                  <span className="text-xl leading-none">{p.avatar}</span>
                  <span>{p.name}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  /* =====================================================================
     ЭКРАН 3: ЖИВАЯ БИТВА (БОСС-ФАЙТ, КОМАНДЫ ИЛИ БАТТЛ НА ПРОЕКТОРЕ)
     ===================================================================== */
  if (phase === 'playing') {
    const maxTeamScore = Math.max(1, ...teamStandings.map((t) => t.totalScore));
    return (
      <div className="max-w-6xl mx-auto space-y-5">
        <ConfettiBurst burstKey={confettiKey} />

        {/* Верхняя панель статуса */}
        <div className="bg-white rounded-2xl border border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-3 py-1 rounded-xl bg-slate-900 text-white font-mono text-sm font-black">
              КОД: {roomCode}
            </span>
            {channelReady ? (
              <span
                title="Эфир активен — ученики могут заходить по коду"
                className="px-2.5 py-1 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-extrabold"
              >
                🟢 Эфир
              </span>
            ) : (
              <button
                type="button"
                onClick={() => setReconnectTick((t) => t + 1)}
                className="px-2.5 py-1 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-300 text-rose-700 text-[11px] font-extrabold animate-pulse"
              >
                🔴 Переподключить эфир
              </button>
            )}
            <span className="text-xs sm:text-sm font-extrabold text-slate-700 truncate max-w-[240px] sm:max-w-md">
              {topicTitle}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <span
              className={`px-3.5 py-1.5 rounded-xl font-mono text-base font-black tabular-nums ${
                remainingSec <= 30
                  ? 'bg-rose-600 text-white animate-pulse'
                  : 'bg-indigo-600 text-white'
              }`}
            >
              ⏱️ {formatArenaTimer(remainingSec)}
            </span>
            <button
              type="button"
              onClick={() => finishGame(mode !== 'boss')}
              className="px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-extrabold"
            >
              Завершить
            </button>
          </div>
        </div>

        {mode === 'boss' ? (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* Сцена с Боссом */}
            <div
              key={bossShakeKey}
              className={`lg:col-span-2 rounded-3xl bg-gradient-to-br ${activeBoss.gradient} text-white p-6 sm:p-8 shadow-xl flex flex-col justify-between gap-6 ${
                bossShakeKey > 0 ? 'animate-shake' : ''
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-white/80">
                      {activeBoss.title}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-black/30 text-[11px] font-extrabold">
                      {bossStage.badge}
                    </span>
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-black mt-0.5">
                    {activeBoss.name}
                  </h2>
                </div>
                <div className="px-4 py-2 rounded-2xl bg-black/25 backdrop-blur-xs font-mono text-xl sm:text-2xl font-black tabular-nums">
                  ❤️ {bossHp} / {bossMaxHp}
                </div>
              </div>

              <div className="py-4 flex flex-col items-center justify-center">
                <div className="text-8xl sm:text-9xl leading-none drop-shadow-lg animate-float">
                  {activeBoss.emoji}
                </div>
              </div>

              <div className="space-y-2">
                <div className="h-6 w-full rounded-full bg-black/30 p-1 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      hpPct > 50
                        ? 'bg-gradient-to-r from-emerald-400 to-lime-300'
                        : hpPct > 20
                          ? 'bg-gradient-to-r from-amber-400 to-yellow-300'
                          : 'bg-gradient-to-r from-rose-500 to-orange-400'
                    }`}
                    style={{ width: `${hpPct}%` }}
                  />
                </div>
                <div className="flex justify-between text-xs font-extrabold text-white/90">
                  <span>Атакует весь класс ({players.length} уч.)</span>
                  <span>{hpPct}% HP осталось</span>
                </div>
              </div>
            </div>

            {/* Правая колонка: лента событий + Топ бойцов */}
            <div className="space-y-4">
              <div className="bg-white rounded-3xl border border-slate-200 p-4 space-y-2.5">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-rose-600">
                  💥 Лента боя
                </h3>
                {recentHits.length === 0 ? (
                  <p className="text-xs text-slate-400 py-2">
                    Ждём первый ответ от класса...
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {recentHits.map((h) => {
                      const isMiss = h.kind === 'miss';
                      return (
                        <div
                          key={h.id}
                          className={`px-3 py-2 rounded-xl text-xs font-extrabold flex items-center justify-between gap-2 animate-pop ${
                            isMiss
                              ? 'bg-rose-50 border border-rose-300 text-rose-800'
                              : h.isSuper
                                ? 'bg-violet-50 border-2 border-violet-400 text-violet-950'
                                : h.isCrit
                                  ? 'bg-amber-50 border border-amber-300 text-amber-950'
                                  : 'bg-slate-50 border border-slate-200 text-slate-800'
                          }`}
                        >
                          <span className="truncate">
                            {h.avatar} {h.playerName}
                          </span>
                          <span
                            className={`font-mono shrink-0 ${
                              isMiss ? 'text-rose-700' : 'text-emerald-700'
                            }`}
                          >
                            {isMiss
                              ? `🛡️ +${h.amount} HP боссу`
                              : `−${h.amount} ${
                                  h.isSuper
                                    ? '💥 СУПЕР!'
                                    : h.isCrit
                                      ? '🔥 КРИТ!'
                                      : ''
                                }`}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="bg-white rounded-3xl border border-slate-200 p-4 space-y-2.5">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-indigo-600">
                  🏆 Лучшие бойцы
                </h3>
                <div className="space-y-2">
                  {sortedPlayers.slice(0, 6).map((p, i) => {
                    const acc = calcAccuracy(p.solved, p.wrong || 0);
                    return (
                      <div
                        key={p.id}
                        className="flex items-center justify-between gap-2 text-xs font-bold"
                      >
                        <span className="truncate">
                          {i + 1}. {p.avatar} {p.name}
                        </span>
                        <span className="font-mono font-extrabold shrink-0 flex items-center gap-1.5">
                          <span
                            className={`px-1.5 py-0.5 rounded-md text-[10px] ${
                              acc >= 80
                                ? 'bg-emerald-100 text-emerald-800'
                                : acc >= 50
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            🎯 {acc}%
                          </span>
                          <span className="text-indigo-700">
                            {p.damage} ур. ({p.solved})
                          </span>
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        ) : mode === 'teams' ? (
          /* КОМАНДНАЯ БИТВА */
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="lg:col-span-2 bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 space-y-4">
              <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">
                🛡️ Живой зачёт команд
              </h2>
              <div className="space-y-4">
                {teamStandings.map((ts, idx) => {
                  const widthPct = Math.max(
                    10,
                    Math.round((ts.totalScore / maxTeamScore) * 100)
                  );
                  return (
                    <div
                      key={ts.team.id}
                      className={`p-4 rounded-2xl border-2 space-y-2 ${ts.team.cardCls}`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-extrabold">
                        <span className="flex items-center gap-2">
                          <span className="text-lg">
                            {idx === 0
                              ? '🥇'
                              : idx === 1
                                ? '🥈'
                                : idx === 2
                                  ? '🥉'
                                  : `#${idx + 1}`}
                          </span>
                          <span>{ts.team.emoji}</span>
                          <span>{ts.team.name}</span>
                          <span className="text-xs font-bold text-slate-500">
                            ({ts.members.length} уч.)
                          </span>
                        </span>
                        <span className="font-mono text-base font-black text-slate-900 tabular-nums">
                          {ts.totalScore} очк. · {ts.totalSolved} зад. · 🎯{' '}
                          {ts.accuracy}%
                        </span>
                      </div>
                      <div className="h-5 rounded-full bg-white/80 overflow-hidden p-0.5">
                        <div
                          className={`h-full rounded-full bg-gradient-to-r ${ts.team.barCls} transition-all duration-300`}
                          style={{ width: `${widthPct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="bg-white rounded-3xl border border-slate-200 p-4 space-y-3">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                ⭐ Лучшие игроки матча
              </h3>
              <div className="space-y-1.5">
                {sortedPlayers.slice(0, 8).map((p, idx) => {
                  const t = ARENA_TEAMS.find((tm) => tm.id === p.teamId);
                  return (
                    <div
                      key={p.id}
                      className="flex items-center justify-between text-xs font-bold py-1.5 px-2.5 rounded-xl bg-slate-50 gap-2"
                    >
                      <span className="flex items-center gap-1.5 truncate">
                        <span className="w-5 text-slate-400">#{idx + 1}</span>
                        <span>{t?.emoji || p.avatar}</span>
                        <span className="truncate text-slate-900">{p.name}</span>
                      </span>
                      <span className="font-mono text-indigo-700 shrink-0 tabular-nums">
                        {p.score} ({p.solved})
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          /* ГОНКА БАТТЛА */
          <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 space-y-4">
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">
              🏁 Живая таблица лидеров
            </h2>
            {sortedPlayers.length === 0 ? (
              <p className="text-sm text-slate-500 py-8 text-center">
                Ждём первые решённые задачи...
              </p>
            ) : (
              <div className="space-y-3">
                {sortedPlayers.slice(0, 10).map((p, idx) => {
                  const widthPct = Math.max(
                    8,
                    Math.round((p.score / maxMetric) * 100)
                  );
                  const acc = calcAccuracy(p.solved, p.wrong || 0);
                  return (
                    <div key={p.id} className="space-y-1">
                      <div className="flex items-center justify-between text-xs sm:text-sm font-extrabold gap-2">
                        <span className="flex items-center gap-2 truncate">
                          <span className="w-6 text-slate-400">#{idx + 1}</span>
                          <span className="text-lg">{p.avatar}</span>
                          <span className="truncate">{p.name}</span>
                          {p.streak >= 3 && (
                            <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px]">
                              🔥 ×{p.streak}
                            </span>
                          )}
                        </span>
                        <span className="font-mono shrink-0 flex items-center gap-2 tabular-nums">
                          <span
                            className={`px-2 py-0.5 rounded-lg text-[11px] ${
                              acc >= 80
                                ? 'bg-emerald-100 text-emerald-800'
                                : acc >= 50
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            🎯 {acc}%
                          </span>
                          <span className="text-indigo-700">
                            {p.score} очк. ({p.solved})
                          </span>
                        </span>
                      </div>
                      <div className="h-4 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            idx === 0
                              ? 'bg-gradient-to-r from-amber-400 to-orange-500'
                              : idx === 1
                                ? 'bg-gradient-to-r from-indigo-500 to-violet-500'
                                : 'bg-gradient-to-r from-emerald-500 to-teal-500'
                          }`}
                          style={{ width: `${widthPct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  /* =====================================================================
     ЭКРАН 4: ФИНАЛЬНЫЙ ПОДИУМ, РАЗБОР ОШИБОК И ПЕРЕНОС В ФО
     ===================================================================== */
  const top3 = sortedPlayers.slice(0, 3);
  const totalSolved = players.reduce((s, p) => s + p.solved, 0);
  const winningTeam = teamStandings[0] || null;

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-pop">
      <ConfettiBurst burstKey={confettiKey} />

      <div
        className={`rounded-3xl p-6 sm:p-8 text-white text-center shadow-lg space-y-3 ${
          mode === 'boss' && victory === false
            ? 'bg-gradient-to-br from-slate-700 to-slate-900'
            : 'bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600'
        }`}
      >
        <div className="text-5xl sm:text-6xl">
          {mode === 'boss'
            ? victory
              ? '🏆'
              : '⏰'
            : mode === 'teams' && winningTeam
              ? winningTeam.team.emoji
              : '🏆'}
        </div>
        <h2 className="text-2xl sm:text-4xl font-black">
          {mode === 'boss'
            ? victory
              ? `${activeBoss.name} повержен!`
              : 'Время вышло — Босс уцелел!'
            : mode === 'teams' && winningTeam
              ? `Победа: ${winningTeam.team.name}!`
              : 'Баттл завершён!'}
        </h2>
        <p className="text-sm text-white/90 font-semibold">
          Класс решил вместе <strong>{totalSolved}</strong> задач ({topicTitle}) · Авторизованным ученикам начислен XP
        </p>
      </div>

      {/* Итоги команд в командном режиме */}
      {mode === 'teams' && teamStandings.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {teamStandings.map((ts, idx) => (
            <div
              key={ts.team.id}
              className={`rounded-2xl border-2 p-4 text-center space-y-1 bg-white ${
                idx === 0 ? 'border-amber-400 ring-2 ring-amber-200' : 'border-slate-200'
              }`}
            >
              <div className="text-2xl">
                {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : '🛡️'}{' '}
                {ts.team.emoji}
              </div>
              <div className="text-sm font-extrabold text-slate-900">
                {ts.team.name}
              </div>
              <div className="font-mono text-lg font-black text-indigo-700">
                {ts.totalScore} очк.
              </div>
              <div className="text-xs font-bold text-slate-500">
                Решено: {ts.totalSolved} · 🎯 {ts.accuracy}%
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Подиум Топ-3 */}
      {top3.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
          {top3.map((p, idx) => (
            <div
              key={p.id}
              className={`rounded-3xl border-2 p-5 text-center space-y-2 bg-white shadow-xs ${
                idx === 0
                  ? 'border-amber-400 ring-2 ring-amber-200 sm:order-2 sm:py-7'
                  : idx === 1
                    ? 'border-slate-300 sm:order-1'
                    : 'border-orange-300 sm:order-3'
              }`}
            >
              <div className="text-3xl">
                {idx === 0 ? '🥇' : idx === 1 ? '🥈' : '🥉'}
              </div>
              <div className="text-4xl">{p.avatar}</div>
              <div className="text-base font-extrabold text-slate-900 truncate">
                {p.name}
              </div>
              <div className="font-mono text-lg font-black text-indigo-700">
                {mode === 'boss' ? `${p.damage} урона` : `${p.score} очков`}
              </div>
              <div className="text-xs font-bold text-slate-500">
                Решено: {p.solved} · 🎯 {calcAccuracy(p.solved, p.wrong || 0)}% · 🔥{' '}
                {p.bestStreak}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Топ-3 сложных примера матча для разбора у доски */}
      {topMistakes.length > 0 && (
        <div className="bg-white rounded-3xl border-2 border-amber-200 p-5 space-y-3">
          <div>
            <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
              🔍 Топ-{topMistakes.length} сложных примера матча — разбор у доски
            </h3>
            <p className="text-xs text-slate-500">
              Нажмите на карточку, чтобы показать классу верный ответ после обсуждения.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {topMistakes.map((m, idx) => {
              const revealed = Boolean(revealedMistakes[m.key]);
              return (
                <button
                  key={m.key}
                  type="button"
                  onClick={() =>
                    setRevealedMistakes((prev) => ({
                      ...prev,
                      [m.key]: !prev[m.key],
                    }))
                  }
                  className="text-left p-4 rounded-2xl bg-amber-50/60 hover:bg-amber-50 border border-amber-200 space-y-2 transition flex flex-col justify-between"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-extrabold">
                      <span className="text-amber-900">Задача #{idx + 1}</span>
                      <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700">
                        Ошибок: {m.missCount}
                      </span>
                    </div>
                    <div className="text-xs sm:text-sm font-bold text-slate-900">
                      <MathMarkdown content={m.prompt} />
                    </div>
                  </div>
                  <div className="pt-1 border-t border-amber-200/70 text-xs font-extrabold">
                    {revealed ? (
                      <span className="text-emerald-700">
                        ✓ Ответ: {m.answer || '—'}
                      </span>
                    ) : (
                      <span className="text-indigo-600">👁 Показать ответ</span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Действия учителя: ФО, CSV, Реванш */}
      <div className="flex flex-wrap items-center justify-center gap-2.5">
        {players.length > 0 && (
          <>
            <button
              type="button"
              onClick={() => setFoModalOpen(true)}
              className="btn-tactile px-5 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 border-indigo-800 text-white text-xs sm:text-sm font-extrabold"
            >
              🎯 Перенести в ФО по КСП
            </button>
            <button
              type="button"
              onClick={exportArenaCsv}
              className="px-4 py-3 rounded-2xl bg-white border border-slate-200 hover:border-emerald-400 text-emerald-800 text-xs sm:text-sm font-extrabold"
            >
              ⬇ Отчёт CSV
            </button>
          </>
        )}
        <button
          type="button"
          onClick={handleStartMatch}
          className="btn-tactile px-6 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 border-emerald-800 text-white text-xs sm:text-sm font-extrabold"
        >
          ↻ Сыграть ещё раз с этим классом
        </button>
        <button
          type="button"
          onClick={() => setRoomCode('')}
          className="px-5 py-3 rounded-2xl bg-white border border-slate-200 hover:border-indigo-300 text-slate-700 text-xs sm:text-sm font-extrabold"
        >
          ⚙ Новая колода / Босс
        </button>
        <button
          type="button"
          onClick={onExit}
          className="px-5 py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs sm:text-sm font-bold"
        >
          Выйти
        </button>
      </div>

      {foModalOpen && (
        <ArenaFoTransferModal
          players={players}
          onClose={() => setFoModalOpen(false)}
        />
      )}
    </div>
  );
}
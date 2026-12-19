'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import MathInput from '@/components/ui/MathInput';
import MathMarkdown from '@/components/lesson/MathMarkdown';
import SlideVisualBox from '@/components/lesson/SlideVisualBox';
import ConfettiBurst from '@/components/ui/ConfettiBurst';
import { playSound } from '@/lib/audio/sound';
import {
  isTaskAnswerCorrect,
  type TaskDifficulty,
} from '@/lib/math/generators';
import {
  createArenaDeckState,
  drawNextArenaCard,
  type ArenaChoiceOption,
  type ArenaDeckState,
  type ArenaTaskCard,
} from '@/lib/arena/taskEngine';
import {
  ARENA_BOSSES,
  ARENA_TEAMS,
  calcAccuracy,
  calcHitReward,
  calcMissPenalty,
  formatArenaTimer,
  getBossStage,
  type ArenaRoomState,
  type PlayerHitPayload,
  type PlayerJoinPayload,
  type PlayerMissPayload,
} from '@/lib/arena/types';
import { recordMistake } from '@/lib/mistakes/mistakeStore';
import type { RealtimeChannel } from '@supabase/supabase-js';

interface Props {
  roomCode: string;
  playerId: string;
  playerName: string;
  playerAvatar: string;
  onLeave: () => void;
}

const DIFF_PILL: Record<TaskDifficulty, { label: string; cls: string }> = {
  base: { label: '🌱 База', cls: 'bg-emerald-50 text-emerald-700' },
  standard: { label: '⚡ Станд.', cls: 'bg-indigo-50 text-indigo-700' },
  pro: { label: '🔥 Профи', cls: 'bg-violet-100 text-violet-800' },
};

export default function ArenaPlayerView({
  roomCode,
  playerId,
  playerName,
  playerAvatar,
  onLeave,
}: Props) {
  const supabase = useMemo(() => createClient(), []);

  const [room, setRoom] = useState<ArenaRoomState | null>(null);
  const [connected, setConnected] = useState(false);
  const [reconnectTick, setReconnectTick] = useState(0);
  const [remainingSec, setRemainingSec] = useState<number>(0);

  // Карточка и локальная статистика
  const [card, setCard] = useState<ArenaTaskCard | null>(null);
  const [input, setInput] = useState('');
  const [pickedChoiceId, setPickedChoiceId] = useState<string | null>(null);
  const [pickedTf, setPickedTf] = useState<boolean | null>(null);
  const [pickedDuel, setPickedDuel] = useState<'left' | 'equal' | 'right' | null>(
    null
  );
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [missStreak, setMissStreak] = useState(0);
  const [localSolved, setLocalSolved] = useState(0);
  const [localWrong, setLocalWrong] = useState(0);
  const [localDamage, setLocalDamage] = useState(0);
  const [localScore, setLocalScore] = useState(0);
  const [showHint, setShowHint] = useState(false);
  const [lockingHit, setLockingHit] = useState(false);
  const [freezeUntil, setFreezeUntil] = useState<number>(0);
  const [freezeLeftSec, setFreezeLeftSec] = useState<number>(0);
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    text: string;
    isCrit?: boolean;
    isSuper?: boolean;
  } | null>(null);
  const [confettiKey, setConfettiKey] = useState(0);
  const [arenaReward, setArenaReward] = useState<{
    awardedXp: number;
    newBadges: { id: string; icon: string; title: string }[];
  } | null>(null);

  const channelRef = useRef<RealtimeChannel | null>(null);
  const hostTokenRef = useRef<string | null>(null);
  const deckRef = useRef<ArenaDeckState>(createArenaDeckState());
  const cardShownAtRef = useRef<number>(0);
  const nextTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastRoundKeyRef = useRef<string>('');
  const rewardClaimedRoundRef = useRef<string>('');
  const finishedCelebratedRef = useRef<boolean>(false);
  const hasRoomRef = useRef<boolean>(false);
  const lastJoinAttemptRef = useRef<number>(0);
  const localEndsAtRef = useRef<number | null>(null);
  const roomRef = useRef<ArenaRoomState | null>(null);

  useEffect(() => {
    roomRef.current = room;
  }, [room]);

  useEffect(() => {
    hostTokenRef.current = null;
  }, [roomCode]);

  const clearNextTimer = useCallback(() => {
    if (nextTimerRef.current) {
      clearTimeout(nextTimerRef.current);
      nextTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => clearNextTimer();
  }, [clearNextTimer]);

  // Живой отсчёт секунд заморозки после промаха
  useEffect(() => {
    if (freezeUntil <= 0) return;
    const id = setInterval(() => {
      const leftMs = freezeUntil - Date.now();
      if (leftMs <= 0) {
        setFreezeLeftSec(0);
        setFreezeUntil(0);
      } else {
        setFreezeLeftSec(Math.ceil(leftMs / 1000));
      }
    }, 200);
    return () => clearInterval(id);
  }, [freezeUntil]);

  const dealNextCard = useCallback(
    (targetRoom: ArenaRoomState, nextStreak: number) => {
      clearNextTimer();
      const topicIds =
        targetRoom.generatorIds && targetRoom.generatorIds.length > 0
          ? targetRoom.generatorIds
          : [targetRoom.generatorId];
      const bossHpPct =
        targetRoom.mode === 'boss' && targetRoom.bossMaxHp > 0
          ? Math.round((targetRoom.bossHp / targetRoom.bossMaxHp) * 100)
          : null;

      const fresh = drawNextArenaCard({
        topicIds,
        difficultyMode: targetRoom.difficultyMode || targetRoom.difficulty,
        formatMode: targetRoom.formatMode || 'mix',
        streak: nextStreak,
        bossHpPct,
        deck: deckRef.current,
      });

      cardShownAtRef.current = Date.now();
      setCard(fresh);
      setInput('');
      setPickedChoiceId(null);
      setPickedTf(null);
      setPickedDuel(null);
      setShowHint(false);
      setLockingHit(false);
      setFreezeUntil(0);
      setFreezeLeftSec(0);
      setFeedback(null);
    },
    [clearNextTimer]
  );

  useEffect(() => {
    let cancelled = false;
    hasRoomRef.current = false;
    lastJoinAttemptRef.current = 0;
    localEndsAtRef.current = null;

    const channel = supabase.channel(`arena:${roomCode}`, {
      config: { broadcast: { self: false } },
    });
    channelRef.current = channel;

    const announceJoin = () => {
      lastJoinAttemptRef.current = Date.now();
      const joinPayload: PlayerJoinPayload = {
        id: playerId,
        name: playerName,
        avatar: playerAvatar,
      };
      void channel.send({
        type: 'broadcast',
        event: 'player_join',
        payload: joinPayload,
      });
      void channel.send({
        type: 'broadcast',
        event: 'request_state',
        payload: {},
      });
    };

    channel
      .on('broadcast', { event: 'state_sync' }, ({ payload }) => {
        if (cancelled) return;
        const nextRoom = payload as ArenaRoomState;
        if (!nextRoom || nextRoom.code !== roomCode) return;

        // Закрепляем токен хоста комнаты и отбрасываем поддельные state_sync
        const incomingToken =
          typeof nextRoom.hostToken === 'string' && nextRoom.hostToken.trim()
            ? nextRoom.hostToken.trim()
            : null;
        if (hostTokenRef.current) {
          if (!incomingToken || incomingToken !== hostTokenRef.current) return;
        } else if (incomingToken) {
          hostTokenRef.current = incomingToken;
        }

        hasRoomRef.current = true;
        setRoom(nextRoom);

        // Если пакет player_join потерялся — повторяем отправку на следующих heartbeat, пока хост не подтвердит вход
        const isListed = nextRoom.players.some((p) => p.id === playerId);
        if (!isListed && channelRef.current) {
          const nowMs = Date.now();
          if (nowMs - lastJoinAttemptRef.current >= 2500) {
            lastJoinAttemptRef.current = nowMs;
            void channelRef.current.send({
              type: 'broadcast',
              event: 'player_join',
              payload: {
                id: playerId,
                name: playerName,
                avatar: playerAvatar,
              } satisfies PlayerJoinPayload,
            });
          }
        }

        if (nextRoom.phase === 'playing') {
          finishedCelebratedRef.current = false;
          if (nextRoom.endsAt) {
            // Синхронизируем таймер относительно часов хоста (hostNow), чтобы сбитые часы на телефоне не ломали отсчёт
            const hostReferenceNow =
              typeof nextRoom.hostNow === 'number' && Number.isFinite(nextRoom.hostNow)
                ? nextRoom.hostNow
                : Date.now();
            const remainingMs = Math.max(0, nextRoom.endsAt - hostReferenceNow);
            localEndsAtRef.current = Date.now() + remainingMs;
            setRemainingSec(Math.ceil(remainingMs / 1000));
          } else {
            localEndsAtRef.current = null;
          }
          const idsKey = (nextRoom.generatorIds || [nextRoom.generatorId]).join(',');
          const roundKey = `${nextRoom.endsAt || 0}:${idsKey}:${nextRoom.difficultyMode || nextRoom.difficulty}:${nextRoom.formatMode || 'mix'}`;
          if (lastRoundKeyRef.current !== roundKey) {
            lastRoundKeyRef.current = roundKey;
            deckRef.current = createArenaDeckState();
            setStreak(0);
            setBestStreak(0);
            setMissStreak(0);
            setLocalSolved(0);
            setLocalWrong(0);
            setLocalDamage(0);
            setLocalScore(0);
            dealNextCard(nextRoom, 0);
          }
        } else {
          localEndsAtRef.current = null;
          if (nextRoom.phase === 'finished') {
            clearNextTimer();
            setFreezeUntil(0);
            setFreezeLeftSec(0);
            if (!finishedCelebratedRef.current) {
              finishedCelebratedRef.current = true;
              if (nextRoom.mode === 'battle' || nextRoom.victory) {
                playSound('celebrate');
                setConfettiKey((k) => k + 1);
              }
            }
          }
        }
      })
      .subscribe((status) => {
        if (cancelled) return;
        if (status === 'SUBSCRIBED') {
          setConnected(true);
          announceJoin();
        } else if (
          status === 'CLOSED' ||
          status === 'CHANNEL_ERROR' ||
          status === 'TIMED_OUT'
        ) {
          setConnected(false);
        }
      });

    const retryId = setInterval(() => {
      if (hasRoomRef.current) {
        clearInterval(retryId);
        return;
      }
      if (channelRef.current) {
        void channelRef.current.send({
          type: 'broadcast',
          event: 'request_state',
          payload: {},
        });
      }
    }, 3000);

    return () => {
      cancelled = true;
      clearInterval(retryId);
      hasRoomRef.current = false;
      lastJoinAttemptRef.current = 0;
      localEndsAtRef.current = null;
      setConnected(false);
      channelRef.current = null;
      void supabase.removeChannel(channel);
    };
  }, [
    roomCode,
    playerId,
    playerName,
    playerAvatar,
    reconnectTick,
    supabase,
    dealNextCard,
    clearNextTimer,
  ]);

  // Авто-переподключение и синхронизация после разблокировки телефона / восстановления сети
  useEffect(() => {
    const handleResume = () => {
      if (document.visibilityState !== 'visible') return;
      if (!connected || !channelRef.current) {
        setReconnectTick((t) => t + 1);
        return;
      }
      void channelRef.current.send({
        type: 'broadcast',
        event: 'request_state',
        payload: {},
      });
    };

    window.addEventListener('online', handleResume);
    document.addEventListener('visibilitychange', handleResume);
    return () => {
      window.removeEventListener('online', handleResume);
      document.removeEventListener('visibilitychange', handleResume);
    };
  }, [connected]);

  const roomPhase = room?.phase;

  useEffect(() => {
    if (roomPhase !== 'playing') return;

    const tick = () => {
      const targetEnd = localEndsAtRef.current;
      if (targetEnd === null) return;
      setRemainingSec(Math.max(0, Math.ceil((targetEnd - Date.now()) / 1000)));
    };

    tick();
    const id = setInterval(tick, 500);
    return () => clearInterval(id);
  }, [roomPhase]);

  function handleRetryConnect() {
    playSound('click');
    if (!connected || !channelRef.current) {
      setReconnectTick((t) => t + 1);
      return;
    }
    const ch = channelRef.current;
    lastJoinAttemptRef.current = Date.now();
    void ch.send({
      type: 'broadcast',
      event: 'player_join',
      payload: {
        id: playerId,
        name: playerName,
        avatar: playerAvatar,
      } satisfies PlayerJoinPayload,
    });
    void ch.send({
      type: 'broadcast',
      event: 'request_state',
      payload: {},
    });
  }

  const handleAnswerOutcome = useCallback(
    (ok: boolean) => {
      if (!room || room.phase !== 'playing' || !card || lockingHit) return;

      if (ok) {
        const nextStreak = streak + 1;
        const reward = calcHitReward(nextStreak, {
          difficulty: card.difficulty,
          isSuper: card.isSuper,
          cardFormat: card.format,
        });

        setLockingHit(true);
        setStreak(nextStreak);
        setMissStreak(0);
        setBestStreak((b) => Math.max(b, nextStreak));
        setLocalSolved((s) => s + 1);
        setLocalDamage((d) => d + reward.damage);
        setLocalScore((sc) => sc + reward.points);

        playSound(reward.isSuper || reward.isCrit ? 'celebrate' : 'success');

        if (channelRef.current) {
          const hitPayload: PlayerHitPayload = {
            id: playerId,
            name: playerName,
            avatar: playerAvatar,
            damage: reward.damage,
            points: reward.points,
            streak: nextStreak,
            isSuper: reward.isSuper,
            formatLabel: card.formatBadge,
          };
          void channelRef.current.send({
            type: 'broadcast',
            event: 'player_hit',
            payload: hitPayload,
          });
        }

        setFeedback({
          ok: true,
          isCrit: reward.isCrit,
          isSuper: reward.isSuper,
          text:
            room.mode === 'boss'
              ? reward.isSuper
                ? `💥 СУПЕРУДАР! −${reward.damage} HP боссу!`
                : reward.isCrit
                  ? `🔥 КРИТ ×${nextStreak}! −${reward.damage} HP`
                  : `⚔️ Попадание! −${reward.damage} HP`
              : reward.isSuper
                ? `💥 СУПЕРУДАР! +${reward.points} очк.`
                : reward.isCrit
                  ? `🔥 Серия ×${nextStreak}! +${reward.points} очк.`
                  : `✓ Верно! +${reward.points} очк.`,
        });

        clearNextTimer();
        nextTimerRef.current = setTimeout(() => {
          const latestRoom = roomRef.current || room;
          if (latestRoom.phase === 'playing') {
            dealNextCard(latestRoom, nextStreak);
          }
        }, 650);
      } else {
        // Строго 1 попытка + штраф + заморозка кнопок против тыканья наугад
        const now = Date.now();
        const elapsedMs =
          cardShownAtRef.current > 0 ? now - cardShownAtRef.current : 2000;
        const nextMissStreak = missStreak + 1;
        const penalty = calcMissPenalty({
          cardFormat: card.format,
          consecutiveMisses: nextMissStreak,
          elapsedMs,
        });

        playSound('error');
        setLockingHit(true);
        setStreak(0);
        setMissStreak(nextMissStreak);
        setLocalWrong((w) => w + 1);
        setLocalScore((sc) => Math.max(0, sc - penalty.penaltyPoints));
        setShowHint(true);
        setFreezeUntil(now + penalty.freezeMs);
        setFreezeLeftSec(Math.ceil(penalty.freezeMs / 1000));

        recordMistake({
          generatorId: room.generatorId || 'q1_natural',
          difficulty: card.difficulty,
          topicTitle: room.topicTitle || 'Арена',
          prompt: card.baseTask.prompt,
          answer: card.baseTask.answer,
          hint: card.baseTask.hint,
          steps: card.baseTask.steps,
        });

        if (channelRef.current) {
          const missPayload: PlayerMissPayload = {
            id: playerId,
            name: playerName,
            avatar: playerAvatar,
            penaltyPoints: penalty.penaltyPoints,
            bossHeal: penalty.bossHeal,
            prompt: card.prompt.slice(0, 220),
            correctAnswer: card.correctDisplay.slice(0, 80),
          };
          void channelRef.current.send({
            type: 'broadcast',
            event: 'player_miss',
            payload: missPayload,
          });
        }

        const penaltyNote =
          room.mode === 'boss'
            ? `Босс отбил атаку (+${penalty.bossHeal} HP)`
            : `−${penalty.penaltyPoints} очк.`;
        const fastNote = penalty.tooFast ? ' Не жми наугад!' : '';

        setFeedback({
          ok: false,
          text: `❌ Мимо! ${penaltyNote}.${fastNote} Верный ответ: ${card.correctDisplay}`,
        });

        clearNextTimer();
        nextTimerRef.current = setTimeout(() => {
          const latestRoom = roomRef.current || room;
          if (latestRoom.phase === 'playing') {
            dealNextCard(latestRoom, 0);
          }
        }, penalty.freezeMs);
      }
    },
    [
      room,
      card,
      lockingHit,
      streak,
      missStreak,
      playerId,
      playerName,
      playerAvatar,
      clearNextTimer,
      dealNextCard,
    ]
  );

  function handleChoiceTap(opt: ArenaChoiceOption) {
    if (lockingHit) return;
    setPickedChoiceId(opt.id);
    handleAnswerOutcome(opt.isCorrect);
  }

  function handleTrueFalseTap(answerIsTrue: boolean) {
    if (!card || lockingHit) return;
    setPickedTf(answerIsTrue);
    handleAnswerOutcome(answerIsTrue === Boolean(card.isClaimTrue));
  }

  function handleDuelTap(choice: 'left' | 'equal' | 'right') {
    if (!card || lockingHit) return;
    setPickedDuel(choice);
    handleAnswerOutcome(choice === card.duelCorrect);
  }

  function handleExactSubmit() {
    if (!card || lockingHit || !input.trim()) return;
    const ok = isTaskAnswerCorrect(input, card.baseTask);
    handleAnswerOutcome(ok);
  }

  const activeBoss = useMemo(() => {
    if (!room) return ARENA_BOSSES[0];
    return ARENA_BOSSES.find((b) => b.id === room.bossId) || ARENA_BOSSES[0];
  }, [room]);

  const sortedPlayers = useMemo(() => {
    if (!room) return [];
    return [...room.players].sort((a, b) =>
      room.mode === 'boss' ? b.damage - a.damage : b.score - a.score
    );
  }, [room]);

  const myRank = useMemo(() => {
    const idx = sortedPlayers.findIndex((p) => p.id === playerId);
    return idx >= 0 ? idx + 1 : null;
  }, [sortedPlayers, playerId]);

  const meFromRoom = useMemo(
    () => sortedPlayers.find((p) => p.id === playerId) || null,
    [sortedPlayers, playerId]
  );

  const myTeam =
    room && room.mode === 'teams' && meFromRoom?.teamId
      ? ARENA_TEAMS.find((t) => t.id === meFromRoom.teamId) || null
      : null;

  // Автоматическое начисление XP и бейджей Арены для авторизованных учеников по итогам раунда
  useEffect(() => {
    if (!room || room.phase !== 'finished') return;
    if (playerId.startsWith('guest-')) return;
    const roundKey = lastRoundKeyRef.current || `${room.code}:${room.endsAt || 0}`;
    if (rewardClaimedRoundRef.current === roundKey) return;

    const solvedCount = meFromRoom?.solved ?? localSolved;
    const wrongCount = meFromRoom?.wrong ?? localWrong;
    if (solvedCount === 0 && wrongCount === 0) return;

    rewardClaimedRoundRef.current = roundKey;
    fetch('/api/arena/finish', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        solved: solvedCount,
        wrong: wrongCount,
        rank: myRank ?? 99,
        mode: room.mode,
        victory: Boolean(room.victory),
      }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.ok && Number(data.awardedXp || 0) > 0) {
          setArenaReward({
            awardedXp: Number(data.awardedXp),
            newBadges: Array.isArray(data.newBadges) ? data.newBadges : [],
          });
        }
      })
      .catch(() => {});
  }, [room, playerId, meFromRoom, localSolved, localWrong, myRank]);

  /* =====================================================================
     ЭКРАН 1: ПОДКЛЮЧЕНИЕ К КОМНАТЕ
     ===================================================================== */
  if (!room) {
    return (
      <div className="max-w-md mx-auto bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 text-center space-y-5 animate-pop">
        <div className="text-5xl animate-float">{playerAvatar}</div>
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 font-mono text-xs font-extrabold">
            КОМНАТА {roomCode}
          </div>
          <h2 className="text-xl font-extrabold text-slate-900">
            Ищем Арену учителя...
          </h2>
          <p className="text-xs sm:text-sm text-slate-500">
            {connected
              ? 'Канал открыт. Убедись, что учитель уже нажал «Открыть лобби» с этим кодом.'
              : 'Подключаемся к серверу...'}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={handleRetryConnect}
            className="btn-tactile px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 border-indigo-800 text-white text-xs font-extrabold"
          >
            ↻ Повторить поиск
          </button>
          <button
            type="button"
            onClick={onLeave}
            className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
          >
            Ввести другой код
          </button>
        </div>
      </div>
    );
  }

  /* =====================================================================
     ЭКРАН 2: ОЖИДАНИЕ В ЛОББИ
     ===================================================================== */
  if (room.phase === 'lobby') {
    return (
      <div className="max-w-md mx-auto space-y-4 animate-pop">
        <div
          className={`rounded-3xl bg-gradient-to-br ${activeBoss.gradient} text-white p-6 text-center space-y-3 shadow-md`}
        >
          <div className="text-5xl animate-float">{playerAvatar}</div>
          <h2 className="text-2xl font-black">{playerName}</h2>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/20 text-xs font-extrabold">
            <span>✓ Ты в игре!</span>
            <span>·</span>
            <span>Код {room.code}</span>
          </div>
        </div>

        <div className="bg-white rounded-3xl border border-slate-200 p-6 text-center space-y-3">
          <div className="text-xs font-extrabold uppercase text-indigo-600">
            {room.mode === 'boss'
              ? `${activeBoss.emoji} Командный Босс-файт`
              : '🏆 Баттл класса'}
          </div>
          <div className="text-base font-extrabold text-slate-900">
            {room.topicTitle}
          </div>
          <p className="text-xs sm:text-sm text-slate-500">
            Осторожно: на каждую задачу даётся <strong>1 попытка</strong> — промах замораживает атаку и даёт штраф!
          </p>

          {!connected && (
            <div>
              <button
                type="button"
                onClick={handleRetryConnect}
                className="px-4 py-2 rounded-xl bg-rose-50 border border-rose-300 text-rose-700 text-xs font-extrabold animate-pulse"
              >
                🔴 Связь пропала — переподключиться
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onLeave}
            className="mt-2 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-600"
          >
            Выйти из комнаты
          </button>
        </div>
      </div>
    );
  }

  /* =====================================================================
     ЭКРАН 3: ЖИВАЯ БИТВА
     ===================================================================== */
  if (room.phase === 'playing') {
    const hpPct = Math.max(
      0,
      Math.min(100, Math.round((room.bossHp / room.bossMaxHp) * 100))
    );
    const bossStage = getBossStage(room.bossHp, room.bossMaxHp);
    const accuracy = calcAccuracy(localSolved, localWrong);

    return (
      <div className="max-w-xl mx-auto space-y-3.5 pb-28">
        {/* Боевая шапка */}
        <div className="bg-white rounded-2xl border border-slate-200 p-3 space-y-2 shadow-xs">
          <div className="flex items-center justify-between gap-2 text-xs font-extrabold">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-lg leading-none">{playerAvatar}</span>
              <span className="truncate text-slate-900">{playerName}</span>
              {!connected && (
                <button
                  type="button"
                  onClick={handleRetryConnect}
                  className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px] shrink-0 animate-pulse"
                >
                  🔴 Связь ↻
                </button>
              )}
              {streak >= 2 && (
                <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[11px] shrink-0">
                  🔥 ×{streak}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <span
                className={`px-1.5 py-0.5 rounded-lg font-mono text-[11px] ${
                  accuracy >= 80
                    ? 'bg-emerald-50 text-emerald-700'
                    : accuracy >= 50
                      ? 'bg-amber-50 text-amber-700'
                      : 'bg-rose-50 text-rose-700'
                }`}
              >
                🎯 {accuracy}%
              </span>
              <span className="font-mono text-indigo-700">
                {room.mode === 'boss'
                  ? `⚔️ ${localDamage}`
                  : `🏆 ${localScore}`}
              </span>
              {myRank && (
                <span className="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 font-mono">
                  #{myRank}
                </span>
              )}
              <span
                className={`px-2.5 py-0.5 rounded-lg font-mono text-white tabular-nums ${
                  remainingSec <= 30
                    ? 'bg-rose-600 animate-pulse'
                    : 'bg-slate-900'
                }`}
              >
                {formatArenaTimer(remainingSec)}
              </span>
            </div>
          </div>

          {room.mode === 'boss' && (
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px] font-extrabold text-slate-600">
                <span>
                  {activeBoss.emoji} {activeBoss.name}{' '}
                  {bossStage.stage > 1 && (
                    <span className="text-rose-600">· {bossStage.badge}</span>
                  )}
                </span>
                <span className="font-mono text-rose-600 tabular-nums">
                  ❤️ {room.bossHp} / {room.bossMaxHp}
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-rose-500 via-orange-500 to-amber-400 transition-all duration-300"
                  style={{ width: `${hpPct}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Боевая карточка */}
        {card && (
          <div
            key={card.id}
            className={`bg-white rounded-3xl border-2 shadow-xs p-5 space-y-4 animate-pop ${
              freezeLeftSec > 0
                ? 'border-rose-400 ring-2 ring-rose-200/80'
                : card.isSuper
                  ? 'border-amber-400 ring-2 ring-amber-200/80'
                  : 'border-indigo-100'
            }`}
          >
            {/* Метки формата и сложности */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-extrabold">
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className={`px-2.5 py-1 rounded-xl ${
                    card.isSuper
                      ? 'bg-gradient-to-r from-amber-500 to-rose-500 text-white shadow-2xs'
                      : 'bg-indigo-50 text-indigo-700'
                  }`}
                >
                  {card.formatBadge}
                </span>
                <span
                  className={`px-2 py-1 rounded-xl ${DIFF_PILL[card.difficulty].cls}`}
                >
                  {DIFF_PILL[card.difficulty].label}
                </span>
              </div>

              {freezeLeftSec > 0 ? (
                <span className="px-2.5 py-1 rounded-xl bg-rose-600 text-white font-mono tabular-nums animate-pulse">
                  ❄️ Пауза {freezeLeftSec} с
                </span>
              ) : (
                <span className="text-slate-400">1 попытка</span>
              )}
            </div>

            {/* Условие */}
            <div className="text-center text-base sm:text-lg font-bold text-slate-900">
              <MathMarkdown content={card.prompt} />
            </div>

            {card.visual && <SlideVisualBox visual={card.visual} hideAnswers />}

            {/* 1. БЛИЦ-ВЫБОР / РОДНОЙ ВЫБОР */}
            {(card.format === 'blitz_choice' ||
              card.format === 'native_choice') &&
              card.choices && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {card.choices.map((opt) => {
                    const isPicked = pickedChoiceId === opt.id;
                    let cls =
                      'bg-slate-50 border-slate-200 hover:border-indigo-400 text-slate-800';
                    if (lockingHit && opt.isCorrect) {
                      cls =
                        'bg-emerald-50 border-emerald-500 text-emerald-900 ring-2 ring-emerald-200';
                    } else if (isPicked && !opt.isCorrect) {
                      cls =
                        'bg-rose-50 border-rose-500 text-rose-900 animate-shake';
                    }

                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={lockingHit}
                        onClick={() => handleChoiceTap(opt)}
                        className={`p-3.5 rounded-2xl border-2 text-sm sm:text-base font-extrabold text-center transition disabled:cursor-not-allowed ${cls}`}
                      >
                        <MathMarkdown content={opt.label} inline />
                      </button>
                    );
                  })}
                </div>
              )}

            {/* 2. ВЕРНО ИЛИ ЛОВУШКА */}
            {card.format === 'true_false' && card.claimedLabel && (
              <div className="space-y-3.5">
                <div className="p-4 rounded-2xl bg-indigo-50/70 border-2 border-indigo-200 text-center space-y-1">
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-indigo-600">
                    Заявленный ответ
                  </div>
                  <div className="text-2xl sm:text-3xl font-black text-slate-900">
                    <MathMarkdown content={card.claimedLabel} inline />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    disabled={lockingHit}
                    onClick={() => handleTrueFalseTap(true)}
                    className={`btn-tactile py-3.5 rounded-2xl border-2 text-sm sm:text-base font-extrabold transition disabled:cursor-not-allowed ${
                      lockingHit && card.isClaimTrue
                        ? 'bg-emerald-600 border-emerald-800 text-white'
                        : pickedTf === true && !card.isClaimTrue
                          ? 'bg-rose-500 border-rose-700 text-white animate-shake'
                          : 'bg-emerald-50 hover:bg-emerald-100 border-emerald-300 text-emerald-900'
                    }`}
                  >
                    ✅ Верно!
                  </button>
                  <button
                    type="button"
                    disabled={lockingHit}
                    onClick={() => handleTrueFalseTap(false)}
                    className={`btn-tactile py-3.5 rounded-2xl border-2 text-sm sm:text-base font-extrabold transition disabled:cursor-not-allowed ${
                      lockingHit && !card.isClaimTrue
                        ? 'bg-emerald-600 border-emerald-800 text-white'
                        : pickedTf === false && card.isClaimTrue
                          ? 'bg-rose-500 border-rose-700 text-white animate-shake'
                          : 'bg-rose-50 hover:bg-rose-100 border-rose-300 text-rose-900'
                    }`}
                  >
                    ❌ Ловушка!
                  </button>
                </div>
              </div>
            )}

            {/* 3. ДУЭЛЬ ВЫРАЖЕНИЙ */}
            {card.format === 'numeric_duel' &&
              card.duelLeftPrompt &&
              card.duelRightPrompt && (
                <div className="space-y-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="p-3.5 rounded-2xl bg-indigo-50/60 border-2 border-indigo-200 space-y-1.5 overflow-x-auto">
                      <div className="text-[11px] font-extrabold uppercase text-indigo-700">
                        Карточка А
                      </div>
                      <div className="text-xs sm:text-sm font-bold text-slate-900">
                        <MathMarkdown content={card.duelLeftPrompt} />
                      </div>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-emerald-50/60 border-2 border-emerald-200 space-y-1.5 overflow-x-auto">
                      <div className="text-[11px] font-extrabold uppercase text-emerald-700">
                        Карточка Б
                      </div>
                      <div className="text-xs sm:text-sm font-bold text-slate-900">
                        <MathMarkdown content={card.duelRightPrompt} />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        ['left', '⬅️ А больше'],
                        ['equal', '⚖️ Равны'],
                        ['right', 'Б больше ➡️'],
                      ] as const
                    ).map(([key, label]) => {
                      const isRight = card.duelCorrect === key;
                      const isPicked = pickedDuel === key;
                      let cls =
                        'bg-slate-50 border-slate-200 hover:border-indigo-400 text-slate-800';
                      if (lockingHit && isRight) {
                        cls = 'bg-emerald-600 border-emerald-800 text-white';
                      } else if (isPicked && !isRight) {
                        cls =
                          'bg-rose-500 border-rose-700 text-white animate-shake';
                      }

                      return (
                        <button
                          key={key}
                          type="button"
                          disabled={lockingHit}
                          onClick={() => handleDuelTap(key)}
                          className={`btn-tactile py-3 px-2 rounded-2xl border-2 text-xs sm:text-sm font-extrabold transition disabled:cursor-not-allowed ${cls}`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

            {/* 4. ТОЧНЫЙ УДАР (РУЧНОЙ ВВОД) */}
            {card.format === 'exact_input' && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleExactSubmit();
                }}
                className="flex flex-col sm:flex-row gap-2"
              >
                <MathInput
                  value={input}
                  disabled={lockingHit}
                  submitLabel={room.mode === 'boss' ? '⚔️ Удар!' : '✓ Ответить'}
                  onChange={setInput}
                  onSubmit={handleExactSubmit}
                  placeholder={card.placeholder || 'Введи ответ...'}
                  className="px-4 py-3 text-center text-base font-bold bg-slate-50 border-2 border-slate-200 rounded-xl focus:outline-none focus:border-indigo-500 disabled:opacity-60"
                />
                <button
                  type="submit"
                  disabled={lockingHit}
                  className="btn-tactile px-5 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 border-indigo-800 disabled:opacity-60 text-white text-sm font-extrabold shrink-0"
                >
                  {room.mode === 'boss' ? '⚔️ Атаковать!' : '✓ Ответить'}
                </button>
              </form>
            )}

            {feedback && (
              <div
                className={`p-3 rounded-2xl border text-center text-xs sm:text-sm font-extrabold animate-pop ${
                  feedback.ok
                    ? feedback.isSuper
                      ? 'bg-violet-50 border-violet-300 text-violet-900'
                      : feedback.isCrit
                        ? 'bg-amber-50 border-amber-300 text-amber-900'
                        : 'bg-emerald-50 border-emerald-300 text-emerald-800'
                    : 'bg-rose-50 border-rose-200 text-rose-700'
                }`}
              >
                <MathMarkdown content={feedback.text} inline />
              </div>
            )}

            {showHint && (
              <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 animate-pop">
                <strong>💡 Разбор:</strong>{' '}
                <MathMarkdown content={card.hint} inline />
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  /* =====================================================================
     ЭКРАН 4: ФИНАЛ
     ===================================================================== */
  const finalSolved = meFromRoom?.solved ?? localSolved;
  const finalWrong = meFromRoom?.wrong ?? localWrong;
  const finalDamage = meFromRoom?.damage ?? localDamage;
  const finalScore = meFromRoom?.score ?? localScore;
  const finalBestStreak = meFromRoom?.bestStreak ?? bestStreak;
  const finalAccuracy = calcAccuracy(finalSolved, finalWrong);

  return (
    <div className="max-w-md mx-auto space-y-5 animate-pop">
      <ConfettiBurst burstKey={confettiKey} />

      <div
        className={`rounded-3xl p-6 text-white text-center space-y-2 shadow-lg ${
          room.mode === 'boss' && room.victory === false
            ? 'bg-gradient-to-br from-slate-700 to-slate-900'
            : 'bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600'
        }`}
      >
        <div className="text-5xl">
          {room.mode === 'boss'
            ? room.victory
              ? '🏆'
              : '⏰'
            : myRank === 1
              ? '🥇'
              : myRank === 2
                ? '🥈'
                : myRank === 3
                  ? '🥉'
                  : '🎉'}
        </div>
        <h2 className="text-2xl font-black">
          {room.mode === 'boss'
            ? room.victory
              ? 'Победа! Босс повержен!'
              : 'Время вышло!'
            : myRank
              ? `Твоё место: #${myRank}`
              : 'Баттл завершён!'}
        </h2>
        <p className="text-xs text-white/90 font-semibold">
          {playerAvatar} {playerName}
          {myTeam ? ` · ${myTeam.emoji} ${myTeam.name}` : ''}
        </p>
      </div>

      {arenaReward && arenaReward.awardedXp > 0 && (
        <div className="rounded-3xl bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 text-white p-4 text-center shadow-sm space-y-1.5 animate-pop">
          <div className="text-sm font-black">
            ✨ +{arenaReward.awardedXp} XP начислено в твой профиль!
          </div>
          {arenaReward.newBadges.length > 0 && (
            <div className="flex flex-wrap items-center justify-center gap-1.5 pt-0.5">
              {arenaReward.newBadges.map((b) => (
                <span
                  key={b.id}
                  className="px-2.5 py-1 rounded-full bg-white/20 text-xs font-extrabold"
                >
                  {b.icon} Новый бейдж: {b.title}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="bg-white rounded-3xl border border-slate-200 p-5 grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
        <div className="p-3 rounded-2xl bg-indigo-50 border border-indigo-100">
          <div className="font-mono text-xl font-black text-indigo-700">
            {room.mode === 'boss' ? finalDamage : finalScore}
          </div>
          <div className="text-[10px] font-bold text-slate-500 mt-0.5">
            {room.mode === 'boss' ? 'урона' : 'очков'}
          </div>
        </div>
        <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-100">
          <div className="font-mono text-xl font-black text-emerald-700">
            {finalSolved}
          </div>
          <div className="text-[10px] font-bold text-slate-500 mt-0.5">
            верно
          </div>
        </div>
        <div className="p-3 rounded-2xl bg-sky-50 border border-sky-100">
          <div className="font-mono text-xl font-black text-sky-700">
            🎯 {finalAccuracy}%
          </div>
          <div className="text-[10px] font-bold text-slate-500 mt-0.5">
            точность
          </div>
        </div>
        <div className="p-3 rounded-2xl bg-amber-50 border border-amber-100">
          <div className="font-mono text-xl font-black text-amber-700">
            🔥 {finalBestStreak}
          </div>
          <div className="text-[10px] font-bold text-slate-500 mt-0.5">
            макс. серия
          </div>
        </div>
      </div>

      <div className="text-center space-y-2.5">
        <p className="text-xs text-slate-500 font-semibold">
          Не закрывай вкладку — если учитель нажмёт «Сыграть ещё раз», бой начнётся автоматически!
        </p>
        <button
          type="button"
          onClick={onLeave}
          className="px-5 py-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-xs font-extrabold text-slate-700"
        >
          Выйти из Арены
        </button>
      </div>
    </div>
  );
}
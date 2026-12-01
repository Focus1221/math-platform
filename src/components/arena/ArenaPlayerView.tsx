'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import MathInput from '@/components/ui/MathInput';
import MathMarkdown from '@/components/lesson/MathMarkdown';
import SlideVisualBox from '@/components/lesson/SlideVisualBox';
import ConfettiBurst from '@/components/ui/ConfettiBurst';
import { playSound } from '@/lib/audio/sound';
import {
  generateFreshTask,
  isTaskAnswerCorrect,
  type GeneratedTask,
} from '@/lib/math/generators';
import {
  ARENA_BOSSES,
  calcHitReward,
  formatArenaTimer,
  type ArenaRoomState,
  type PlayerHitPayload,
  type PlayerJoinPayload,
} from '@/lib/arena/types';
import type { RealtimeChannel } from '@supabase/supabase-js';

interface Props {
  roomCode: string;
  playerId: string;
  playerName: string;
  playerAvatar: string;
  onLeave: () => void;
}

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

  // Текущая задача и локальный стрик ученика
  const [task, setTask] = useState<GeneratedTask | null>(null);
  const [input, setInput] = useState('');
  const [pickedChoice, setPickedChoice] = useState<string | null>(null);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [localSolved, setLocalSolved] = useState(0);
  const [localDamage, setLocalDamage] = useState(0);
  const [localScore, setLocalScore] = useState(0);
  const [showHint, setShowHint] = useState(false);
  const [lockingHit, setLockingHit] = useState(false);
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    text: string;
    isCrit?: boolean;
  } | null>(null);
  const [confettiKey, setConfettiKey] = useState(0);

  const channelRef = useRef<RealtimeChannel | null>(null);
  const recentSigsRef = useRef<string[]>([]);
  const nextTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastRoundKeyRef = useRef<string>('');
  const finishedCelebratedRef = useRef<boolean>(false);
  const hasRoomRef = useRef<boolean>(false);
  const joinedInRoomRef = useRef<boolean>(false);

  const clearNextTimer = useCallback(() => {
    if (nextTimerRef.current) {
      clearTimeout(nextTimerRef.current);
      nextTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => clearNextTimer();
  }, [clearNextTimer]);

  const loadFreshTask = useCallback(
    (genId: string, diff: ArenaRoomState['difficulty']) => {
      clearNextTimer();
      const fresh = generateFreshTask(genId, diff, recentSigsRef.current);
      recentSigsRef.current = [
        ...recentSigsRef.current.slice(-14),
        fresh.signature,
      ];
      setTask(fresh);
      setInput('');
      setPickedChoice(null);
      setShowHint(false);
      setLockingHit(false);
      setFeedback(null);
    },
    [clearNextTimer]
  );

  // Подключение к каналу комнаты и синхронизация с проектором
  useEffect(() => {
    let cancelled = false;
    hasRoomRef.current = false;
    joinedInRoomRef.current = false;

    const channel = supabase.channel(`arena:${roomCode}`, {
      config: { broadcast: { self: false } },
    });
    channelRef.current = channel;

    const announceJoin = () => {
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

        hasRoomRef.current = true;
        setRoom(nextRoom);

        // Если зашли по heartbeat в уже идущий бой — дорегистрируемся в списке хоста
        const isListed = nextRoom.players.some((p) => p.id === playerId);
        if (isListed) {
          joinedInRoomRef.current = true;
        } else if (!joinedInRoomRef.current && channelRef.current) {
          joinedInRoomRef.current = true;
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

    // Страховочный запрос состояния только пока ученик ещё не получил комнату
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
      joinedInRoomRef.current = false;
      setConnected(false);
      channelRef.current = null;
      void supabase.removeChannel(channel);
    };
  }, [roomCode, playerId, playerName, playerAvatar, reconnectTick, supabase]);

  // Реагируем на старт нового раунда и финал
  useEffect(() => {
    if (!room) return;

    if (room.phase === 'playing') {
      finishedCelebratedRef.current = false;
      const roundKey = `${room.endsAt || 0}:${room.generatorId}:${room.difficulty}`;
      if (lastRoundKeyRef.current !== roundKey) {
        lastRoundKeyRef.current = roundKey;
        recentSigsRef.current = [];
        setStreak(0);
        setBestStreak(0);
        setLocalSolved(0);
        setLocalDamage(0);
        setLocalScore(0);
        loadFreshTask(room.generatorId, room.difficulty);
      }
    } else if (room.phase === 'finished') {
      clearNextTimer();
      if (!finishedCelebratedRef.current) {
        finishedCelebratedRef.current = true;
        if (room.mode === 'battle' || room.victory) {
          playSound('celebrate');
          setConfettiKey((k) => k + 1);
        }
      }
    }
  }, [room, loadFreshTask, clearNextTimer]);

  // Отсчёт таймера по endsAt от хоста
  useEffect(() => {
    if (!room || room.phase !== 'playing' || !room.endsAt) return;
    const endsAt = room.endsAt;

    const tick = () => {
      setRemainingSec(Math.max(0, Math.ceil((endsAt - Date.now()) / 1000)));
    };
    tick();
    const id = setInterval(tick, 500);
    return () => clearInterval(id);
  }, [room?.phase, room?.endsAt]);

  function handleRetryConnect() {
    playSound('click');
    if (!connected || !channelRef.current) {
      setReconnectTick((t) => t + 1);
      return;
    }
    const ch = channelRef.current;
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

  function evaluateAnswer(rawAnswer: string) {
    if (!room || room.phase !== 'playing' || !task || lockingHit) return;
    if (!rawAnswer.trim()) return;

    const ok = isTaskAnswerCorrect(rawAnswer, task);

    if (ok) {
      const nextStreak = streak + 1;
      const reward = calcHitReward(nextStreak);

      setLockingHit(true);
      setStreak(nextStreak);
      setBestStreak((b) => Math.max(b, nextStreak));
      setLocalSolved((s) => s + 1);
      setLocalDamage((d) => d + reward.damage);
      setLocalScore((sc) => sc + reward.points);

      playSound(reward.isCrit ? 'celebrate' : 'success');

      if (channelRef.current) {
        const hitPayload: PlayerHitPayload = {
          id: playerId,
          name: playerName,
          avatar: playerAvatar,
          damage: reward.damage,
          points: reward.points,
          streak: nextStreak,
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
        text:
          room.mode === 'boss'
            ? reward.isCrit
              ? `🔥 КРИТ! −${reward.damage} HP боссу!`
              : `⚔️ Попадание! −${reward.damage} HP`
            : reward.isCrit
              ? `🔥 Серия ×${nextStreak}! +${reward.points} очк.`
              : `✓ Верно! +${reward.points} очк.`,
      });

      const nextGenId = room.generatorId;
      const nextDiff = room.difficulty;
      clearNextTimer();
      nextTimerRef.current = setTimeout(() => {
        loadFreshTask(nextGenId, nextDiff);
      }, 650);
    } else {
      playSound('error');
      setStreak(0);
      setShowHint(true);
      setFeedback({
        ok: false,
        text: 'Мимо! Посмотри подсказку или попробуй ещё раз.',
      });
    }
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
            Смотри на экран — скоро учитель нажмёт <strong>«Начать бой!»</strong>.
            В комнате уже <strong>{room.players.length}</strong>{' '}
            {room.players.length === 1 ? 'участник' : 'участников'}.
          </p>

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
     ЭКРАН 3: ЖИВАЯ БИТВА (РЕШЕНИЕ ЗАДАЧ НА ТЕЛЕФОНЕ)
     ===================================================================== */
  if (room.phase === 'playing') {
    const hpPct = Math.max(
      0,
      Math.min(100, Math.round((room.bossHp / room.bossMaxHp) * 100))
    );

    return (
      <div className="max-w-xl mx-auto space-y-3.5 pb-28">
        {/* Компактная боевая шапка */}
        <div className="bg-white rounded-2xl border border-slate-200 p-3 space-y-2 shadow-xs">
          <div className="flex items-center justify-between gap-2 text-xs font-extrabold">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-lg leading-none">{playerAvatar}</span>
              <span className="truncate text-slate-900">{playerName}</span>
              {streak >= 2 && (
                <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[11px] shrink-0">
                  🔥 ×{streak}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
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
                  remainingSec <= 30 ? 'bg-rose-600 animate-pulse' : 'bg-slate-900'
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
                  {activeBoss.emoji} {activeBoss.name}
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

        {/* Карточка задачи */}
        {task && (
          <div
            key={task.signature}
            className="bg-white rounded-3xl border-2 border-indigo-100 shadow-xs p-5 space-y-4 animate-pop"
          >
            <div className="flex items-center justify-between gap-2 text-[11px] font-extrabold">
              <span className="px-2.5 py-1 rounded-xl bg-indigo-50 text-indigo-700">
                {task.skillLabel}
              </span>
              <button
                type="button"
                disabled={lockingHit}
                onClick={() => {
                  playSound('click');
                  setStreak(0);
                  loadFreshTask(room.generatorId, room.difficulty);
                }}
                className="text-slate-400 hover:text-indigo-600 transition"
              >
                Пропустить →
              </button>
            </div>

            <div className="text-center text-base sm:text-lg font-bold text-slate-900">
              <MathMarkdown content={task.prompt} />
            </div>

            {task.visual && <SlideVisualBox visual={task.visual} hideAnswers />}

            {task.kind === 'choice' && task.options ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {task.options.map((opt) => {
                  const isPicked = pickedChoice === opt;
                  const isRight = isTaskAnswerCorrect(opt, task);
                  let cls =
                    'bg-slate-50 border-slate-200 hover:border-indigo-400 text-slate-800';
                  if (lockingHit && isRight) {
                    cls =
                      'bg-emerald-50 border-emerald-500 text-emerald-900 ring-2 ring-emerald-200';
                  } else if (isPicked && !isRight) {
                    cls = 'bg-rose-50 border-rose-500 text-rose-900 animate-shake';
                  }

                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={lockingHit}
                      onClick={() => {
                        setPickedChoice(opt);
                        evaluateAnswer(opt);
                      }}
                      className={`p-3.5 rounded-2xl border-2 text-sm font-extrabold text-center transition ${cls}`}
                    >
                      <MathMarkdown content={opt} inline />
                    </button>
                  );
                })}
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  evaluateAnswer(input);
                }}
                className="flex flex-col sm:flex-row gap-2"
              >
                <MathInput
                  value={input}
                  disabled={lockingHit}
                  submitLabel={room.mode === 'boss' ? '⚔️ Удар!' : '✓ Ответить'}
                  onChange={setInput}
                  onSubmit={() => evaluateAnswer(input)}
                  placeholder={task.placeholder || 'Введи ответ...'}
                  className="px-4 py-3 text-center text-base font-bold bg-slate-50 border-2 border-slate-200 rounded-xl focus:outline-none focus:border-indigo-500"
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
                    ? feedback.isCrit
                      ? 'bg-amber-50 border-amber-300 text-amber-900'
                      : 'bg-emerald-50 border-emerald-300 text-emerald-800'
                    : 'bg-rose-50 border-rose-200 text-rose-700'
                }`}
              >
                {feedback.text}
              </div>
            )}

            {showHint && (
              <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 animate-pop">
                <strong>💡 Подсказка:</strong>{' '}
                <MathMarkdown content={task.hint} inline />
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  /* =====================================================================
     ЭКРАН 4: ФИНАЛ И ЛИЧНАЯ СТАТИСТИКА УЧЕНИКА
     ===================================================================== */
  const finalSolved = meFromRoom?.solved ?? localSolved;
  const finalDamage = meFromRoom?.damage ?? localDamage;
  const finalScore = meFromRoom?.score ?? localScore;
  const finalBestStreak = meFromRoom?.bestStreak ?? bestStreak;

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
        </p>
      </div>

      <div className="bg-white rounded-3xl border border-slate-200 p-5 grid grid-cols-3 gap-2.5 text-center">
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
            решено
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
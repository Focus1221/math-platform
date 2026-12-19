'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { createClient } from '@/lib/supabase/client';
import { generateArenaCode } from '@/lib/arena/types';
import { playSound } from '@/lib/audio/sound';
import type { LessonSlide, Profile } from '@/types/db';
import type { RealtimeChannel } from '@supabase/supabase-js';

export type ReflectionLevel = 'green' | 'yellow' | 'red';

interface ReflectionEntry {
  studentId: string;
  name: string;
  level: ReflectionLevel;
  note: string;
}

interface SyncPayload {
  slideIndex: number;
  locked: boolean;
  reflectionOpen: boolean;
  topicId: string;
}

interface Props {
  topicId: string;
  slideIndex: number;
  activeSlide: LessonSlide | null;
  isTeacher: boolean;
  profile: Profile | null;
  onRemoteSlideChange: (idx: number) => void;
  voteSenderRef: React.MutableRefObject<((slideId: string, optionIndex: number) => void) | null>;
}

const REFLECTION_META: Record<
  ReflectionLevel,
  { icon: string; label: string; cls: string; bar: string }
> = {
  green: {
    icon: '🍃',
    label: 'Всё понятно!',
    cls: 'bg-emerald-50 border-emerald-400 text-emerald-900',
    bar: 'bg-emerald-500',
  },
  yellow: {
    icon: '💛',
    label: 'Есть вопросы',
    cls: 'bg-amber-50 border-amber-400 text-amber-900',
    bar: 'bg-amber-500',
  },
  red: {
    icon: '💧',
    label: 'Нужна помощь',
    cls: 'bg-rose-50 border-rose-400 text-rose-900',
    bar: 'bg-rose-500',
  },
};

function getInitialLiveCodeFromUrl(): string {
  if (typeof window === 'undefined') return '';
  try {
    const raw = new URLSearchParams(window.location.search).get('live') || '';
    return raw.replace(/\D/g, '').slice(0, 4);
  } catch {
    return '';
  }
}

export default function LiveLessonPanel({
  topicId,
  slideIndex,
  activeSlide,
  isTeacher,
  profile,
  onRemoteSlideChange,
  voteSenderRef,
}: Props) {
  const supabase = useMemo(() => createClient(), []);

  // Общее состояние сессии
  const [roomCode, setRoomCode] = useState<string>(() =>
    !isTeacher ? getInitialLiveCodeFromUrl() : ''
  );
  const [joinInput, setJoinInput] = useState<string>('');
  const [joinOpen, setJoinOpen] = useState<boolean>(false);
  const [connected, setConnected] = useState<boolean>(false);
  const [showQr, setShowQr] = useState<boolean>(false);
  const [qrUrl, setQrUrl] = useState<string>('');

  // Учительские настройки
  const [locked, setLocked] = useState<boolean>(true);
  const [reflectionOpen, setReflectionOpen] = useState<boolean>(false);
  const [participants, setParticipants] = useState<Record<string, string>>({});
  // slideId -> studentId -> optionIndex
  const [quizVotes, setQuizVotes] = useState<Record<string, Record<string, number>>>({});
  const [reflections, setReflections] = useState<Record<string, ReflectionEntry>>({});

  // Ученическая рефлексия
  const [studentReflectionOpen, setStudentReflectionOpen] = useState<boolean>(false);
  const [myReflection, setMyReflection] = useState<ReflectionLevel | null>(null);
  const [myNote, setMyNote] = useState<string>('');
  const [reflectionSent, setReflectionSent] = useState<boolean>(false);

  const channelRef = useRef<RealtimeChannel | null>(null);
  const syncStateRef = useRef<SyncPayload>({
    slideIndex,
    locked,
    reflectionOpen,
    topicId,
  });
  const guestIdRef = useRef<string>(profile?.id || '');
  const myName = profile?.full_name || 'Ученик';

  useEffect(() => {
    if (!guestIdRef.current) {
      guestIdRef.current = `guest-${Math.random().toString(36).slice(2, 8)}`;
    }
  }, []);

  useEffect(() => {
    syncStateRef.current = { slideIndex, locked, reflectionOpen, topicId };
  }, [slideIndex, locked, reflectionOpen, topicId]);

  const broadcastSync = useCallback((payload: SyncPayload) => {
    const ch = channelRef.current;
    if (!ch) return;
    void ch.send({
      type: 'broadcast',
      event: 'lesson_sync',
      payload,
    });
  }, []);

  // QR для учеников (учитель)
  useEffect(() => {
    if (!isTeacher || !roomCode) return;
    const url = new URL(window.location.href);
    url.searchParams.set('live', roomCode);
    QRCode.toDataURL(url.toString(), {
      width: 180,
      margin: 1,
      color: { dark: '#0F172A', light: '#FFFFFF' },
    })
      .then(setQrUrl)
      .catch(() => {});
  }, [isTeacher, roomCode]);

  // Отправка голоса за квиз-слайд от ученика
  useEffect(() => {
    if (isTeacher || !roomCode) {
      voteSenderRef.current = null;
      return;
    }
    voteSenderRef.current = (slideId: string, optionIndex: number) => {
      const ch = channelRef.current;
      if (!ch) return;
      void ch.send({
        type: 'broadcast',
        event: 'quiz_vote',
        payload: {
          studentId: guestIdRef.current,
          name: myName,
          slideId,
          optionIndex,
        },
      });
    };
    return () => {
      voteSenderRef.current = null;
    };
  }, [isTeacher, roomCode, myName, voteSenderRef]);

  // Синхронизация текущего слайда при переключении учителем
  useEffect(() => {
    if (!isTeacher || !roomCode || !connected) return;
    broadcastSync({ slideIndex, locked, reflectionOpen, topicId });
  }, [isTeacher, roomCode, connected, slideIndex, locked, reflectionOpen, topicId, broadcastSync]);

  // Подключение к Supabase Realtime каналу живого урока
  useEffect(() => {
    if (!roomCode) return;
    let cancelled = false;
    const channel = supabase.channel(`live_lesson:${roomCode}`, {
      config: { broadcast: { self: false } },
    });
    channelRef.current = channel;

    if (isTeacher) {
      channel
        .on('broadcast', { event: 'student_join' }, ({ payload }) => {
          const p = payload as { studentId?: string; name?: string };
          if (p?.studentId) {
            setParticipants((prev) => ({
              ...prev,
              [p.studentId!]: String(p.name || 'Ученик').slice(0, 30),
            }));
          }
          broadcastSync(syncStateRef.current);
        })
        .on('broadcast', { event: 'quiz_vote' }, ({ payload }) => {
          const p = payload as {
            studentId?: string;
            name?: string;
            slideId?: string;
            optionIndex?: number;
          };
          if (!p?.studentId || !p?.slideId || typeof p.optionIndex !== 'number') return;
          setParticipants((prev) => ({
            ...prev,
            [p.studentId!]: String(p.name || prev[p.studentId!] || 'Ученик').slice(0, 30),
          }));
          setQuizVotes((prev) => ({
            ...prev,
            [p.slideId!]: {
              ...(prev[p.slideId!] || {}),
              [p.studentId!]: p.optionIndex!,
            },
          }));
        })
        .on('broadcast', { event: 'reflection_vote' }, ({ payload }) => {
          const p = payload as Partial<ReflectionEntry>;
          if (!p?.studentId || !p?.level) return;
          if (!['green', 'yellow', 'red'].includes(p.level)) return;
          playSound('click');
          setReflections((prev) => ({
            ...prev,
            [p.studentId!]: {
              studentId: p.studentId!,
              name: String(p.name || 'Ученик').slice(0, 30),
              level: p.level as ReflectionLevel,
              note: String(p.note || '').trim().slice(0, 140),
            },
          }));
        })
        .subscribe((status) => {
          if (cancelled) return;
          setConnected(status === 'SUBSCRIBED');
          if (status === 'SUBSCRIBED') {
            broadcastSync(syncStateRef.current);
          }
        });
    } else {
      channel
        .on('broadcast', { event: 'lesson_sync' }, ({ payload }) => {
          const p = payload as Partial<SyncPayload>;
          if (typeof p?.slideIndex === 'number' && p.locked !== false) {
            onRemoteSlideChange(p.slideIndex);
          }
          if (typeof p?.reflectionOpen === 'boolean') {
            setStudentReflectionOpen(p.reflectionOpen);
          }
        })
        .on('broadcast', { event: 'lesson_end' }, () => {
          setRoomCode('');
          setConnected(false);
          setStudentReflectionOpen(false);
        })
        .subscribe((status) => {
          if (cancelled) return;
          setConnected(status === 'SUBSCRIBED');
          if (status === 'SUBSCRIBED') {
            void channel.send({
              type: 'broadcast',
              event: 'student_join',
              payload: { studentId: guestIdRef.current, name: myName },
            });
          }
        });
    }

    return () => {
      cancelled = true;
      setConnected(false);
      channelRef.current = null;
      void supabase.removeChannel(channel);
    };
  }, [roomCode, isTeacher, supabase, myName, broadcastSync, onRemoteSlideChange]);

  function startLiveLesson() {
    playSound('celebrate');
    const code = generateArenaCode();
    setRoomCode(code);
    setParticipants({});
    setQuizVotes({});
    setReflections({});
    setReflectionOpen(false);
    setLocked(true);
    setShowQr(true);
  }

  function stopLiveLesson() {
    playSound('click');
    if (channelRef.current) {
      void channelRef.current.send({
        type: 'broadcast',
        event: 'lesson_end',
        payload: {},
      });
    }
    setRoomCode('');
    setShowQr(false);
    setReflectionOpen(false);
  }

  function handleStudentJoin(e: React.FormEvent) {
    e.preventDefault();
    const clean = joinInput.replace(/\D/g, '').slice(0, 4);
    if (clean.length !== 4) return;
    playSound('success');
    setRoomCode(clean);
    setJoinOpen(false);
    setMyReflection(null);
    setReflectionSent(false);
  }

  function sendReflection(level: ReflectionLevel) {
    setMyReflection(level);
    setReflectionSent(true);
    playSound('success');
    if (channelRef.current) {
      void channelRef.current.send({
        type: 'broadcast',
        event: 'reflection_vote',
        payload: {
          studentId: guestIdRef.current,
          name: myName,
          level,
          note: myNote.trim().slice(0, 140),
        },
      });
    }
  }

  const participantCount = Object.keys(participants).length;
  const activeQuizVotes = activeSlide ? quizVotes[activeSlide.id] || {} : {};
  const totalQuizVotes = Object.keys(activeQuizVotes).length;
  const reflectionList = Object.values(reflections);

  // Режим: сессия не запущена
  if (!roomCode) {
    return (
      <div className="flex flex-wrap items-center justify-end gap-2">
        {isTeacher ? (
          <button
            type="button"
            onClick={startLiveLesson}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-50 hover:bg-teal-100 border border-teal-200 text-teal-800 text-xs font-extrabold transition"
          >
            <span>📡</span>
            <span>Живой урок (синхронизация + светофор)</span>
          </button>
        ) : joinOpen ? (
          <form onSubmit={handleStudentJoin} className="flex items-center gap-1.5">
            <input
              type="text"
              inputMode="numeric"
              maxLength={4}
              value={joinInput}
              onChange={(e) => setJoinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
              placeholder="Код 4 цифры"
              className="w-28 px-2.5 py-1.5 rounded-xl border border-teal-300 bg-white text-xs font-mono font-extrabold text-center"
            />
            <button
              type="submit"
              className="px-3 py-1.5 rounded-xl bg-teal-600 text-white text-xs font-extrabold"
            >
              Войти
            </button>
            <button
              type="button"
              onClick={() => setJoinOpen(false)}
              className="px-2 py-1.5 rounded-xl bg-slate-100 text-slate-500 text-xs font-bold"
            >
              ✕
            </button>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setJoinOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-50 hover:bg-teal-100 border border-teal-200 text-teal-800 text-xs font-extrabold transition"
          >
            <span>📡</span>
            <span>Подключиться к уроку учителя</span>
          </button>
        )}
      </div>
    );
  }

  // Активная сессия — УЧЕНИК
  if (!isTeacher) {
    return (
      <div className="space-y-3">
        <div className="rounded-2xl bg-teal-50 border border-teal-300 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 font-extrabold text-teal-900">
            <span className="w-2 h-2 rounded-full bg-teal-500 animate-ping" />
            <span>📡 Живой урок · Код {roomCode}</span>
            <span className="text-teal-700 font-semibold">
              {connected ? '(слайды синхронизированы)' : '(подключение...)'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setRoomCode('');
              setStudentReflectionOpen(false);
            }}
            className="px-2.5 py-1 rounded-lg bg-white border border-teal-200 text-teal-800 font-bold"
          >
            Выйти
          </button>
        </div>

        {studentReflectionOpen && (
          <div className="rounded-3xl bg-white border-2 border-teal-400 p-4 sm:p-5 shadow-sm space-y-3 animate-pop">
            <div className="flex items-center justify-between gap-2">
              <div className="text-sm font-extrabold text-slate-900">
                🚦 Рефлексия урока — как ты понял(а) тему?
              </div>
              {reflectionSent && (
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-extrabold">
                  ✓ Отправлено учителю
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {(['green', 'yellow', 'red'] as const).map((lvl) => {
                const m = REFLECTION_META[lvl];
                const picked = myReflection === lvl;
                return (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => sendReflection(lvl)}
                    className={`p-3 rounded-2xl border-2 text-center font-extrabold text-xs transition ${
                      picked
                        ? `${m.cls} ring-2 ring-offset-1 ring-teal-400 scale-[1.02]`
                        : 'bg-slate-50 border-slate-200 hover:border-teal-300 text-slate-700'
                    }`}
                  >
                    <div className="text-2xl">{m.icon}</div>
                    <div className="mt-1">{m.label}</div>
                  </button>
                );
              })}
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={myNote}
                onChange={(e) => setMyNote(e.target.value)}
                placeholder="Необязательно: напиши, что осталось непонятным..."
                maxLength={140}
                className="flex-1 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs"
              />
              {myReflection && (
                <button
                  type="button"
                  onClick={() => sendReflection(myReflection)}
                  className="px-3.5 py-2 rounded-xl bg-teal-600 text-white text-xs font-extrabold"
                >
                  Обновить
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  // Активная сессия — УЧИТЕЛЬ
  return (
    <div className="space-y-3">
      <div className="rounded-2xl bg-slate-900 text-white px-4 py-3 flex flex-wrap items-center justify-between gap-2.5 shadow-sm">
        <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold">
          <span className="px-2.5 py-1 rounded-xl bg-teal-500 text-slate-950 font-mono text-sm">
            📡 КОД: {roomCode}
          </span>
          <span className="px-2.5 py-1 rounded-xl bg-white/10">
            👥 {participantCount} уч.
          </span>
          <button
            type="button"
            onClick={() => setShowQr((v) => !v)}
            className="px-2.5 py-1 rounded-xl bg-white/10 hover:bg-white/20 transition"
          >
            {showQr ? 'Скрыть QR' : '📱 QR'}
          </button>
          <button
            type="button"
            onClick={() => setLocked((v) => !v)}
            className={`px-2.5 py-1 rounded-xl transition ${
              locked
                ? 'bg-indigo-500 text-white'
                : 'bg-white/10 text-slate-300'
            }`}
          >
            {locked ? '🔒 Веду экраны' : '🔓 Свободный просмотр'}
          </button>
          <button
            type="button"
            onClick={() => {
              playSound('click');
              setReflectionOpen((v) => !v);
            }}
            className={`px-2.5 py-1 rounded-xl transition ${
              reflectionOpen
                ? 'bg-amber-400 text-slate-950'
                : 'bg-white/10 hover:bg-white/20'
            }`}
          >
            🚦 {reflectionOpen ? 'Закрыть светофор' : 'Рефлексия 15 сек'}
          </button>
        </div>

        <button
          type="button"
          onClick={stopLiveLesson}
          className="px-3 py-1 rounded-xl bg-rose-500/20 hover:bg-rose-500/40 text-rose-200 text-xs font-extrabold"
        >
          ✕ Завершить эфир
        </button>
      </div>

      {/* QR-блок для подключения */}
      {showQr && qrUrl && (
        <div className="rounded-2xl bg-white border border-teal-200 p-4 flex flex-wrap items-center justify-between gap-4 animate-pop">
          <div className="space-y-1 text-xs">
            <div className="font-extrabold text-slate-900 text-sm">
              Подключение класса к живому уроку
            </div>
            <p className="text-slate-600">
              Ученики могут отсканировать QR-код или нажать <strong>«📡 Подключиться к уроку»</strong> и ввести код{' '}
              <strong className="font-mono text-base text-teal-700">{roomCode}</strong>.
            </p>
          </div>
          <img
            src={qrUrl}
            alt={`QR ${roomCode}`}
            className="w-28 h-28 rounded-xl border border-slate-200 shrink-0"
          />
        </div>
      )}

      {/* Живая гистограмма ответов класса на слайде типа quiz */}
      {activeSlide?.type === 'quiz' &&
        Array.isArray(activeSlide.quiz_options) &&
        activeSlide.quiz_options.length > 0 && (
          <div className="rounded-2xl bg-violet-50/70 border border-violet-200 p-4 space-y-2.5">
            <div className="flex items-center justify-between text-xs font-extrabold text-violet-950">
              <span>📊 Живые ответы класса на текущий слайд-квиз</span>
              <span className="tabular-nums">Ответили: {totalQuizVotes}</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {activeSlide.quiz_options.map((_, idx) => {
                const count = Object.values(activeQuizVotes).filter(
                  (v) => v === idx
                ).length;
                const pct =
                  totalQuizVotes > 0 ? Math.round((count / totalQuizVotes) * 100) : 0;
                const isRight = idx === (activeSlide.quiz_correct_index ?? 0);
                return (
                  <div
                    key={idx}
                    className="p-2.5 rounded-xl bg-white border border-violet-200 space-y-1 text-xs"
                  >
                    <div className="flex items-center justify-between font-extrabold">
                      <span className={isRight ? 'text-emerald-700' : 'text-slate-700'}>
                        Вариант {String.fromCharCode(65 + idx)} {isRight ? '✓' : ''}
                      </span>
                      <span className="tabular-nums text-violet-800">
                        {count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          isRight ? 'bg-emerald-500' : 'bg-violet-500'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

      {/* Живой «Светофор» рефлексии класса */}
      {reflectionOpen && (
        <div className="rounded-2xl bg-white border-2 border-amber-300 p-4 space-y-3 animate-pop">
          <div className="flex items-center justify-between text-xs font-extrabold text-slate-900">
            <span>🚦 Живая рефлексия класса («Светофор»)</span>
            <span className="text-slate-500 tabular-nums">
              Ответили: {reflectionList.length}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            {(['green', 'yellow', 'red'] as const).map((lvl) => {
              const m = REFLECTION_META[lvl];
              const count = reflectionList.filter((r) => r.level === lvl).length;
              const pct =
                reflectionList.length > 0
                  ? Math.round((count / reflectionList.length) * 100)
                  : 0;
              return (
                <div
                  key={lvl}
                  className={`p-3 rounded-2xl border ${m.cls} text-center space-y-1`}
                >
                  <div className="text-xl">{m.icon}</div>
                  <div className="text-lg font-black tabular-nums">
                    {count} <span className="text-xs font-bold">({pct}%)</span>
                  </div>
                  <div className="text-[11px] font-bold">{m.label}</div>
                </div>
              );
            })}
          </div>

          {reflectionList.some((r) => r.note) && (
            <div className="space-y-1 pt-1 border-t border-slate-100">
              <div className="text-[11px] font-extrabold text-slate-500">
                Вопросы от учеников:
              </div>
              <div className="flex flex-wrap gap-1.5">
                {reflectionList
                  .filter((r) => r.note)
                  .map((r) => (
                    <span
                      key={r.studentId}
                      className="px-2.5 py-1 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700"
                    >
                      {REFLECTION_META[r.level].icon}{' '}
                      <strong>{r.name}:</strong> {r.note}
                    </span>
                  ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

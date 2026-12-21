'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { playSound } from '@/lib/audio/sound';
import { showToast } from '@/lib/ui/feedbackStore';

interface ClassroomOption {
  id: string;
  name: string;
  join_code: string;
}

interface ToolkitStudent {
  id: string;
  full_name: string;
  xp: number;
  avgFo: number | null;
}

interface Props {
  open: boolean;
  classrooms: ClassroomOption[];
  activeTopicId: string;
  activeTopicTitle: string;
  onClose: () => void;
}

const TIMER_PRESETS = [
  { sec: 60, label: '1 мин' },
  { sec: 120, label: '2 мин' },
  { sec: 180, label: '3 мин' },
  { sec: 300, label: '5 мин' },
  { sec: 600, label: '10 мин' },
];

const GROUP_STYLES = [
  'bg-sky-50 border-sky-300 text-sky-950',
  'bg-emerald-50 border-emerald-300 text-emerald-950',
  'bg-amber-50 border-amber-300 text-amber-950',
  'bg-violet-50 border-violet-300 text-violet-950',
  'bg-rose-50 border-rose-300 text-rose-950',
  'bg-teal-50 border-teal-300 text-teal-950',
];

function formatMmSs(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function ClassroomToolkitModal({
  open,
  classrooms,
  activeTopicId,
  activeTopicTitle,
  onClose,
}: Props) {
  const [tab, setTab] = useState<'timer' | 'wheel' | 'groups'>('timer');

  // Таймер этапа урока (работает даже когда модалка свёрнута!)
  const [timerDuration, setTimerDuration] = useState(180);
  const [timerLeft, setTimerLeft] = useState(180);
  const [timerRunning, setTimerRunning] = useState(false);

  // Класс и ученики для Колеса и Групп
  const [classroomId, setClassroomId] = useState(classrooms[0]?.id || '');
  const [students, setStudents] = useState<ToolkitStudent[]>([]);
  const [loadedClassId, setLoadedClassId] = useState('');

  // Колесо фортуны
  const [calledIds, setCalledIds] = useState<string[]>([]);
  const [spinning, setSpinning] = useState(false);
  const [wheelDisplay, setWheelDisplay] = useState<string>('');
  const [pickedStudent, setPickedStudent] = useState<ToolkitStudent | null>(null);
  const spinTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Умные группы
  const [groupCount, setGroupCount] = useState(3);
  const [balanceMode, setBalanceMode] = useState<'balanced' | 'random'>('balanced');
  const [groups, setGroups] = useState<ToolkitStudent[][]>([]);
  const [savingGroups, setSavingGroups] = useState(false);

  const loadingStudents = Boolean(open && classroomId && loadedClassId !== classroomId);

  // Тик таймера
  useEffect(() => {
    if (!timerRunning) return;
    const id = setInterval(() => {
      setTimerLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          playSound('celebrate');
          showToast('⏱️ Время этапа вышло!', 'info', 4500);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [timerRunning]);

  useEffect(() => {
    return () => {
      if (spinTimerRef.current) clearTimeout(spinTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    function handleEsc(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [open, onClose]);

  // Загружаем учеников выбранного класса при открытии вкладок wheel/groups
  useEffect(() => {
    if (!open || !classroomId) return;
    let cancelled = false;
    fetch(`/api/teacher/classroom-students?classroomId=${encodeURIComponent(classroomId)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled) return;
        const list: ToolkitStudent[] = data?.students || [];
        setStudents(list);
        setCalledIds([]);
        setPickedStudent(null);
        setWheelDisplay('');
        setGroups([]);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadedClassId(classroomId);
      });
    return () => {
      cancelled = true;
    };
  }, [open, classroomId]);

  const remainingPool = useMemo(
    () => students.filter((s) => !calledIds.includes(s.id)),
    [students, calledIds]
  );

  function setPresetTimer(sec: number) {
    playSound('click');
    setTimerRunning(false);
    setTimerDuration(sec);
    setTimerLeft(sec);
  }

  function handleSpinWheel() {
    if (spinning || students.length === 0) return;
    const pool = remainingPool.length > 0 ? remainingPool : students;
    if (remainingPool.length === 0) {
      setCalledIds([]);
    }

    setSpinning(true);
    setPickedStudent(null);
    playSound('click');

    const winner = pool[Math.floor(Math.random() * pool.length)];
    let step = 0;
    const totalSteps = 18;

    const tick = () => {
      step++;
      if (step < totalSteps) {
        const preview = pool[Math.floor(Math.random() * pool.length)];
        setWheelDisplay(preview.full_name);
        spinTimerRef.current = setTimeout(tick, 55 + step * 12);
      } else {
        setWheelDisplay(winner.full_name);
        setPickedStudent(winner);
        setCalledIds((prev) =>
          prev.includes(winner.id) ? prev : [...prev, winner.id]
        );
        setSpinning(false);
        playSound('celebrate');
      }
    };

    tick();
  }

  function handleBuildGroups() {
    if (students.length === 0) return;
    playSound('click');
    const safeCount = Math.max(2, Math.min(6, Math.min(groupCount, students.length)));
    const buckets: ToolkitStudent[][] = Array.from({ length: safeCount }, () => []);

    if (balanceMode === 'balanced') {
      // Змейка (snake draft) по среднему ФО / XP, чтобы каждая команда была равной по силе
      const ranked = [...students].sort((a, b) => {
        const scoreA = a.avgFo !== null ? a.avgFo * 100 : a.xp;
        const scoreB = b.avgFo !== null ? b.avgFo * 100 : b.xp;
        return scoreB - scoreA;
      });
      ranked.forEach((st, idx) => {
        const round = Math.floor(idx / safeCount);
        const pos = idx % safeCount;
        const bucketIdx = round % 2 === 0 ? pos : safeCount - 1 - pos;
        buckets[bucketIdx].push(st);
      });
    } else {
      const shuffled = [...students].sort(() => Math.random() - 0.5);
      shuffled.forEach((st, idx) => {
        buckets[idx % safeCount].push(st);
      });
    }

    setGroups(buckets);
  }

  async function handleSyncGroupsToFo() {
    if (!classroomId || !activeTopicId || groups.length === 0) return;
    setSavingGroups(true);
    try {
      const payloadGroups: { studentId: string; groupNo: number }[] = [];
      groups.forEach((members, gIdx) => {
        members.forEach((st) => {
          payloadGroups.push({ studentId: st.id, groupNo: gIdx + 1 });
        });
      });

      const res = await fetch('/api/teacher/classroom-students', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          classroomId,
          topicId: activeTopicId,
          groups: payloadGroups,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Не удалось сохранить группы в ФО', 'error');
        return;
      }
      playSound('success');
      showToast(
        `Группы (${groups.length}) сохранены в ведомость ФО для ${data.saved} уч.!`,
        'success'
      );
    } catch {
      showToast('Сетевая ошибка при сохранении групп', 'error');
    } finally {
      setSavingGroups(false);
    }
  }

  const timerPct =
    timerDuration > 0
      ? Math.max(0, Math.min(100, Math.round((timerLeft / timerDuration) * 100)))
      : 0;

  return (
    <>
      {/* Компактная плавающая плашка, если таймер идёт в фоне */}
      {!open && (timerRunning || (timerLeft > 0 && timerLeft < timerDuration)) && (
        <div className="fixed bottom-20 md:bottom-5 left-4 z-50 bg-slate-900/95 text-white rounded-2xl shadow-xl border border-slate-700 px-3.5 py-2 flex items-center gap-2.5 animate-pop">
          <span
            className={`font-mono text-base font-black tabular-nums ${
              timerLeft <= 15 ? 'text-rose-400 animate-pulse' : 'text-emerald-400'
            }`}
          >
            ⏱️ {formatMmSs(timerLeft)}
          </span>
          <button
            type="button"
            onClick={() => setTimerRunning((r) => !r)}
            className="px-2 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-[11px] font-extrabold"
          >
            {timerRunning ? 'Пауза' : 'Старт'}
          </button>
          <button
            type="button"
            onClick={() => setPresetTimer(timerDuration)}
            className="px-2 py-1 rounded-lg bg-white/10 hover:bg-rose-500/40 text-[11px] font-bold"
            title="Сбросить таймер"
          >
            ✕
          </button>
        </div>
      )}

      {open && (
        <div
          onClick={onClose}
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[90vh] bg-white rounded-3xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden animate-pop"
          >
            {/* Шапка */}
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                  🧰 Инструменты ведения урока
                </h2>
                <p className="text-[11px] text-slate-500 truncate max-w-md">
                  {activeTopicTitle || 'Текущий урок'}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-rose-50 hover:text-rose-700 text-slate-600 font-extrabold"
              >
                ✕
              </button>
            </div>

            {/* Переключатель 3 инструментов */}
            <div className="px-5 pt-3 flex items-center gap-1.5 border-b border-slate-100 pb-3">
              {[
                { id: 'timer', label: '⏱️ Таймер этапа' },
                { id: 'wheel', label: '🎡 Колесо фортуны' },
                { id: 'groups', label: '👥 Умные группы → ФО' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    playSound('click');
                    setTab(t.id as typeof tab);
                  }}
                  className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition ${
                    tab === t.id
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              {/* ВКЛАДКА 1: ТАЙМЕР */}
              {tab === 'timer' && (
                <div className="space-y-5 text-center">
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    {TIMER_PRESETS.map((p) => (
                      <button
                        key={p.sec}
                        type="button"
                        onClick={() => setPresetTimer(p.sec)}
                        className={`px-3.5 py-2 rounded-xl text-xs font-extrabold border transition ${
                          timerDuration === p.sec
                            ? 'bg-indigo-50 border-indigo-400 text-indigo-800'
                            : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-indigo-300'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => {
                        playSound('click');
                        setTimerDuration((d) => d + 30);
                        setTimerLeft((l) => l + 30);
                      }}
                      className="px-3 py-2 rounded-xl text-xs font-extrabold bg-emerald-50 border border-emerald-200 text-emerald-800"
                    >
                      +30 сек
                    </button>
                  </div>

                  <div className="py-4 space-y-3">
                    <div
                      className={`font-mono text-6xl sm:text-7xl font-black tabular-nums tracking-tight ${
                        timerLeft === 0
                          ? 'text-rose-600 animate-bounce'
                          : timerLeft <= 15 && timerRunning
                            ? 'text-rose-600 animate-pulse'
                            : 'text-slate-900'
                      }`}
                    >
                      {formatMmSs(timerLeft)}
                    </div>
                    <div className="max-w-md mx-auto h-3 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          timerPct > 30
                            ? 'bg-gradient-to-r from-indigo-500 to-emerald-500'
                            : 'bg-rose-500'
                        }`}
                        style={{ width: `${timerPct}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        playSound('click');
                        if (timerLeft === 0) setTimerLeft(timerDuration);
                        setTimerRunning((r) => !r);
                      }}
                      className={`btn-tactile px-7 py-3 rounded-2xl text-sm font-extrabold text-white ${
                        timerRunning
                          ? 'bg-amber-500 hover:bg-amber-600 border-amber-700'
                          : 'bg-emerald-600 hover:bg-emerald-700 border-emerald-800'
                      }`}
                    >
                      {timerRunning ? '⏸ Пауза' : '▶ Запустить'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPresetTimer(timerDuration)}
                      className="px-5 py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 text-xs sm:text-sm font-bold text-slate-700"
                    >
                      ↻ Сбросить
                    </button>
                  </div>

                  <p className="text-[11px] text-slate-400">
                    Можно закрыть окно — запущенный таймер останется в углу экрана поверх урока и доски.
                  </p>
                </div>
              )}

              {/* ВКЛАДКИ 2 И 3: ВЫБОР КЛАССА */}
              {(tab === 'wheel' || tab === 'groups') && (
                <div className="space-y-4">
                  {classrooms.length === 0 ? (
                    <div className="p-6 rounded-2xl bg-slate-50 border border-dashed border-slate-300 text-center text-xs text-slate-500">
                      Сначала создайте класс и добавьте учеников в разделе «Журнал и классы».
                    </div>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 p-3 rounded-2xl border border-slate-200">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-extrabold text-slate-600">Класс:</span>
                          <select
                            value={classroomId}
                            onChange={(e) => setClassroomId(e.target.value)}
                            className="px-3 py-1.5 bg-white border border-slate-200 rounded-xl font-extrabold text-indigo-700"
                          >
                            {classrooms.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name}
                              </option>
                            ))}
                          </select>
                        </div>
                        <span className="text-xs font-bold text-slate-500">
                          {loadingStudents
                            ? 'Загружаем список...'
                            : `Учеников: ${students.length}`}
                        </span>
                      </div>

                      {tab === 'wheel' && (
                        <div className="space-y-4 text-center">
                          <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 text-white shadow-md space-y-2">
                            <div className="text-xs font-bold uppercase tracking-wider text-white/80">
                              {spinning
                                ? '🎲 Выбираем ученика...'
                                : pickedStudent
                                  ? '🎯 К доске / ответу приглашается:'
                                  : 'Нажми «Крутить», чтобы выбрать ученика без повторов'}
                            </div>
                            <div className="text-2xl sm:text-4xl font-black min-h-[44px] flex items-center justify-center">
                              {wheelDisplay || '🎡 Готово к запуску'}
                            </div>
                            <div className="text-[11px] text-white/80">
                              Осталось в цикле: {remainingPool.length} из {students.length}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-center gap-2.5">
                            <button
                              type="button"
                              disabled={spinning || students.length === 0}
                              onClick={handleSpinWheel}
                              className="btn-tactile px-7 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 border-indigo-800 disabled:opacity-50 text-white text-sm font-extrabold"
                            >
                              {spinning ? 'Крутим...' : '🎡 Крутить колесо!'}
                            </button>
                            {calledIds.length > 0 && (
                              <button
                                type="button"
                                onClick={() => {
                                  playSound('click');
                                  setCalledIds([]);
                                  setPickedStudent(null);
                                }}
                                className="px-4 py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700"
                              >
                                ↻ Сбросить вызванных ({calledIds.length})
                              </button>
                            )}
                          </div>
                        </div>
                      )}

                      {tab === 'groups' && (
                        <div className="space-y-4">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span className="font-bold text-slate-600">Групп:</span>
                              {[2, 3, 4, 5, 6].map((cnt) => (
                                <button
                                  key={cnt}
                                  type="button"
                                  onClick={() => setGroupCount(cnt)}
                                  className={`w-8 h-8 rounded-xl font-extrabold border ${
                                    groupCount === cnt
                                      ? 'bg-indigo-600 text-white border-indigo-700'
                                      : 'bg-white text-slate-700 border-slate-200'
                                  }`}
                                >
                                  {cnt}
                                </button>
                              ))}
                            </div>

                            <div className="inline-flex p-1 bg-slate-100 rounded-xl text-xs">
                              <button
                                type="button"
                                onClick={() => setBalanceMode('balanced')}
                                className={`px-2.5 py-1 rounded-lg font-bold ${
                                  balanceMode === 'balanced'
                                    ? 'bg-emerald-600 text-white'
                                    : 'text-slate-600'
                                }`}
                              >
                                ⚖️ По балансу сил
                              </button>
                              <button
                                type="button"
                                onClick={() => setBalanceMode('random')}
                                className={`px-2.5 py-1 rounded-lg font-bold ${
                                  balanceMode === 'random'
                                    ? 'bg-indigo-600 text-white'
                                    : 'text-slate-600'
                                }`}
                              >
                                🎲 Случайно
                              </button>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              disabled={students.length < 2}
                              onClick={handleBuildGroups}
                              className="btn-tactile px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 border-indigo-800 disabled:opacity-50 text-white text-xs font-extrabold"
                            >
                              ✨ Разделить на {groupCount} группы
                            </button>

                            {groups.length > 0 && activeTopicId && (
                              <button
                                type="button"
                                disabled={savingGroups}
                                onClick={handleSyncGroupsToFo}
                                className="btn-tactile px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 border-emerald-800 disabled:opacity-50 text-white text-xs font-extrabold"
                              >
                                {savingGroups
                                  ? 'Сохраняем...'
                                  : '💾 Сохранить группы в ФО урока'}
                              </button>
                            )}
                          </div>

                          {groups.length > 0 && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                              {groups.map((members, idx) => (
                                <div
                                  key={idx}
                                  className={`p-3.5 rounded-2xl border-2 space-y-1.5 ${
                                    GROUP_STYLES[idx % GROUP_STYLES.length]
                                  }`}
                                >
                                  <div className="flex items-center justify-between text-xs font-extrabold">
                                    <span>Группа {idx + 1}</span>
                                    <span className="px-2 py-0.5 rounded-full bg-white/70 text-[10px]">
                                      {members.length} уч.
                                    </span>
                                  </div>
                                  <ul className="space-y-1 text-xs font-bold">
                                    {members.map((m) => (
                                      <li
                                        key={m.id}
                                        className="flex items-center justify-between gap-1 bg-white/75 px-2 py-1 rounded-lg"
                                      >
                                        <span className="truncate">{m.full_name}</span>
                                        {m.avgFo !== null && (
                                          <span className="text-[10px] font-mono text-slate-500 shrink-0">
                                            ФО {m.avgFo}
                                          </span>
                                        )}
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

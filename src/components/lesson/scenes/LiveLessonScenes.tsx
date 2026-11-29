'use client';

import { useMemo, useState } from 'react';
import { playSound } from '@/lib/audio/sound';
import type { Topic } from '@/types/db';

interface Props {
  topic: Topic;
  onCompleted?: () => void;
  onGoToPractice?: () => void;
}

type ScenePackId = 'natural' | 'equations' | 'fractions';

export function detectScenePack(topic: Topic): ScenePackId | null {
  const title = topic.title.toLowerCase();
  if (
    topic.order_index === 1 ||
    title.includes('натуральн') ||
    title.includes('нуль')
  ) {
    return 'natural';
  }
  if (title.includes('уравнен')) {
    return 'equations';
  }
  if (title.includes('дроб')) {
    return 'fractions';
  }
  return null;
}

/* =====================================================================
   ТЕМА 1 · СЦЕНА 1: ЖИВОЙ СЧЁТЧИК (Почему 0 — не натуральное)
   ===================================================================== */
function SceneNaturalCounter() {
  const [n, setN] = useState(3);
  const [showInf, setShowInf] = useState(false);

  const isNatural = n >= 1;

  function update(next: number) {
    playSound('click');
    setShowInf(false);
    setN(Math.max(0, Math.min(10, next)));
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-extrabold uppercase tracking-wide text-indigo-600">
          Покрути счётчик
        </span>
        <span
          className={`px-2.5 py-1 rounded-full text-xs font-extrabold transition ${
            showInf
              ? 'bg-violet-600 text-white'
              : isNatural
                ? 'bg-emerald-500 text-white'
                : 'bg-amber-500 text-white'
          }`}
        >
          {showInf
            ? '∞ Без конца'
            : isNatural
              ? '✓ Натуральное'
              : '✕ Не натуральное'}
        </span>
      </div>

      {/* Визуальная сцена с предметами */}
      <div
        className={`min-h-[124px] rounded-2xl border-2 p-4 flex flex-col items-center justify-center gap-3 transition-all ${
          showInf
            ? 'bg-violet-50/70 border-violet-300'
            : isNatural
              ? 'bg-emerald-50/60 border-emerald-200'
              : 'bg-amber-50/70 border-amber-300'
        }`}
      >
        {showInf ? (
          <div className="text-center space-y-1 animate-pop">
            <div className="font-mono text-2xl sm:text-3xl font-extrabold text-violet-700">
              1, 2, 3, … 999 999, … +1
            </div>
            <div className="text-xs font-bold text-violet-700">
              Самого большого натурального числа не существует
            </div>
          </div>
        ) : n === 0 ? (
          <div className="text-center space-y-1 animate-pop">
            <div className="text-4xl font-black text-amber-600">0</div>
            <div className="text-xs sm:text-sm font-extrabold text-amber-800">
              Пусто — считать нечего, поэтому 0 не натуральное
            </div>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {Array.from({ length: n }, (_, i) => (
                <div
                  key={i}
                  className="w-10 h-10 rounded-2xl bg-white border-2 border-emerald-300 shadow-xs flex flex-col items-center justify-center animate-pop"
                >
                  <span className="text-base leading-none">🌱</span>
                  <span className="text-[9px] font-extrabold text-emerald-700 leading-none mt-0.5">
                    {i + 1}
                  </span>
                </div>
              ))}
            </div>
            <div className="text-xs font-bold text-emerald-800">
              Считаем предметы с <strong>1</strong> — это натуральные числа
            </div>
          </>
        )}
      </div>

      {/* Тактильное управление */}
      <div className="flex items-center justify-center gap-2">
        <button
          type="button"
          onClick={() => update(n - 1)}
          disabled={n === 0 && !showInf}
          className="btn-tactile w-12 h-11 rounded-2xl bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-900 text-xl font-black disabled:opacity-35"
        >
          −
        </button>

        <div className="min-w-[84px] h-11 px-4 rounded-2xl bg-slate-900 text-white font-mono text-2xl font-black flex items-center justify-center tabular-nums">
          {showInf ? '∞' : n}
        </div>

        <button
          type="button"
          onClick={() => update(n + 1)}
          disabled={n === 10 && !showInf}
          className="btn-tactile w-12 h-11 rounded-2xl bg-indigo-600 hover:bg-indigo-700 border-indigo-800 text-white text-xl font-black disabled:opacity-35"
        >
          +
        </button>

        <button
          type="button"
          onClick={() => update(0)}
          className={`h-11 px-3 rounded-2xl border-2 text-xs font-extrabold transition ${
            n === 0 && !showInf
              ? 'bg-amber-500 border-amber-600 text-white'
              : 'bg-white border-slate-200 text-slate-700 hover:border-amber-400'
          }`}
        >
          Поставить 0
        </button>

        <button
          type="button"
          onClick={() => {
            playSound('click');
            setShowInf((v) => !v);
          }}
          className={`h-11 px-3 rounded-2xl border-2 text-xs font-extrabold transition ${
            showInf
              ? 'bg-violet-600 border-violet-700 text-white'
              : 'bg-white border-slate-200 text-slate-700 hover:border-violet-400'
          }`}
        >
          ∞
        </button>
      </div>
    </div>
  );
}

/* =====================================================================
   ТЕМА 1 · СЦЕНА 2: 128 САЖЕНЦЕВ «ЖАСЫЛ АЙМАҚ» (Делим на 2 ряда)
   ===================================================================== */
const SEEDLING_PRESETS = [128, 127, 14, 9];

function SceneEvenSplit() {
  const [total, setTotal] = useState(128);
  const [split, setSplit] = useState(false);

  const isEven = total % 2 === 0;
  const half = Math.floor(total / 2);
  const lastDigit = total % 10;

  // Схематичные блоки (десятки и единицы), чтобы 128 читалось наглядно
  const visualBundles = useMemo(() => {
    const tens = Math.floor(half / 10);
    const ones = half % 10;
    return { tens, ones };
  }, [half]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold uppercase tracking-wide text-emerald-700">
          🌳 Акция «Жасыл аймақ» · Делим на 2 ряда
        </span>

        <div className="flex items-center gap-1">
          {SEEDLING_PRESETS.map((val) => (
            <button
              key={val}
              type="button"
              onClick={() => {
                playSound('click');
                setTotal(val);
                setSplit(false);
              }}
              className={`px-2.5 py-1 rounded-xl text-xs font-extrabold border transition tabular-nums ${
                total === val
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-indigo-400'
              }`}
            >
              {val}
            </button>
          ))}
        </div>
      </div>

      {/* Визуальная площадка */}
      <div className="min-h-[146px] rounded-2xl bg-slate-50 border-2 border-slate-200 p-3.5 flex flex-col justify-center gap-3">
        {!split ? (
          <div className="text-center space-y-2 animate-pop">
            <div className="inline-flex items-baseline gap-1 font-mono text-4xl font-black text-slate-900">
              <span>{Math.floor(total / 10) || ''}</span>
              <span className="px-1.5 rounded-xl bg-indigo-100 text-indigo-700">
                {lastDigit}
              </span>
              <span className="text-base font-sans font-bold text-slate-500 ml-1">
                саженцев
              </span>
            </div>
            <div className="text-xs font-semibold text-slate-500">
              Нажми кнопку ниже — посмотрим, разделятся ли ровно на 2 ряда
            </div>
          </div>
        ) : (
          <div className="space-y-2.5 animate-pop">
            {[1, 2].map((rowNum) => (
              <div
                key={rowNum}
                className="flex items-center gap-2 p-2 rounded-xl bg-white border border-emerald-200"
              >
                <span className="text-[11px] font-extrabold text-slate-500 shrink-0 w-12">
                  Ряд {rowNum}
                </span>
                <div className="flex flex-wrap items-center gap-1 flex-1">
                  {Array.from({ length: visualBundles.tens }, (_, i) => (
                    <span
                      key={`t-${i}`}
                      className="px-2 py-0.5 rounded-lg bg-emerald-600 text-white text-[11px] font-extrabold tabular-nums"
                    >
                      10🌱
                    </span>
                  ))}
                  {Array.from({ length: visualBundles.ones }, (_, i) => (
                    <span
                      key={`o-${i}`}
                      className="w-6 h-6 rounded-lg bg-emerald-100 border border-emerald-300 text-xs flex items-center justify-center"
                    >
                      🌱
                    </span>
                  ))}
                </div>
                <span className="font-mono text-sm font-black text-emerald-700 tabular-nums shrink-0">
                  {half}
                </span>
              </div>
            ))}

            {!isEven && (
              <div className="flex items-center justify-center gap-2 py-1.5 px-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-extrabold text-rose-700">
                <span>🌱 +1 лишний саженец остался без пары!</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Кнопка действия + короткое правило */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            playSound(split ? 'click' : isEven ? 'success' : 'click');
            setSplit((v) => !v);
          }}
          className={`btn-tactile px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-extrabold ${
            split
              ? 'bg-slate-800 border-slate-950 text-white'
              : 'bg-emerald-600 hover:bg-emerald-700 border-emerald-800 text-white'
          }`}
        >
          {split ? '↺ Собрать обратно' : '⚡ Разделить на 2 ряда'}
        </button>

        {split && (
          <div
            className={`px-3 py-1.5 rounded-xl text-xs font-extrabold ${
              isEven
                ? 'bg-emerald-100 text-emerald-900'
                : 'bg-rose-100 text-rose-900'
            }`}
          >
            {isEven
              ? `Оканчивается на ${lastDigit} → чётное (${half} + ${half})`
              : `Оканчивается на ${lastDigit} → нечётное`}
          </div>
        )}
      </div>
    </div>
  );
}

/* =====================================================================
   ТЕМА 1 · СЦЕНА 3: КОНСТРУКТОР РАЗРЯДОВ (Роль нуля внутри числа)
   ===================================================================== */
function ScenePlaceValue() {
  const [hundreds, setHundreds] = useState(3);
  const [tens, setTens] = useState(0);
  const [ones, setOnes] = useState(5);

  const fullNumber = hundreds * 100 + tens * 10 + ones;
  const hasZeroInside = hundreds > 0 && tens === 0;

  function stepDigit(
    val: number,
    delta: number,
    setter: (v: number) => void,
    min = 0
  ) {
    playSound('click');
    const next = val + delta;
    if (next < min) setter(9);
    else if (next > 9) setter(min);
    else setter(next);
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-extrabold uppercase tracking-wide text-indigo-600">
          Зачем нужен 0 внутри числа?
        </span>
        <span className="font-mono text-lg font-black text-slate-900 tabular-nums">
          = {fullNumber}
        </span>
      </div>

      <div className="grid grid-cols-3 gap-2.5">
        {(
          [
            {
              label: 'Сотни',
              val: hundreds,
              color: 'border-indigo-300 bg-indigo-50/70 text-indigo-800',
              pill: '100',
              onChange: (d: number) => stepDigit(hundreds, d, setHundreds, 1),
            },
            {
              label: 'Десятки',
              val: tens,
              color:
                tens === 0
                  ? 'border-amber-400 bg-amber-50 text-amber-800'
                  : 'border-sky-300 bg-sky-50/70 text-sky-800',
              pill: '10',
              onChange: (d: number) => stepDigit(tens, d, setTens, 0),
            },
            {
              label: 'Единицы',
              val: ones,
              color: 'border-emerald-300 bg-emerald-50/70 text-emerald-800',
              pill: '1',
              onChange: (d: number) => stepDigit(ones, d, setOnes, 0),
            },
          ] as const
        ).map((col) => (
          <div
            key={col.label}
            className={`rounded-2xl border-2 p-2.5 flex flex-col items-center gap-2 transition ${col.color}`}
          >
            <span className="text-[11px] font-extrabold uppercase opacity-80">
              {col.label}
            </span>
            <button
              type="button"
              onClick={() => col.onChange(1)}
              className="w-full py-1 rounded-xl bg-white/80 hover:bg-white text-xs font-black border border-black/10"
            >
              ▲
            </button>
            <div className="font-mono text-3xl sm:text-4xl font-black leading-none tabular-nums">
              {col.val}
            </div>
            <button
              type="button"
              onClick={() => col.onChange(-1)}
              className="w-full py-1 rounded-xl bg-white/80 hover:bg-white text-xs font-black border border-black/10"
            >
              ▼
            </button>
            <div className="text-[10px] font-extrabold opacity-75 tabular-nums">
              {col.val} × {col.pill}
            </div>
          </div>
        ))}
      </div>

      <div
        className={`px-3.5 py-2.5 rounded-2xl text-xs font-bold border transition ${
          hasZeroInside
            ? 'bg-amber-50 border-amber-300 text-amber-900'
            : 'bg-slate-50 border-slate-200 text-slate-700'
        }`}
      >
        {hasZeroInside ? (
          <>
            🛡️ <strong>Ноль держит пустой разряд десятков!</strong> Убери его — и{' '}
            <span className="font-mono font-extrabold">{fullNumber}</span> превратится в{' '}
            <span className="font-mono font-extrabold">
              {hundreds}
              {ones}
            </span>
            .
          </>
        ) : (
          <>
            Попробуй опустить <strong>Десятки</strong> до <strong>0</strong> и посмотри, как
            ноль удерживает сотни на своём месте.
          </>
        )}
      </div>
    </div>
  );
}

/* =====================================================================
   ТЕМА 1 · СЦЕНА 4: БЛИЦ-СОРТИРОВКА В 1 ТАП
   ===================================================================== */
const BLITZ_CARDS = [
  { label: '0', natural: false, note: '0 — не натуральное' },
  { label: '1', natural: true, note: '1 — самое маленькое натуральное' },
  { label: '128', natural: true, note: '128 — натуральное и чётное' },
  { label: '3,5', natural: false, note: '3,5 — дробь, не натуральное' },
];

function SceneQuickSort({ onAllCorrect }: { onAllCorrect: () => void }) {
  const [idx, setIdx] = useState(0);
  const [wrongMsg, setWrongMsg] = useState('');
  const [done, setDone] = useState(false);

  const card = BLITZ_CARDS[idx];

  function answer(choiceNatural: boolean) {
    if (done) return;
    if (choiceNatural === card.natural) {
      setWrongMsg('');
      if (idx + 1 >= BLITZ_CARDS.length) {
        playSound('celebrate');
        setDone(true);
        onAllCorrect();
      } else {
        playSound('success');
        setIdx((i) => i + 1);
      }
    } else {
      playSound('click');
      setWrongMsg(`Подумай ещё: ${card.note}`);
    }
  }

  if (done) {
    return (
      <div className="py-6 text-center space-y-2 animate-pop">
        <div className="text-4xl">⭐</div>
        <div className="text-base sm:text-lg font-extrabold text-emerald-700">
          Тема схвачена на 100%!
        </div>
        <div className="text-xs font-semibold text-slate-500">
          Звезда за шаг «Понять» зажглась — пора в тренажёр
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 text-center">
      <div className="flex items-center justify-between text-xs font-extrabold text-slate-500">
        <span>⚡ Быстрая проверка</span>
        <span className="tabular-nums">
          {idx + 1} / {BLITZ_CARDS.length}
        </span>
      </div>

      <div className="py-5 rounded-2xl bg-slate-50 border-2 border-slate-200 animate-pop" key={card.label}>
        <div className="font-mono text-5xl font-black text-slate-900">
          {card.label}
        </div>
        <div className="text-xs font-bold text-slate-500 mt-1">
          Это натуральное число?
        </div>
      </div>

      {wrongMsg && (
        <div className="px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700 animate-pop">
          {wrongMsg}
        </div>
      )}

      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => answer(true)}
          className="btn-tactile py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 border-emerald-800 text-white text-sm font-extrabold"
        >
          ✓ Да, натуральное
        </button>
        <button
          type="button"
          onClick={() => answer(false)}
          className="btn-tactile py-3 rounded-2xl bg-amber-500 hover:bg-amber-600 border-amber-700 text-white text-sm font-extrabold"
        >
          ✕ Нет
        </button>
      </div>
    </div>
  );
}

/* =====================================================================
   БОНУС-СЦЕНА: ЖИВЫЕ ВЕСЫ ДЛЯ УРАВНЕНИЙ (масштабируемость движка)
   ===================================================================== */
function SceneEquationBalance({ onSolved }: { onSolved: () => void }) {
  const [removedLeft, setRemovedLeft] = useState(0);
  const [removedRight, setRemovedRight] = useState(0);

  const leftWeight = 5 - removedLeft; // x + leftWeight (x = 4)
  const rightWeight = 9 - removedRight;
  const tilt = Math.max(-14, Math.min(14, (rightWeight - (4 + leftWeight)) * 4));
  const solved = leftWeight === 0 && rightWeight === 4;

  function step(side: 'L' | 'R') {
    playSound('click');
    if (side === 'L' && removedLeft < 5) {
      const nextL = removedLeft + 1;
      setRemovedLeft(nextL);
      if (nextL === 5 && removedRight === 5) {
        playSound('celebrate');
        onSolved();
      }
    }
    if (side === 'R' && removedRight < 9) {
      const nextR = removedRight + 1;
      setRemovedRight(nextR);
      if (removedLeft === 5 && nextR === 5) {
        playSound('celebrate');
        onSolved();
      }
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs font-extrabold">
        <span className="text-indigo-600">⚖️ Уравнение как весы: x + 5 = 9</span>
        <span className={tilt === 0 ? 'text-emerald-600' : 'text-rose-600'}>
          {solved ? '✓ x = 4!' : tilt === 0 ? 'Равновесие' : 'Перекос!'}
        </span>
      </div>

      <div className="h-36 rounded-2xl bg-slate-50 border-2 border-slate-200 flex flex-col items-center justify-center overflow-hidden relative">
        <div
          style={{ transform: `rotate(${tilt}deg)` }}
          className="w-64 sm:w-80 transition-transform duration-300 flex items-end justify-between border-b-4 border-slate-700 pb-1 px-2"
        >
          <div className="flex items-center gap-1.5">
            <span className="px-2.5 py-1.5 rounded-xl bg-indigo-600 text-white font-mono text-sm font-black">
              x
            </span>
            {leftWeight > 0 && (
              <span className="px-2 py-1 rounded-xl bg-amber-400 text-slate-950 font-mono text-xs font-black">
                +{leftWeight}
              </span>
            )}
          </div>
          <span className="px-2.5 py-1.5 rounded-xl bg-emerald-600 text-white font-mono text-sm font-black">
            {rightWeight}
          </span>
        </div>
        <div className="w-0 h-0 border-l-[14px] border-r-[14px] border-b-[20px] border-l-transparent border-r-transparent border-b-slate-700" />
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={() => step('L')}
          disabled={removedLeft >= 5}
          className="btn-tactile px-3.5 py-2 rounded-xl bg-amber-500 border-amber-700 text-white text-xs font-extrabold disabled:opacity-35"
        >
          −1 слева
        </button>
        <button
          type="button"
          onClick={() => step('R')}
          disabled={removedRight >= 9}
          className="btn-tactile px-3.5 py-2 rounded-xl bg-emerald-600 border-emerald-800 text-white text-xs font-extrabold disabled:opacity-35"
        >
          −1 справа
        </button>
        <button
          type="button"
          onClick={() => {
            setRemovedLeft(0);
            setRemovedRight(0);
          }}
          className="px-3 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold"
        >
          ↺ Сброс
        </button>
      </div>
    </div>
  );
}

/* =====================================================================
   БОНУС-СЦЕНА: ЖИВАЯ ПОЛОСКА ДРОБЕЙ
   ===================================================================== */
function SceneFractionBar() {
  const [den, setDen] = useState(4);
  const [num, setNum] = useState(3);

  function setSafeDen(next: number) {
    playSound('click');
    setDen(next);
    if (num > next) setNum(next);
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-extrabold uppercase text-indigo-600">
          🍕 Потяни части дроби
        </span>
        <span className="font-mono text-xl font-black text-indigo-700">
          {num}/{den}
        </span>
      </div>

      <div className="grid gap-1.5 p-3 rounded-2xl bg-slate-50 border-2 border-slate-200" style={{ gridTemplateColumns: `repeat(${den}, minmax(0, 1fr))` }}>
        {Array.from({ length: den }, (_, i) => {
          const filled = i < num;
          return (
            <button
              key={i}
              type="button"
              onClick={() => {
                playSound('click');
                setNum(i + 1 === num ? i : i + 1);
              }}
              className={`h-14 rounded-xl border-2 font-mono text-xs font-extrabold transition ${
                filled
                  ? 'bg-indigo-600 border-indigo-700 text-white scale-[1.02]'
                  : 'bg-white border-slate-300 text-slate-400 hover:border-indigo-400'
              }`}
            >
              1/{den}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
        <span className="text-slate-600">
          Взяли <strong>{num}</strong> из <strong>{den}</strong> равных долей
        </span>
        <div className="flex items-center gap-1">
          {[2, 3, 4, 5, 6, 8].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setSafeDen(d)}
              className={`w-8 h-8 rounded-lg font-mono text-xs font-extrabold border ${
                den === d
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200'
              }`}
            >
              {d}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/* =====================================================================
   ГЛАВНЫЙ ПЛЕЕР ЖИВЫХ СЦЕН
   ===================================================================== */
export default function LiveLessonScenes({
  topic,
  onCompleted,
  onGoToPractice,
}: Props) {
  const pack = detectScenePack(topic);
  const [step, setStep] = useState(0);
  const [completed, setCompleted] = useState(false);

  if (!pack) return null;

  const naturalSteps = [
    { id: 'counter', title: '1. Что такое натуральные' },
    { id: 'even', title: '2. 128 саженцев · Чётность' },
    { id: 'place', title: '3. Зачем нужен 0' },
    { id: 'blitz', title: '4. Блиц в 1 тап' },
  ];

  const totalSteps = pack === 'natural' ? naturalSteps.length : 1;
  const safeStep = Math.min(step, totalSteps - 1);

  function markComplete() {
    if (!completed) {
      setCompleted(true);
      onCompleted?.();
    }
  }

  return (
    <div className="bg-white rounded-3xl border-2 border-indigo-100 shadow-xs p-4 sm:p-5 space-y-4">
      {/* Компактная полоска шагов (без громоздких заголовков) */}
      {pack === 'natural' && (
        <div className="flex items-center gap-1.5">
          {naturalSteps.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                playSound('click');
                setStep(idx);
              }}
              className={`flex-1 h-2.5 rounded-full transition-all ${
                idx === safeStep
                  ? 'bg-indigo-600'
                  : idx < safeStep
                    ? 'bg-emerald-400'
                    : 'bg-slate-200 hover:bg-slate-300'
              }`}
              title={s.title}
            />
          ))}
        </div>
      )}

      {/* Активная живая сцена */}
      <div>
        {pack === 'natural' && safeStep === 0 && <SceneNaturalCounter />}
        {pack === 'natural' && safeStep === 1 && <SceneEvenSplit />}
        {pack === 'natural' && safeStep === 2 && <ScenePlaceValue />}
        {pack === 'natural' && safeStep === 3 && (
          <SceneQuickSort onAllCorrect={markComplete} />
        )}
        {pack === 'equations' && (
          <SceneEquationBalance onSolved={markComplete} />
        )}
        {pack === 'fractions' && <SceneFractionBar />}
      </div>

      {/* Компактная навигация внизу карточки */}
      <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
        {pack === 'natural' ? (
          <>
            <button
              type="button"
              disabled={safeStep === 0}
              onClick={() => {
                playSound('click');
                setStep((s) => Math.max(0, s - 1));
              }}
              className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-extrabold disabled:opacity-35 transition"
            >
              ← Назад
            </button>

            <span className="text-[11px] font-bold text-slate-400 truncate">
              {naturalSteps[safeStep].title}
            </span>

            {safeStep < totalSteps - 1 ? (
              <button
                type="button"
                onClick={() => {
                  playSound('click');
                  setStep((s) => Math.min(totalSteps - 1, s + 1));
                }}
                className="btn-tactile px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 border-indigo-800 text-white text-xs font-extrabold"
              >
                Дальше →
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  markComplete();
                  onGoToPractice?.();
                }}
                className="btn-tactile px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 border-emerald-800 text-white text-xs font-extrabold"
              >
                🎮 В тренажёр →
              </button>
            )}
          </>
        ) : (
          <div className="w-full flex justify-end">
            <button
              type="button"
              onClick={() => {
                markComplete();
                onGoToPractice?.();
              }}
              className="btn-tactile px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 border-emerald-800 text-white text-xs font-extrabold"
            >
              🎮 Потренироваться →
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
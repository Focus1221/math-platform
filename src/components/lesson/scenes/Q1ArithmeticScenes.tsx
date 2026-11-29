'use client';

import { useMemo, useState } from 'react';
import { playSound } from '@/lib/audio/sound';

/* =====================================================================
   ТЕМА 1: НАТУРАЛЬНЫЕ ЧИСЛА И НУЛЬ
   ===================================================================== */
export function SceneNaturalCounter() {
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

      <div
        className={`min-h-[124px] rounded-2xl border-2 p-4 flex flex-col items-center justify-center gap-3 transition-all ${
          showInf
            ? 'bg-violet-50/70 border-violet-300'
            : isNatural
              ? 'bg-emerald-50/70 border-emerald-200'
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

      <div className="flex flex-wrap items-center justify-center gap-2">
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

const SEEDLING_PRESETS = [128, 127, 14, 9];

export function SceneEvenSplit() {
  const [total, setTotal] = useState(128);
  const [split, setSplit] = useState(false);

  const isEven = total % 2 === 0;
  const half = Math.floor(total / 2);
  const lastDigit = total % 10;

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

export function ScenePlaceValue() {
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
   ТЕМА 2: КООРДИНАТНЫЙ ЛУЧ, СРАВНЕНИЕ И ДВОЙНОЕ НЕРАВЕНСТВО
   ===================================================================== */
const RAY_TICKS = Array.from({ length: 11 }, (_, i) => i);

export function SceneCoordRayPoint() {
  const [pos, setPos] = useState(4);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold uppercase tracking-wide text-indigo-600">
          📏 Нажми на любую отметку луча
        </span>
        <span className="px-3 py-1 rounded-full bg-indigo-600 text-white font-mono text-xs font-extrabold">
          A({pos})
        </span>
      </div>

      <div className="rounded-2xl bg-slate-50 border-2 border-slate-200 p-3 sm:p-4 overflow-x-auto">
        <svg viewBox="0 0 600 112" className="w-full min-w-[420px] h-auto select-none">
          {Array.from({ length: pos }, (_, i) => {
            const x1 = 36 + i * 50;
            const x2 = 36 + (i + 1) * 50;
            const mid = (x1 + x2) / 2;
            return (
              <path
                key={i}
                d={`M ${x1} 54 Q ${mid} 24 ${x2} 54`}
                fill="none"
                stroke="#6366F1"
                strokeWidth={2.5}
                strokeDasharray="4 3"
              />
            );
          })}

          <g className="text-slate-700">
            <line
              x1={36}
              y1={62}
              x2={570}
              y2={62}
              stroke="currentColor"
              strokeWidth={3}
              strokeLinecap="round"
            />
            <polygon points="582,62 567,54 567,70" fill="currentColor" />
          </g>

          {RAY_TICKS.map((n) => {
            const x = 36 + n * 50;
            const isSel = n === pos;
            return (
              <g
                key={n}
                onClick={() => {
                  playSound('click');
                  setPos(n);
                }}
                className="cursor-pointer"
              >
                <line
                  x1={x}
                  y1={53}
                  x2={x}
                  y2={71}
                  className="text-slate-500"
                  stroke="currentColor"
                  strokeWidth={n === 0 ? 3 : 2}
                />
                <circle
                  cx={x}
                  cy={62}
                  r={isSel ? 11 : 16}
                  fill={isSel ? '#6366F1' : 'transparent'}
                  className="hover:fill-indigo-400/30 transition"
                />
                {isSel && <circle cx={x} cy={62} r={4.5} fill="#FFFFFF" />}
                {isSel && (
                  <text
                    x={x}
                    y={24}
                    textAnchor="middle"
                    fontSize={13}
                    fontWeight={800}
                    fill="#6366F1"
                  >
                    A({n})
                  </text>
                )}
                <text
                  x={x}
                  y={96}
                  textAnchor="middle"
                  fontSize={13}
                  fontWeight={isSel ? 800 : 600}
                  className={isSel ? undefined : 'text-slate-700'}
                  fill={isSel ? '#6366F1' : 'currentColor'}
                >
                  {n}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="px-3.5 py-2.5 rounded-2xl bg-indigo-50/70 border border-indigo-200 text-xs font-bold text-indigo-900">
        {pos === 0 ? (
          <>
            Точка <strong>O(0)</strong> — начало луча. От неё откладываются равные шаги (единичные отрезки).
          </>
        ) : (
          <>
            Координата <strong>{pos}</strong> показывает, что до точки <strong>A({pos})</strong> ровно{' '}
            <strong>{pos}</strong> единичных отрезков от нуля.
          </>
        )}
      </div>
    </div>
  );
}

export function SceneCoordCompare() {
  const [a, setA] = useState(3);
  const [b, setB] = useState(7);

  const sign = a < b ? '<' : a > b ? '>' : '=';

  function move(which: 'a' | 'b', delta: number) {
    playSound('click');
    if (which === 'a') setA((v) => Math.max(0, Math.min(10, v + delta)));
    else setB((v) => Math.max(0, Math.min(10, v + delta)));
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold uppercase tracking-wide text-emerald-700">
          ↔ Подвигай точки A и B
        </span>
        <span className="px-3 py-1 rounded-full bg-slate-900 text-white font-mono text-sm font-black tabular-nums">
          {a} {sign} {b}
        </span>
      </div>

      <div className="rounded-2xl bg-slate-50 border-2 border-slate-200 p-3 sm:p-4 overflow-x-auto">
        <svg viewBox="0 0 600 108" className="w-full min-w-[420px] h-auto select-none">
          <g className="text-slate-700">
            <line
              x1={36}
              y1={62}
              x2={570}
              y2={62}
              stroke="currentColor"
              strokeWidth={3}
              strokeLinecap="round"
            />
            <polygon points="582,62 567,54 567,70" fill="currentColor" />
          </g>

          {RAY_TICKS.map((n) => {
            const x = 36 + n * 50;
            const hasA = n === a;
            const hasB = n === b;
            return (
              <g key={n}>
                <line
                  x1={x}
                  y1={54}
                  x2={x}
                  y2={70}
                  className="text-slate-500"
                  stroke="currentColor"
                  strokeWidth={2}
                />
                {hasA && (
                  <g>
                    <circle cx={x} cy={62} r={10} fill="#6366F1" stroke="#FFFFFF" strokeWidth={2.5} />
                    <text x={x} y={hasB ? 22 : 34} textAnchor="middle" fontSize={13} fontWeight={800} fill="#6366F1">
                      A({a})
                    </text>
                  </g>
                )}
                {hasB && (
                  <g>
                    <circle
                      cx={x}
                      cy={62}
                      r={hasA ? 6 : 10}
                      fill="#10B981"
                      stroke="#FFFFFF"
                      strokeWidth={2}
                    />
                    <text x={x} y={40} textAnchor="middle" fontSize={13} fontWeight={800} fill="#10B981">
                      B({b})
                    </text>
                  </g>
                )}
                <text
                  x={x}
                  y={94}
                  textAnchor="middle"
                  fontSize={12}
                  fontWeight={700}
                  className="text-slate-600"
                  fill="currentColor"
                >
                  {n}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-2xl bg-indigo-50/70 border border-indigo-200">
          <span className="text-xs font-extrabold text-indigo-700 mr-1">A({a})</span>
          <button
            type="button"
            disabled={a === 0}
            onClick={() => move('a', -1)}
            className="w-8 h-8 rounded-xl bg-white border border-indigo-200 font-black text-indigo-700 disabled:opacity-35"
          >
            ←
          </button>
          <button
            type="button"
            disabled={a === 10}
            onClick={() => move('a', 1)}
            className="w-8 h-8 rounded-xl bg-white border border-indigo-200 font-black text-indigo-700 disabled:opacity-35"
          >
            →
          </button>
        </div>

        <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-2xl bg-emerald-50/70 border border-emerald-200">
          <span className="text-xs font-extrabold text-emerald-700 mr-1">B({b})</span>
          <button
            type="button"
            disabled={b === 0}
            onClick={() => move('b', -1)}
            className="w-8 h-8 rounded-xl bg-white border border-emerald-200 font-black text-emerald-700 disabled:opacity-35"
          >
            ←
          </button>
          <button
            type="button"
            disabled={b === 10}
            onClick={() => move('b', 1)}
            className="w-8 h-8 rounded-xl bg-white border border-emerald-200 font-black text-emerald-700 disabled:opacity-35"
          >
            →
          </button>
        </div>
      </div>

      <div className="px-3.5 py-2.5 rounded-2xl bg-emerald-50/70 border border-emerald-200 text-xs font-bold text-emerald-900 text-center">
        {a === b ? (
          <>Точки совпали — числа равны: <strong>{a} = {b}</strong></>
        ) : (
          <>
            Точка <strong>{a > b ? `A(${a})` : `B(${b})`}</strong> стоит правее на луче →{' '}
            <strong>{Math.max(a, b)} &gt; {Math.min(a, b)}</strong>
          </>
        )}
      </div>
    </div>
  );
}

export function SceneDoubleInequality({ onSolved }: { onSolved: () => void }) {
  const minVal = 3;
  const maxVal = 8;
  const expected = [4, 5, 6, 7];

  const [picked, setPicked] = useState<number[]>([]);
  const [status, setStatus] = useState<'idle' | 'ok' | 'wrong'>('idle');

  function toggle(n: number) {
    playSound('click');
    setStatus('idle');
    setPicked((prev) =>
      prev.includes(n) ? prev.filter((x) => x !== n) : [...prev, n]
    );
  }

  function check() {
    const sorted = [...picked].sort((x, y) => x - y);
    const ok =
      sorted.length === expected.length &&
      sorted.every((v, i) => v === expected[i]);

    if (ok) {
      playSound('celebrate');
      setStatus('ok');
      onSolved();
    } else {
      playSound('error');
      setStatus('wrong');
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold uppercase tracking-wide text-violet-700">
          🎯 Отметь все натуральные решения
        </span>
        <span className="px-3 py-1 rounded-full bg-violet-600 text-white font-mono text-sm font-black">
          {minVal} &lt; x &lt; {maxVal}
        </span>
      </div>

      <div className="rounded-2xl bg-slate-50 border-2 border-slate-200 p-3 sm:p-4 overflow-x-auto">
        <svg viewBox="0 0 600 108" className="w-full min-w-[420px] h-auto select-none">
          <rect
            x={36 + minVal * 50}
            y={54}
            width={(maxVal - minVal) * 50}
            height={16}
            rx={8}
            fill="rgba(139, 92, 246, 0.25)"
          />

          <g className="text-slate-700">
            <line
              x1={36}
              y1={62}
              x2={570}
              y2={62}
              stroke="currentColor"
              strokeWidth={3}
              strokeLinecap="round"
            />
            <polygon points="582,62 567,54 567,70" fill="currentColor" />
          </g>

          {RAY_TICKS.map((n) => {
            const x = 36 + n * 50;
            const isSel = picked.includes(n);
            const isBoundary = n === minVal || n === maxVal;
            return (
              <g key={n} onClick={() => toggle(n)} className="cursor-pointer">
                <line
                  x1={x}
                  y1={53}
                  x2={x}
                  y2={71}
                  className="text-slate-500"
                  stroke="currentColor"
                  strokeWidth={2}
                />
                {isBoundary && !isSel && (
                  <circle
                    cx={x}
                    cy={62}
                    r={8}
                    fill="#FFFFFF"
                    stroke="#F59E0B"
                    strokeWidth={2.5}
                    strokeDasharray="3 2"
                  />
                )}
                <circle
                  cx={x}
                  cy={62}
                  r={isSel ? 11 : 16}
                  fill={isSel ? '#7C3AED' : 'transparent'}
                  className="hover:fill-violet-400/30 transition"
                />
                {isSel && <circle cx={x} cy={62} r={4.5} fill="#FFFFFF" />}
                <text
                  x={x}
                  y={94}
                  textAnchor="middle"
                  fontSize={13}
                  fontWeight={isSel ? 800 : 600}
                  className={isSel ? undefined : 'text-slate-700'}
                  fill={isSel ? '#7C3AED' : 'currentColor'}
                >
                  {n}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs font-bold">
          {status === 'ok' && (
            <span className="text-emerald-600">
              ⭐ Верно! Границы 3 и 8 не входят — подходят 4, 5, 6, 7.
            </span>
          )}
          {status === 'wrong' && (
            <span className="text-rose-600">
              Почти! Знак строгий (&lt;), поэтому сами границы 3 и 8 не выбираем.
            </span>
          )}
          {status === 'idle' && (
            <span className="text-slate-500">
              Кликни по точкам между 3 и 8 и нажми «Проверить».
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={check}
          className="btn-tactile px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 border-violet-800 text-white text-xs font-extrabold"
        >
          ✓ Проверить
        </button>
      </div>
    </div>
  );
}

/* =====================================================================
   ТЕМА 3: СВОЙСТВА АРИФМЕТИЧЕСКИХ ДЕЙСТВИЙ
   ===================================================================== */
const GROUP_PRESETS = [
  { id: 'add', op: '+', a: 37, b: 48, c: 13, pairVal: 50, total: 98, label: 'Сложение' },
  { id: 'mul', op: '·', a: 25, b: 19, c: 4, pairVal: 100, total: 1900, label: 'Умножение' },
];

export function SceneSmartGrouping() {
  const [presetIdx, setPresetIdx] = useState(0);
  const [grouped, setGrouped] = useState(false);

  const p = GROUP_PRESETS[presetIdx];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold uppercase tracking-wide text-indigo-600">
          ⚡ Переместительное и сочетательное свойства
        </span>
        <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200">
          {GROUP_PRESETS.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                playSound('click');
                setPresetIdx(idx);
                setGrouped(false);
              }}
              className={`px-2.5 py-1 rounded-lg text-xs font-extrabold transition ${
                presetIdx === idx ? 'bg-indigo-600 text-white' : 'text-slate-600'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="min-h-[140px] rounded-2xl bg-slate-50 border-2 border-slate-200 p-4 flex flex-col items-center justify-center gap-3">
        {!grouped ? (
          <div className="flex flex-wrap items-center justify-center gap-2 font-mono text-2xl sm:text-3xl font-black animate-pop">
            <span className="px-3.5 py-2 rounded-2xl bg-indigo-100 border-2 border-indigo-300 text-indigo-800">
              {p.a}
            </span>
            <span className="text-slate-400">{p.op}</span>
            <span className="px-3.5 py-2 rounded-2xl bg-white border-2 border-slate-300 text-slate-800">
              {p.b}
            </span>
            <span className="text-slate-400">{p.op}</span>
            <span className="px-3.5 py-2 rounded-2xl bg-indigo-100 border-2 border-indigo-300 text-indigo-800">
              {p.c}
            </span>
          </div>
        ) : (
          <div className="space-y-2.5 text-center animate-pop">
            <div className="flex flex-wrap items-center justify-center gap-2 font-mono text-xl sm:text-2xl font-black">
              <span className="px-3 py-1.5 rounded-2xl bg-emerald-100 border-2 border-emerald-400 text-emerald-900">
                ({p.a} {p.op} {p.c})
              </span>
              <span className="text-slate-400">{p.op}</span>
              <span className="px-3 py-1.5 rounded-2xl bg-white border-2 border-slate-300 text-slate-800">
                {p.b}
              </span>
              <span className="text-slate-400">=</span>
              <span className="px-3 py-1.5 rounded-2xl bg-emerald-600 text-white">
                {p.pairVal}
              </span>
              <span className="text-slate-400">{p.op}</span>
              <span className="text-slate-800">{p.b}</span>
              <span className="text-slate-400">=</span>
              <span className="px-3 py-1.5 rounded-2xl bg-indigo-600 text-white">
                {p.total}
              </span>
            </div>
            <div className="text-xs font-bold text-emerald-700">
              Круглое число <strong>{p.pairVal}</strong> делает счёт устным за 2 секунды!
            </div>
          </div>
        )}
      </div>

      <div className="flex justify-center">
        <button
          type="button"
          onClick={() => {
            playSound(grouped ? 'click' : 'success');
            setGrouped((v) => !v);
          }}
          className="btn-tactile px-5 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 border-indigo-800 text-white text-xs sm:text-sm font-extrabold"
        >
          {grouped ? '↺ Вернуть как было' : '✨ Сгруппировать удобную пару'}
        </button>
      </div>
    </div>
  );
}

export function SceneDistributiveGrid() {
  const [rows, setRows] = useState(3);
  const [leftCols, setLeftCols] = useState(4);
  const [rightCols, setRightCols] = useState(2);
  const [split, setSplit] = useState(true);

  const totalCols = leftCols + rightCols;
  const totalCells = rows * totalCols;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold uppercase tracking-wide text-emerald-700">
          🧱 Распределительный закон на плитках
        </span>
        <span className="px-3 py-1 rounded-full bg-slate-900 text-white font-mono text-xs sm:text-sm font-extrabold">
          {rows} · ({leftCols} + {rightCols}) = {rows}·{leftCols} + {rows}·{rightCols} = {totalCells}
        </span>
      </div>

      <div className="rounded-2xl bg-slate-50 border-2 border-slate-200 p-4 flex flex-col items-center gap-3 overflow-x-auto">
        <div
          className={`flex items-center transition-all duration-300 ${
            split ? 'gap-5' : 'gap-1'
          }`}
        >
          {/* Левый прямоугольник rows × leftCols */}
          <div className="flex flex-col items-center gap-1.5">
            <div
              className="grid gap-1"
              style={{ gridTemplateColumns: `repeat(${leftCols}, 26px)` }}
            >
              {Array.from({ length: rows * leftCols }, (_, i) => (
                <div
                  key={i}
                  className="w-[26px] h-[26px] rounded-md bg-indigo-500 border border-indigo-700 shadow-2xs"
                />
              ))}
            </div>
            {split && (
              <span className="text-xs font-extrabold text-indigo-700 font-mono">
                {rows}·{leftCols} = {rows * leftCols}
              </span>
            )}
          </div>

          {split && (
            <span className="text-xl font-black text-slate-400">+</span>
          )}

          {/* Правый прямоугольник rows × rightCols */}
          <div className="flex flex-col items-center gap-1.5">
            <div
              className="grid gap-1"
              style={{ gridTemplateColumns: `repeat(${rightCols}, 26px)` }}
            >
              {Array.from({ length: rows * rightCols }, (_, i) => (
                <div
                  key={i}
                  className="w-[26px] h-[26px] rounded-md bg-emerald-500 border border-emerald-700 shadow-2xs"
                />
              ))}
            </div>
            {split && (
              <span className="text-xs font-extrabold text-emerald-700 font-mono">
                {rows}·{rightCols} = {rows * rightCols}
              </span>
            )}
          </div>
        </div>

        {!split && (
          <div className="text-xs font-extrabold text-slate-700 font-mono">
            Один большой прямоугольник: {rows} × ({leftCols} + {rightCols}) = {rows} × {totalCols} = {totalCells} плиток
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs font-bold">
        <label className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
          <div className="flex justify-between">
            <span>Строк (a):</span>
            <span className="text-indigo-700 font-mono">{rows}</span>
          </div>
          <input
            type="range"
            min={2}
            max={5}
            value={rows}
            onChange={(e) => setRows(Number(e.target.value))}
            className="w-full accent-indigo-600"
          />
        </label>
        <label className="p-2.5 rounded-xl bg-indigo-50/60 border border-indigo-200 space-y-1">
          <div className="flex justify-between">
            <span>Синих (b):</span>
            <span className="text-indigo-700 font-mono">{leftCols}</span>
          </div>
          <input
            type="range"
            min={1}
            max={6}
            value={leftCols}
            onChange={(e) => setLeftCols(Number(e.target.value))}
            className="w-full accent-indigo-600"
          />
        </label>
        <label className="p-2.5 rounded-xl bg-emerald-50/60 border border-emerald-200 space-y-1">
          <div className="flex justify-between">
            <span>Зелёных (c):</span>
            <span className="text-emerald-700 font-mono">{rightCols}</span>
          </div>
          <input
            type="range"
            min={1}
            max={5}
            value={rightCols}
            onChange={(e) => setRightCols(Number(e.target.value))}
            className="w-full accent-emerald-600"
          />
        </label>
      </div>

      <div className="flex justify-center">
        <button
          type="button"
          onClick={() => {
            playSound('click');
            setSplit((v) => !v);
          }}
          className="btn-tactile px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 border-emerald-800 text-white text-xs font-extrabold"
        >
          {split ? '🧲 Соединить в один прямоугольник' : '✂️ Разрезать на 2 части'}
        </button>
      </div>
    </div>
  );
}

/* =====================================================================
   ТЕМА 4: БУКВЕННЫЕ ВЫРАЖЕНИЯ И УПРОЩЕНИЕ
   ===================================================================== */
const MACHINES = [
  { id: 'm1', label: '3x + 2', calc: (x: number) => 3 * x + 2, show: (x: number) => `3 · ${x} + 2` },
  { id: 'm2', label: '4x − 1', calc: (x: number) => 4 * x - 1, show: (x: number) => `4 · ${x} − 1` },
  { id: 'm3', label: '2(x + 3)', calc: (x: number) => 2 * (x + 3), show: (x: number) => `2 · (${x} + 3)` },
];

export function SceneExpressionMachine() {
  const [mIdx, setMIdx] = useState(0);
  const [x, setX] = useState(4);
  const m = MACHINES[mIdx];
  const result = m.calc(x);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold uppercase tracking-wide text-indigo-600">
          ⚙️ Машина выражений (подставь x)
        </span>
        <div className="flex gap-1">
          {MACHINES.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                playSound('click');
                setMIdx(idx);
              }}
              className={`px-2.5 py-1 rounded-xl text-xs font-mono font-extrabold border transition ${
                mIdx === idx
                  ? 'bg-indigo-600 text-white border-indigo-700'
                  : 'bg-white text-slate-700 border-slate-200'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-2xl bg-slate-50 border-2 border-slate-200 p-4 flex flex-col sm:flex-row items-center justify-around gap-3">
        <div className="px-4 py-3 rounded-2xl bg-indigo-100 border-2 border-indigo-300 text-center min-w-[96px]">
          <div className="text-[10px] font-extrabold uppercase text-indigo-600">Вход</div>
          <div className="font-mono text-2xl font-black text-indigo-900">x = {x}</div>
        </div>

        <span className="text-xl font-black text-slate-400">→</span>

        <div className="px-5 py-3 rounded-2xl bg-slate-900 text-white text-center space-y-0.5 shadow-sm">
          <div className="text-[10px] font-bold uppercase text-indigo-300">
            Формула: {m.label}
          </div>
          <div className="font-mono text-base sm:text-lg font-extrabold">
            {m.show(x)}
          </div>
        </div>

        <span className="text-xl font-black text-slate-400">→</span>

        <div className="px-4 py-3 rounded-2xl bg-emerald-100 border-2 border-emerald-400 text-center min-w-[96px]">
          <div className="text-[10px] font-extrabold uppercase text-emerald-700">Ответ</div>
          <div className="font-mono text-2xl font-black text-emerald-900">{result}</div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-1.5">
        <span className="text-xs font-bold text-slate-500 mr-1">Выбери x:</span>
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((val) => (
          <button
            key={val}
            type="button"
            onClick={() => {
              playSound('click');
              setX(val);
            }}
            className={`w-9 h-9 rounded-xl font-mono text-sm font-extrabold border-2 transition ${
              x === val
                ? 'bg-indigo-600 border-indigo-700 text-white scale-105'
                : 'bg-white border-slate-200 text-slate-700 hover:border-indigo-400'
            }`}
          >
            {val}
          </button>
        ))}
      </div>
    </div>
  );
}

export function SceneCombineTerms() {
  const [a, setA] = useState(3);
  const [b, setB] = useState(2);
  const [merged, setMerged] = useState(false);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold uppercase tracking-wide text-emerald-700">
          📦 Складываем одинаковые коробки x
        </span>
        <span className="font-mono text-sm font-black text-indigo-700">
          {a}x + {b}x = {a + b}x
        </span>
      </div>

      <div className="min-h-[120px] rounded-2xl bg-slate-50 border-2 border-slate-200 p-4 flex flex-col items-center justify-center gap-3">
        <div
          className={`flex flex-wrap items-center justify-center transition-all ${
            merged ? 'gap-1.5' : 'gap-4'
          }`}
        >
          <div className="flex flex-wrap gap-1.5 justify-center">
            {Array.from({ length: a }, (_, i) => (
              <span
                key={`a-${i}`}
                className="w-10 h-10 rounded-xl bg-indigo-600 text-white font-mono text-base font-black flex items-center justify-center shadow-xs animate-pop"
              >
                x
              </span>
            ))}
          </div>

          {!merged && <span className="text-2xl font-black text-slate-400">+</span>}

          <div className="flex flex-wrap gap-1.5 justify-center">
            {Array.from({ length: b }, (_, i) => (
              <span
                key={`b-${i}`}
                className="w-10 h-10 rounded-xl bg-emerald-600 text-white font-mono text-base font-black flex items-center justify-center shadow-xs animate-pop"
              >
                x
              </span>
            ))}
          </div>
        </div>

        <div className="text-xs font-bold text-slate-600">
          {merged ? (
            <>
              Всего коробок: <strong>({a} + {b}) · x = {a + b}x</strong> — буквы остались те же, сложились только числа!
            </>
          ) : (
            <>Слева {a} коробки «x», справа ещё {b} коробки «x».</>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="inline-flex items-center gap-1 px-2 py-1 rounded-xl bg-indigo-50 border border-indigo-200 text-xs font-extrabold">
            <button
              type="button"
              onClick={() => setA((v) => Math.max(1, v - 1))}
              className="w-6 h-6 rounded-lg bg-white border border-indigo-200"
            >
              −
            </button>
            <span className="px-1.5 font-mono text-indigo-800">{a}x</span>
            <button
              type="button"
              onClick={() => setA((v) => Math.min(6, v + 1))}
              className="w-6 h-6 rounded-lg bg-white border border-indigo-200"
            >
              +
            </button>
          </div>

          <div className="inline-flex items-center gap-1 px-2 py-1 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-extrabold">
            <button
              type="button"
              onClick={() => setB((v) => Math.max(1, v - 1))}
              className="w-6 h-6 rounded-lg bg-white border border-emerald-200"
            >
              −
            </button>
            <span className="px-1.5 font-mono text-emerald-800">{b}x</span>
            <button
              type="button"
              onClick={() => setB((v) => Math.min(6, v + 1))}
              className="w-6 h-6 rounded-lg bg-white border border-emerald-200"
            >
              +
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            playSound(merged ? 'click' : 'success');
            setMerged((v) => !v);
          }}
          className="btn-tactile px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 border-indigo-800 text-white text-xs font-extrabold"
        >
          {merged ? '↺ Разделить' : '🧲 Упростить (сложить)'}
        </button>
      </div>
    </div>
  );
}

/* =====================================================================
   ТЕМА 5: УРАВНЕНИЯ (ЖИВЫЕ ВЕСЫ)
   ===================================================================== */
export function SceneEquationBalance({ onSolved }: { onSolved: () => void }) {
  const [removedLeft, setRemovedLeft] = useState(0);
  const [removedRight, setRemovedRight] = useState(0);

  const leftWeight = 5 - removedLeft;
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
   ТЕМА 6: ФОРМУЛЫ (S = v · t  И  P / S ПРЯМОУГОЛЬНИКА)
   ===================================================================== */
export function SceneMotionFormula() {
  const [speed, setSpeed] = useState(60);
  const [hours, setHours] = useState(3);
  const distance = speed * hours;
  const maxTrack = 600;
  const pct = Math.min(100, Math.round((distance / maxTrack) * 100));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold uppercase tracking-wide text-indigo-600">
          🚌 Трасса движения: S = v · t
        </span>
        <span className="px-3 py-1 rounded-full bg-indigo-600 text-white font-mono text-xs sm:text-sm font-black">
          S = {speed} · {hours} = {distance} км
        </span>
      </div>

      <div className="rounded-2xl bg-slate-50 border-2 border-slate-200 p-4 space-y-4">
        {/* Дорога с часовыми отметками */}
        <div className="relative pt-7 pb-3">
          <div className="h-3 rounded-full bg-slate-200 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-indigo-500 to-emerald-500 transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>

          {/* Маркер автобуса */}
          <div
            className="absolute top-0 -translate-x-1/2 transition-all duration-300 flex flex-col items-center"
            style={{ left: `${Math.max(4, Math.min(96, pct))}%` }}
          >
            <span className="text-xl leading-none">🚌</span>
          </div>

          {/* Шаги по часам */}
          <div className="flex justify-between text-[10px] font-mono font-bold text-slate-400 mt-1.5">
            <span>0 км</span>
            <span>300 км</span>
            <span>600 км</span>
          </div>
        </div>

        {/* Разбивка по часам */}
        <div className="flex flex-wrap gap-1.5 justify-center">
          {Array.from({ length: hours }, (_, i) => (
            <div
              key={i}
              className="px-2.5 py-1 rounded-xl bg-white border border-indigo-200 text-[11px] font-extrabold text-indigo-800 font-mono"
            >
              {i + 1}-й ч: +{speed} км
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-bold">
        <label className="p-3 rounded-xl bg-indigo-50/60 border border-indigo-200 space-y-1">
          <div className="flex justify-between">
            <span>Скорость (v):</span>
            <span className="font-mono text-indigo-700">{speed} км/ч</span>
          </div>
          <input
            type="range"
            min={30}
            max={100}
            step={10}
            value={speed}
            onChange={(e) => setSpeed(Number(e.target.value))}
            className="w-full accent-indigo-600"
          />
        </label>
        <label className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-200 space-y-1">
          <div className="flex justify-between">
            <span>Время (t):</span>
            <span className="font-mono text-emerald-700">{hours} ч</span>
          </div>
          <input
            type="range"
            min={1}
            max={6}
            value={hours}
            onChange={(e) => setHours(Number(e.target.value))}
            className="w-full accent-emerald-600"
          />
        </label>
      </div>
    </div>
  );
}

export function ScenePerimeterArea() {
  const [a, setA] = useState(5);
  const [b, setB] = useState(3);
  const perimeter = 2 * (a + b);
  const area = a * b;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold uppercase tracking-wide text-emerald-700">
          📐 Забор (Периметр) vs Газон (Площадь)
        </span>
        <div className="flex gap-1.5 font-mono text-xs font-extrabold">
          <span className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-900">
            P = {perimeter} м
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-900">
            S = {area} м²
          </span>
        </div>
      </div>

      <div className="rounded-2xl bg-slate-50 border-2 border-slate-200 p-4 flex flex-col items-center gap-3">
        <div
          className="grid gap-1 p-1.5 rounded-xl border-4 border-amber-500 bg-amber-50/40"
          style={{ gridTemplateColumns: `repeat(${a}, 28px)` }}
        >
          {Array.from({ length: area }, (_, i) => (
            <div
              key={i}
              className="w-[28px] h-[28px] rounded-md bg-emerald-500/85 border border-emerald-700 text-[10px] font-bold text-white flex items-center justify-center"
            >
              1
            </div>
          ))}
        </div>
        <div className="text-xs font-bold text-slate-600 text-center">
          Оранжевый забор вокруг — <strong>P = 2·({a} + {b}) = {perimeter} м</strong>; зелёные квадраты внутри —{' '}
          <strong>S = {a} · {b} = {area} м²</strong>.
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 text-xs font-bold">
        <label className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
          <div className="flex justify-between">
            <span>Длина (a):</span>
            <span className="font-mono text-indigo-700">{a} м</span>
          </div>
          <input
            type="range"
            min={2}
            max={8}
            value={a}
            onChange={(e) => setA(Number(e.target.value))}
            className="w-full accent-indigo-600"
          />
        </label>
        <label className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
          <div className="flex justify-between">
            <span>Ширина (b):</span>
            <span className="font-mono text-emerald-700">{b} м</span>
          </div>
          <input
            type="range"
            min={2}
            max={5}
            value={b}
            onChange={(e) => setB(Number(e.target.value))}
            className="w-full accent-emerald-600"
          />
        </label>
      </div>
    </div>
  );
}

/* =====================================================================
   ТЕМА 7: ПОСЛЕДОВАТЕЛЬНОСТИ ИЗ НАТУРАЛЬНЫХ ЧИСЕЛ
   ===================================================================== */
const SEQ_PRESETS = [
  {
    id: 'add',
    name: 'Плюс один и тот же шаг',
    rule: 'Каждый раз прибавляем +4',
    terms: [3, 7, 11, 15, 19],
    jumps: ['+4', '+4', '+4', '+4'],
  },
  {
    id: 'mul',
    name: 'Умножение в 2 раза',
    rule: 'Каждый раз умножаем на ·2',
    terms: [2, 4, 8, 16, 32],
    jumps: ['·2', '·2', '·2', '·2'],
  },
  {
    id: 'grow',
    name: 'Растущий шаг',
    rule: 'Шаг каждый раз больше на 1 (+2, +3, +4, +5)',
    terms: [1, 3, 6, 10, 15],
    jumps: ['+2', '+3', '+4', '+5'],
  },
];

export function SceneSequenceExplorer() {
  const [presetIdx, setPresetIdx] = useState(0);
  const [revealed, setRevealed] = useState(false);

  const p = SEQ_PRESETS[presetIdx];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold uppercase tracking-wide text-indigo-600">
          🔮 Угадай правило ряда
        </span>
        <div className="flex flex-wrap gap-1">
          {SEQ_PRESETS.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                playSound('click');
                setPresetIdx(idx);
                setRevealed(false);
              }}
              className={`px-2.5 py-1 rounded-xl text-[11px] font-extrabold border transition ${
                presetIdx === idx
                  ? 'bg-indigo-600 text-white border-indigo-700'
                  : 'bg-white text-slate-700 border-slate-200'
              }`}
            >
              {item.name}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-2xl bg-slate-50 border-2 border-slate-200 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-center gap-2">
          {p.terms.map((val, idx) => {
            const isLast = idx === p.terms.length - 1;
            return (
              <div key={idx} className="flex items-center gap-2">
                <div
                  className={`w-12 h-12 rounded-2xl border-2 font-mono text-lg font-black flex items-center justify-center transition ${
                    isLast
                      ? revealed
                        ? 'bg-emerald-600 border-emerald-700 text-white animate-pop'
                        : 'bg-amber-100 border-amber-400 text-amber-900 cursor-pointer'
                      : 'bg-white border-indigo-200 text-slate-900'
                  }`}
                  onClick={() => {
                    if (isLast && !revealed) {
                      playSound('success');
                      setRevealed(true);
                    }
                  }}
                >
                  {isLast && !revealed ? '?' : val}
                </div>
                {idx < p.jumps.length && (
                  <span className="px-1.5 py-0.5 rounded-lg bg-indigo-100 text-indigo-700 font-mono text-[11px] font-extrabold">
                    {p.jumps[idx]}
                  </span>
                )}
              </div>
            );
          })}
        </div>

        <div className="text-center text-xs font-bold text-slate-600">
          {revealed ? (
            <span className="text-emerald-700">✓ Правило: {p.rule}</span>
          ) : (
            <span>Посмотри на прыжки над стрелками и открой число под «?»</span>
          )}
        </div>
      </div>

      <div className="flex justify-center">
        <button
          type="button"
          onClick={() => {
            playSound(revealed ? 'click' : 'success');
            setRevealed((v) => !v);
          }}
          className="btn-tactile px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 border-indigo-800 text-white text-xs font-extrabold"
        >
          {revealed ? '↺ Скрыть ответ' : '👀 Открыть следующее число'}
        </button>
      </div>
    </div>
  );
}
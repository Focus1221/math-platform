'use client';

import { useMemo, useState } from 'react';
import { playSound } from '@/lib/audio/sound';
import { gcd, lcm } from '@/lib/math/utils';

function getDivisors(n: number): number[] {
  const res: number[] = [];
  for (let i = 1; i <= n; i++) {
    if (n % i === 0) res.push(i);
  }
  return res;
}

function getPrimeFactors(n: number): number[] {
  const res: number[] = [];
  let x = n;
  for (let d = 2; d * d <= x; d++) {
    while (x % d === 0) {
      res.push(d);
      x /= d;
    }
  }
  if (x > 1) res.push(x);
  return res;
}

/* =====================================================================
   ТЕМА 8: ДЕЛИТЕЛИ И КРАТНЫЕ НАТУРАЛЬНЫХ ЧИСЕЛ
   ===================================================================== */
const DIV_PRESETS = [12, 16, 18, 24];

export function SceneDivisorRectangles() {
  const [tab, setTab] = useState<'divisors' | 'multiples'>('divisors');
  const [n, setN] = useState(12);
  const [rows, setRows] = useState(3);
  const [multBase, setMultBase] = useState(6);

  const isExact = n % rows === 0;
  const cols = Math.floor(n / rows);
  const rem = n % rows;
  const allDivs = useMemo(() => getDivisors(n), [n]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold uppercase tracking-wide text-indigo-600">
          🧩 Делители vs Кратные
        </span>
        <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200">
          <button
            type="button"
            onClick={() => {
              playSound('click');
              setTab('divisors');
            }}
            className={`px-2.5 py-1 rounded-lg text-xs font-extrabold transition ${
              tab === 'divisors' ? 'bg-indigo-600 text-white' : 'text-slate-600'
            }`}
          >
            Делители (внутрь)
          </button>
          <button
            type="button"
            onClick={() => {
              playSound('click');
              setTab('multiples');
            }}
            className={`px-2.5 py-1 rounded-lg text-xs font-extrabold transition ${
              tab === 'multiples' ? 'bg-emerald-600 text-white' : 'text-slate-600'
            }`}
          >
            Кратные (наружу)
          </button>
        </div>
      </div>

      {tab === 'divisors' ? (
        <div className="space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-bold text-slate-500">Число:</span>
              {DIV_PRESETS.map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => {
                    playSound('click');
                    setN(val);
                    setRows(2);
                  }}
                  className={`px-2.5 py-1 rounded-xl text-xs font-extrabold border transition tabular-nums ${
                    n === val
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-indigo-400'
                  }`}
                >
                  {val}
                </button>
              ))}
            </div>

            <span
              className={`px-2.5 py-1 rounded-full text-xs font-extrabold ${
                isExact
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-rose-100 text-rose-800'
              }`}
            >
              {isExact
                ? `✓ ${rows} — делитель (${rows} × ${cols} = ${n})`
                : `✕ ${rows} не делит нацело (остаток ${rem})`}
            </span>
          </div>

          {/* Визуальная раскладка по строкам */}
          <div className="rounded-2xl bg-slate-50 border-2 border-slate-200 p-4 space-y-2">
            <div className="space-y-1.5">
              {Array.from({ length: rows }, (_, rIdx) => (
                <div key={rIdx} className="flex items-center gap-1.5">
                  <span className="w-6 text-[10px] font-bold text-slate-400 font-mono">
                    #{rIdx + 1}
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {Array.from({ length: cols }, (_, cIdx) => (
                      <div
                        key={cIdx}
                        className={`w-6 h-6 rounded-md border text-[10px] font-bold flex items-center justify-center ${
                          isExact
                            ? 'bg-emerald-500 border-emerald-700 text-white'
                            : 'bg-indigo-500 border-indigo-700 text-white'
                        }`}
                      >
                        ●
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {rem > 0 && (
              <div className="pt-2 border-t border-slate-200 flex items-center gap-2">
                <span className="text-[11px] font-extrabold text-rose-700">
                  Остаток ({rem}):
                </span>
                <div className="flex gap-1">
                  {Array.from({ length: rem }, (_, i) => (
                    <div
                      key={i}
                      className="w-6 h-6 rounded-md bg-rose-500 border border-rose-700 text-white text-[10px] font-bold flex items-center justify-center animate-pop"
                    >
                      !
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-slate-600">Разложить по сколько рядов?</span>
              <span className="font-mono text-indigo-700">{rows} рядов</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {Array.from({ length: Math.min(10, n) }, (_, i) => i + 1).map((d) => {
                const divides = n % d === 0;
                const active = rows === d;
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => {
                      playSound(divides ? 'success' : 'click');
                      setRows(d);
                    }}
                    className={`w-9 h-9 rounded-xl font-mono text-xs font-extrabold border-2 transition ${
                      active
                        ? divides
                          ? 'bg-emerald-600 border-emerald-700 text-white scale-105'
                          : 'bg-rose-600 border-rose-700 text-white scale-105'
                        : 'bg-white border-slate-200 text-slate-700 hover:border-indigo-400'
                    }`}
                  >
                    {d}
                  </button>
                );
              })}
            </div>
            <div className="text-[11px] font-bold text-slate-500">
              Все делители числа {n} (их конечное число):{' '}
              <span className="font-mono text-emerald-700">
                {allDivs.join(', ')}
              </span>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-600">
              Выбери число — построим его <strong>кратные</strong>:
            </span>
            <div className="flex gap-1">
              {[3, 4, 5, 6, 7, 8, 9].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => {
                    playSound('click');
                    setMultBase(val);
                  }}
                  className={`w-8 h-8 rounded-xl font-mono text-xs font-extrabold border transition ${
                    multBase === val
                      ? 'bg-emerald-600 text-white border-emerald-700'
                      : 'bg-white text-slate-700 border-slate-200'
                  }`}
                >
                  {val}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl bg-slate-50 border-2 border-slate-200 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-center gap-2">
              {[1, 2, 3, 4, 5, 6].map((k) => (
                <div
                  key={k}
                  className="px-3 py-2 rounded-2xl bg-white border-2 border-emerald-300 text-center min-w-[68px] animate-pop"
                >
                  <div className="text-[10px] font-bold text-slate-400 font-mono">
                    {multBase} × {k}
                  </div>
                  <div className="font-mono text-xl font-black text-emerald-700 tabular-nums">
                    {multBase * k}
                  </div>
                </div>
              ))}
              <div className="px-3 py-2 rounded-2xl bg-emerald-100 text-emerald-800 font-mono text-lg font-black">
                … ∞
              </div>
            </div>
            <div className="text-center text-xs font-bold text-slate-600">
              Кратное всегда <strong>не меньше</strong> самого числа, а кратных — <strong>бесконечно много</strong>!
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* =====================================================================
   ТЕМА 9: ПРОСТЫЕ И СОСТАВНЫЕ ЧИСЛА (МИНИ-РЕШЕТО ЭРАТОСФЕНА 1..30)
   ===================================================================== */
const SIEVE_NUMS = Array.from({ length: 30 }, (_, i) => i + 1);

export function ScenePrimeSieve() {
  const [filtered, setFiltered] = useState<number[]>([]);
  const [inspected, setInspected] = useState<number | null>(null);

  function toggleFilter(p: number) {
    playSound('click');
    setFiltered((prev) =>
      prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]
    );
  }

  const allDone =
    filtered.includes(2) && filtered.includes(3) && filtered.includes(5);

  const inspectedDivs = inspected ? getDivisors(inspected) : [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold uppercase tracking-wide text-indigo-600">
          🧺 Решето Эратосфена (от 1 до 30)
        </span>
        <button
          type="button"
          onClick={() => {
            playSound('click');
            setFiltered([]);
            setInspected(null);
          }}
          className="px-2.5 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 text-[11px] font-bold text-slate-600"
        >
          ↺ Сбросить
        </button>
      </div>

      {/* Кнопки отсеивания */}
      <div className="flex flex-wrap items-center gap-2">
        {[2, 3, 5].map((p) => {
          const active = filtered.includes(p);
          return (
            <button
              key={p}
              type="button"
              onClick={() => toggleFilter(p)}
              className={`btn-tactile px-3.5 py-2 rounded-xl text-xs font-extrabold transition ${
                active
                  ? 'bg-rose-600 border-rose-800 text-white'
                  : 'bg-indigo-50 hover:bg-indigo-100 border-indigo-200 text-indigo-800'
              }`}
            >
              {active ? `✓ Убраны кратные ${p}` : `✂️ Убрать кратные ${p}`}
            </button>
          );
        })}
      </div>

      {/* Сетка чисел 1..30 */}
      <div className="grid grid-cols-6 sm:grid-cols-10 gap-1.5 p-3 rounded-2xl bg-slate-50 border-2 border-slate-200">
        {SIEVE_NUMS.map((num) => {
          const isOne = num === 1;
          const crossed =
            !isOne && filtered.some((p) => num > p && num % p === 0);
          const isPrimeSeed = filtered.includes(num);
          const isSurvivingPrime = allDone && !isOne && !crossed;
          const isSelected = inspected === num;

          let cls =
            'bg-white border-slate-200 text-slate-800 hover:border-indigo-400';
          if (isOne) {
            cls = 'bg-amber-50 border-amber-300 text-amber-800';
          } else if (crossed) {
            cls = 'bg-slate-100 border-slate-200 text-slate-400 line-through opacity-55';
          } else if (isSurvivingPrime || isPrimeSeed) {
            cls = 'bg-emerald-500 border-emerald-700 text-white shadow-xs';
          }

          return (
            <button
              key={num}
              type="button"
              onClick={() => {
                playSound('click');
                setInspected(num);
              }}
              className={`h-10 rounded-xl border-2 font-mono text-sm font-extrabold transition ${cls} ${
                isSelected ? 'ring-2 ring-indigo-500 scale-105' : ''
              }`}
            >
              {num}
            </button>
          );
        })}
      </div>

      <div className="px-3.5 py-2.5 rounded-2xl bg-indigo-50/70 border border-indigo-200 text-xs font-bold text-indigo-900">
        {inspected ? (
          inspected === 1 ? (
            <>
              ⚠️ <strong>1</strong> имеет только один делитель (само себя) — оно{' '}
              <strong>ни простое, ни составное</strong>!
            </>
          ) : (
            <>
              Делители числа <strong>{inspected}</strong>:{' '}
              <span className="font-mono">{inspectedDivs.join(', ')}</span> →{' '}
              {inspectedDivs.length === 2 ? (
                <span className="text-emerald-700">ровно 2 делителя (ПРОСТОЕ)</span>
              ) : (
                <span className="text-rose-700">
                  больше 2 делителей (СОСТАВНОЕ)
                </span>
              )}
            </>
          )
        ) : allDone ? (
          <>
            🌟 Все оставшиеся зелёные числа — <strong>простые</strong>! Нажми на любое число, чтобы увидеть его делители.
          </>
        ) : (
          <>
            Нажми по очереди кнопки «Убрать кратные 2, 3, 5» — и в решете останутся только <strong>простые числа</strong>!
          </>
        )}
      </div>
    </div>
  );
}

/* =====================================================================
   ТЕМА 10: ОСНОВНЫЕ СВОЙСТВА ДЕЛИМОСТИ
   ===================================================================== */
export function SceneDivisibilityProperties() {
  const [mode, setMode] = useState<'product' | 'sum'>('sum');
  const [d, setD] = useState(4);
  const [a, setA] = useState(8);
  const [b, setB] = useState(12);

  const aDiv = a % d === 0;
  const bDiv = b % d === 0;
  const resultVal = mode === 'sum' ? a + b : a * b;
  const resultDiv = resultVal % d === 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold uppercase tracking-wide text-indigo-600">
          📦 Проверка свойств без вычислений
        </span>
        <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200">
          <button
            type="button"
            onClick={() => {
              playSound('click');
              setMode('sum');
            }}
            className={`px-2.5 py-1 rounded-lg text-xs font-extrabold transition ${
              mode === 'sum' ? 'bg-indigo-600 text-white' : 'text-slate-600'
            }`}
          >
            Сумма (a + b)
          </button>
          <button
            type="button"
            onClick={() => {
              playSound('click');
              setMode('product');
            }}
            className={`px-2.5 py-1 rounded-lg text-xs font-extrabold transition ${
              mode === 'product' ? 'bg-indigo-600 text-white' : 'text-slate-600'
            }`}
          >
            Произведение (a · b)
          </button>
        </div>
      </div>

      <div className="rounded-2xl bg-slate-50 border-2 border-slate-200 p-4 space-y-3 text-center">
        <div className="flex flex-wrap items-center justify-center gap-2 font-mono text-xl sm:text-2xl font-black">
          <span
            className={`px-3 py-1.5 rounded-2xl border-2 ${
              aDiv
                ? 'bg-emerald-100 border-emerald-400 text-emerald-900'
                : 'bg-rose-100 border-rose-400 text-rose-900'
            }`}
          >
            {a} {aDiv ? `✓÷${d}` : `✕÷${d}`}
          </span>
          <span className="text-slate-400">{mode === 'sum' ? '+' : '·'}</span>
          <span
            className={`px-3 py-1.5 rounded-2xl border-2 ${
              bDiv
                ? 'bg-emerald-100 border-emerald-400 text-emerald-900'
                : 'bg-rose-100 border-rose-400 text-rose-900'
            }`}
          >
            {b} {bDiv ? `✓÷${d}` : `✕÷${d}`}
          </span>
          <span className="text-slate-400">=</span>
          <span
            className={`px-3.5 py-1.5 rounded-2xl text-white ${
              resultDiv ? 'bg-emerald-600' : 'bg-rose-600'
            }`}
          >
            {resultVal} ({resultDiv ? `делится на ${d}` : `не делится на ${d}`})
          </span>
        </div>

        <div className="text-xs font-bold text-slate-600">
          {mode === 'sum' ? (
            aDiv && bDiv ? (
              <>Оба слагаемых делятся на {d} → сумма <strong>точно делится</strong> на {d}!</>
            ) : aDiv !== bDiv ? (
              <>Одно слагаемое делится на {d}, а другое нет → сумма <strong>НЕ делится</strong> на {d}!</>
            ) : resultDiv ? (
              <>Хитрый случай! Ни одно слагаемое само не делится, но их остатки сложились в целую коробку {d}!</>
            ) : (
              <>Остатки не сложились в кратное {d} — сумма не делится.</>
            )
          ) : aDiv || bDiv ? (
            <>Хотя бы один множитель делится на {d} → всё произведение <strong>гарантированно делится</strong> на {d}!</>
          ) : resultDiv ? (
            <>Множители поделились на части числа {d}, и вместе их произведение разделилось на {d}.</>
          ) : (
            <>Ни один множитель не даёт делимость на {d} → произведение не делится.</>
          )}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 text-xs font-bold">
        <div className="p-2.5 rounded-xl bg-white border border-slate-200 flex items-center justify-between">
          <span className="text-slate-500">a:</span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                playSound('click');
                setA((v) => Math.max(1, v - 1));
              }}
              className="w-7 h-7 rounded-lg bg-slate-100 font-black"
            >
              −
            </button>
            <span className="w-7 text-center font-mono text-sm font-black">{a}</span>
            <button
              type="button"
              onClick={() => {
                playSound('click');
                setA((v) => Math.min(30, v + 1));
              }}
              className="w-7 h-7 rounded-lg bg-slate-100 font-black"
            >
              +
            </button>
          </div>
        </div>

        <div className="p-2.5 rounded-xl bg-white border border-slate-200 flex items-center justify-between">
          <span className="text-slate-500">b:</span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                playSound('click');
                setB((v) => Math.max(1, v - 1));
              }}
              className="w-7 h-7 rounded-lg bg-slate-100 font-black"
            >
              −
            </button>
            <span className="w-7 text-center font-mono text-sm font-black">{b}</span>
            <button
              type="button"
              onClick={() => {
                playSound('click');
                setB((v) => Math.min(30, v + 1));
              }}
              className="w-7 h-7 rounded-lg bg-slate-100 font-black"
            >
              +
            </button>
          </div>
        </div>

        <div className="p-2.5 rounded-xl bg-indigo-50/70 border border-indigo-200 flex items-center justify-between">
          <span className="text-indigo-700">÷ d:</span>
          <div className="flex gap-1">
            {[3, 4, 5].map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => {
                  playSound('click');
                  setD(val);
                }}
                className={`w-7 h-7 rounded-lg font-mono text-xs font-extrabold ${
                  d === val ? 'bg-indigo-600 text-white' : 'bg-white text-slate-700'
                }`}
              >
                {val}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* =====================================================================
   ТЕМА 11: ПРИЗНАКИ ДЕЛИМОСТИ НА 2, 3, 5, 9, 10 (ЖИВОЙ СКАНЕР)
   ===================================================================== */
const SCANNER_PRESETS = [120, 234, 345, 729, 137];

export function SceneDivisibilityScanner() {
  const [digits, setDigits] = useState<[number, number, number]>([2, 3, 4]);

  const num = digits[0] * 100 + digits[1] * 10 + digits[2];
  const digitSum = digits[0] + digits[1] + digits[2];
  const lastDigit = digits[2];

  function stepDigit(idx: 0 | 1 | 2, delta: number) {
    playSound('click');
    setDigits((prev) => {
      const copy: [number, number, number] = [...prev];
      const min = idx === 0 ? 1 : 0;
      let next = copy[idx] + delta;
      if (next < min) next = 9;
      if (next > 9) next = min;
      copy[idx] = next;
      return copy;
    });
  }

  function applyPreset(val: number) {
    playSound('click');
    setDigits([Math.floor(val / 100), Math.floor((val % 100) / 10), val % 10]);
  }

  const checks = [
    { d: 2, ok: num % 2 === 0, why: `последняя цифра ${lastDigit}` },
    { d: 5, ok: num % 5 === 0, why: `последняя цифра ${lastDigit}` },
    { d: 10, ok: num % 10 === 0, why: `последняя цифра ${lastDigit}` },
    { d: 3, ok: num % 3 === 0, why: `сумма цифр ${digitSum}` },
    { d: 9, ok: num % 9 === 0, why: `сумма цифр ${digitSum}` },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold uppercase tracking-wide text-indigo-600">
          🔍 Сканер признаков делимости
        </span>
        <div className="flex flex-wrap gap-1">
          {SCANNER_PRESETS.map((val) => (
            <button
              key={val}
              type="button"
              onClick={() => applyPreset(val)}
              className={`px-2 py-1 rounded-lg font-mono text-xs font-extrabold border ${
                num === val
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200'
              }`}
            >
              {val}
            </button>
          ))}
        </div>
      </div>

      {/* Крутилка трёх цифр */}
      <div className="flex items-center justify-center gap-3">
        {([0, 1, 2] as const).map((idx) => (
          <div
            key={idx}
            className={`w-20 rounded-2xl border-2 p-2 flex flex-col items-center gap-1.5 ${
              idx === 2
                ? 'bg-amber-50 border-amber-400 text-amber-900'
                : 'bg-slate-50 border-slate-200 text-slate-900'
            }`}
          >
            <button
              type="button"
              onClick={() => stepDigit(idx, 1)}
              className="w-full py-0.5 rounded-lg bg-white border border-black/10 text-xs font-black"
            >
              ▲
            </button>
            <span className="font-mono text-3xl font-black leading-none tabular-nums">
              {digits[idx]}
            </span>
            <button
              type="button"
              onClick={() => stepDigit(idx, -1)}
              className="w-full py-0.5 rounded-lg bg-white border border-black/10 text-xs font-black"
            >
              ▼
            </button>
            <span className="text-[9px] font-extrabold uppercase opacity-75">
              {idx === 2 ? 'для 2,5,10' : idx === 0 ? 'сотни' : 'десятки'}
            </span>
          </div>
        ))}
      </div>

      {/* Подсказки двух групп признаков */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-bold">
        <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-center">
          Последняя цифра: <strong className="font-mono text-sm">{lastDigit}</strong> (решает ÷2, ÷5, ÷10)
        </div>
        <div className="p-2.5 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-900 text-center">
          Сумма цифр:{' '}
          <strong className="font-mono text-sm">
            {digits[0]}+{digits[1]}+{digits[2]} = {digitSum}
          </strong>{' '}
          (решает ÷3, ÷9)
        </div>
      </div>

      {/* Индикаторы делимости */}
      <div className="grid grid-cols-5 gap-2">
        {checks.map((c) => (
          <div
            key={c.d}
            title={c.why}
            className={`py-2.5 px-1 rounded-2xl border-2 text-center transition ${
              c.ok
                ? 'bg-emerald-500 border-emerald-700 text-white shadow-xs'
                : 'bg-slate-50 border-slate-200 text-slate-400'
            }`}
          >
            <div className="font-mono text-base font-black">÷{c.d}</div>
            <div className="text-[10px] font-extrabold mt-0.5">
              {c.ok ? '✓ Да' : '✕ Нет'}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* =====================================================================
   ТЕМА 12: СТЕПЕНЬ НАТУРАЛЬНОГО ЧИСЛА (КВАДРАТ И КУБ)
   ===================================================================== */
export function ScenePowerVisualizer() {
  const [base, setBase] = useState(3);
  const [exp, setExp] = useState<2 | 3>(2);

  const val = Math.pow(base, exp);
  const trapVal = base * exp;
  const expanded = Array.from({ length: exp }, () => base).join(' · ');

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold uppercase tracking-wide text-indigo-600">
          🧊 Как выглядит степень в жизни
        </span>
        <span className="px-3 py-1 rounded-full bg-indigo-600 text-white font-mono text-sm font-black">
          {base}
          {exp === 2 ? '²' : '³'} = {expanded} = {val}
        </span>
      </div>

      <div className="rounded-2xl bg-slate-50 border-2 border-slate-200 p-4 flex flex-col items-center gap-3">
        {exp === 2 ? (
          <div
            className="grid gap-1 p-2 rounded-xl bg-white border border-indigo-200 shadow-xs"
            style={{ gridTemplateColumns: `repeat(${base}, 26px)` }}
          >
            {Array.from({ length: base * base }, (_, i) => (
              <div
                key={i}
                className="w-[26px] h-[26px] rounded-md bg-indigo-500 border border-indigo-700"
              />
            ))}
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-center gap-3">
            {Array.from({ length: base }, (_, layer) => (
              <div key={layer} className="flex flex-col items-center gap-1">
                <div
                  className="grid gap-0.5 p-1.5 rounded-xl bg-white border border-emerald-300 shadow-xs"
                  style={{ gridTemplateColumns: `repeat(${base}, 18px)` }}
                >
                  {Array.from({ length: base * base }, (_, i) => (
                    <div
                      key={i}
                      className="w-[18px] h-[18px] rounded-[4px] bg-emerald-500 border border-emerald-700"
                    />
                  ))}
                </div>
                <span className="text-[10px] font-bold text-slate-500">
                  Слой {layer + 1} ({base * base})
                </span>
              </div>
            ))}
          </div>
        )}

        <div className="text-center text-xs font-bold text-slate-600 space-y-1">
          <div>
            {exp === 2
              ? `Квадрат ${base} × ${base} состоит ровно из ${val} клеток.`
              : `Куб из ${base} слоёв по ${base * base} кубиков — всего ${val} кубиков!`}
          </div>
          {val !== trapVal && (
            <div className="inline-block px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-[11px]">
              ⚠️ Не путай: {base}
              {exp === 2 ? '²' : '³'} = <strong>{val}</strong>, а НЕ {base} · {exp} = {trapVal}!
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <span className="text-xs font-bold text-slate-500">Основание:</span>
          {[2, 3, 4, 5].map((b) => (
            <button
              key={b}
              type="button"
              onClick={() => {
                playSound('click');
                setBase(b);
              }}
              className={`w-9 h-9 rounded-xl font-mono text-sm font-extrabold border-2 transition ${
                base === b
                  ? 'bg-indigo-600 border-indigo-700 text-white'
                  : 'bg-white border-slate-200 text-slate-700'
              }`}
            >
              {b}
            </button>
          ))}
        </div>

        <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200">
          <button
            type="button"
            onClick={() => {
              playSound('click');
              setExp(2);
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition ${
              exp === 2 ? 'bg-indigo-600 text-white' : 'text-slate-600'
            }`}
          >
            Квадрат (a²)
          </button>
          <button
            type="button"
            onClick={() => {
              playSound('click');
              setExp(3);
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition ${
              exp === 3 ? 'bg-emerald-600 text-white' : 'text-slate-600'
            }`}
          >
            Куб (a³)
          </button>
        </div>
      </div>
    </div>
  );
}

/* =====================================================================
   ТЕМА 13: РАЗЛОЖЕНИЕ НА ПРОСТЫЕ МНОЖИТЕЛИ (ИНТЕРАКТИВНЫЙ СТОЛБИК)
   ===================================================================== */
const FACTOR_PRESETS = [24, 36, 45, 60, 72, 84];
const PRIME_BUTTONS = [2, 3, 5, 7];

export function SceneFactorTree() {
  const [startNum, setStartNum] = useState(36);
  const [steps, setSteps] = useState<{ left: number; prime: number }[]>([]);
  const [wrongMsg, setWrongMsg] = useState('');

  const current =
    steps.length === 0
      ? startNum
      : steps[steps.length - 1].left / steps[steps.length - 1].prime;
  const finished = current === 1;

  function chooseNumber(val: number) {
    playSound('click');
    setStartNum(val);
    setSteps([]);
    setWrongMsg('');
  }

  function tryDivide(p: number) {
    if (finished) return;
    if (current % p === 0) {
      setWrongMsg('');
      const nextLeft = current / p;
      setSteps((prev) => [...prev, { left: current, prime: p }]);
      playSound(nextLeft === 1 ? 'celebrate' : 'success');
    } else {
      playSound('error');
      setWrongMsg(`Число ${current} не делится нацело на ${p}. Попробуй другой простой делитель!`);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold uppercase tracking-wide text-indigo-600">
          🌲 Разложи число столбиком
        </span>
        <div className="flex flex-wrap gap-1">
          {FACTOR_PRESETS.map((val) => (
            <button
              key={val}
              type="button"
              onClick={() => chooseNumber(val)}
              className={`px-2.5 py-1 rounded-xl font-mono text-xs font-extrabold border ${
                startNum === val
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200'
              }`}
            >
              {val}
            </button>
          ))}
        </div>
      </div>

      {/* Столбик разложения */}
      <div className="rounded-2xl bg-slate-50 border-2 border-slate-200 p-4 flex flex-col items-center gap-3">
        <div className="w-44 font-mono text-base font-extrabold">
          {steps.map((st, idx) => (
            <div key={idx} className="grid grid-cols-2 border-b border-slate-200/70 py-1">
              <div className="text-right pr-3 border-r-2 border-slate-400 text-slate-700">
                {st.left}
              </div>
              <div className="pl-3 text-emerald-700">{st.prime}</div>
            </div>
          ))}
          <div className="grid grid-cols-2 py-1">
            <div
              className={`text-right pr-3 border-r-2 border-slate-400 ${
                finished ? 'text-emerald-600' : 'text-indigo-700 text-lg font-black'
              }`}
            >
              {current}
            </div>
            <div className="pl-3 text-slate-400">{finished ? '✓' : '?'}</div>
          </div>
        </div>

        {finished ? (
          <div className="px-4 py-2 rounded-2xl bg-emerald-100 border border-emerald-300 text-emerald-900 font-mono text-sm font-black animate-pop">
            {startNum} = {steps.map((s) => s.prime).join(' · ')}
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-center gap-2">
            {PRIME_BUTTONS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => tryDivide(p)}
                className="btn-tactile px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 border-indigo-800 text-white font-mono text-sm font-extrabold"
              >
                ÷ {p}
              </button>
            ))}
          </div>
        )}

        {wrongMsg && (
          <div className="text-xs font-bold text-rose-600 text-center animate-pop">
            {wrongMsg}
          </div>
        )}
      </div>
    </div>
  );
}

/* =====================================================================
   ТЕМА 14: НОД, ВЗАИМНО ПРОСТЫЕ ЧИСЛА И НОК
   ===================================================================== */
const GCD_PAIRS: [number, number][] = [
  [12, 18],
  [18, 24],
  [15, 20],
  [8, 15],
  [14, 21],
];

export function SceneGcdLcmVisualizer() {
  const [pairIdx, setPairIdx] = useState(0);
  const [a, b] = GCD_PAIRS[pairIdx];

  const { onlyA, shared, onlyB, g, l } = useMemo(() => {
    const fA = getPrimeFactors(a);
    const fB = getPrimeFactors(b);
    const poolB = [...fB];
    const common: number[] = [];
    const leftOnly: number[] = [];

    for (const p of fA) {
      const idx = poolB.indexOf(p);
      if (idx !== -1) {
        common.push(p);
        poolB.splice(idx, 1);
      } else {
        leftOnly.push(p);
      }
    }

    return {
      onlyA: leftOnly,
      shared: common,
      onlyB: poolB,
      g: gcd(a, b),
      l: lcm(a, b),
    };
  }, [a, b]);

  const isCoprime = g === 1;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold uppercase tracking-wide text-indigo-600">
          ⭕ Секрет НОД и НОК в кругах множителей
        </span>
        <div className="flex flex-wrap gap-1">
          {GCD_PAIRS.map(([x, y], idx) => (
            <button
              key={`${x}-${y}`}
              type="button"
              onClick={() => {
                playSound('click');
                setPairIdx(idx);
              }}
              className={`px-2.5 py-1 rounded-xl font-mono text-xs font-extrabold border ${
                pairIdx === idx
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200'
              }`}
            >
              {x} и {y}
            </button>
          ))}
        </div>
      </div>

      {/* Три зоны: только A | общие (НОД) | только B */}
      <div className="rounded-2xl bg-slate-50 border-2 border-slate-200 p-4 space-y-3">
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="p-3 rounded-2xl bg-indigo-50 border border-indigo-200 space-y-1.5">
            <div className="text-[10px] font-extrabold uppercase text-indigo-700">
              Только у {a}
            </div>
            <div className="flex flex-wrap justify-center gap-1 min-h-[32px] items-center">
              {onlyA.length > 0 ? (
                onlyA.map((p, i) => (
                  <span
                    key={i}
                    className="w-7 h-7 rounded-lg bg-indigo-600 text-white font-mono text-xs font-black flex items-center justify-center"
                  >
                    {p}
                  </span>
                ))
              ) : (
                <span className="text-xs text-slate-400">—</span>
              )}
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-emerald-100/80 border-2 border-emerald-400 space-y-1.5">
            <div className="text-[10px] font-extrabold uppercase text-emerald-800">
              Общие (НОД)
            </div>
            <div className="flex flex-wrap justify-center gap-1 min-h-[32px] items-center">
              {shared.length > 0 ? (
                shared.map((p, i) => (
                  <span
                    key={i}
                    className="w-7 h-7 rounded-lg bg-emerald-600 text-white font-mono text-xs font-black flex items-center justify-center"
                  >
                    {p}
                  </span>
                ))
              ) : (
                <span className="px-2 py-0.5 rounded-lg bg-amber-100 text-amber-900 text-[11px] font-extrabold">
                  Только 1
                </span>
              )}
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-sky-50 border border-sky-200 space-y-1.5">
            <div className="text-[10px] font-extrabold uppercase text-sky-700">
              Только у {b}
            </div>
            <div className="flex flex-wrap justify-center gap-1 min-h-[32px] items-center">
              {onlyB.length > 0 ? (
                onlyB.map((p, i) => (
                  <span
                    key={i}
                    className="w-7 h-7 rounded-lg bg-sky-600 text-white font-mono text-xs font-black flex items-center justify-center"
                  >
                    {p}
                  </span>
                ))
              ) : (
                <span className="text-xs text-slate-400">—</span>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-extrabold">
          <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-center">
            НОД({a}; {b}) ={' '}
            <span className="font-mono text-sm">
              {shared.length > 0 ? `${shared.join(' · ')} = ` : ''}
              {g}
            </span>
            {isCoprime && (
              <span className="ml-1.5 px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 text-[10px]">
                Взаимно простые!
              </span>
            )}
          </div>
          <div className="p-2.5 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-900 text-center">
            НОК({a}; {b}) = все три зоны ={' '}
            <span className="font-mono text-sm">{l}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
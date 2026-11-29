'use client';

import { useState } from 'react';
import { playSound } from '@/lib/audio/sound';
import { gcd } from '@/lib/math/utils';

/* =====================================================================
   ТЕМА 15: ОБЫКНОВЕННАЯ ДРОБЬ. ЧТЕНИЕ И ЗАПИСЬ
   ===================================================================== */
export function SceneFractionBar() {
  const [den, setDen] = useState(4);
  const [num, setNum] = useState(3);

  function setSafeDen(next: number) {
    playSound('click');
    setDen(next);
    if (num > next) setNum(next);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold uppercase tracking-wide text-indigo-600">
          🍕 Потяни части дроби
        </span>
        <span className="px-3 py-1 rounded-full bg-indigo-600 text-white font-mono text-base font-black">
          {num}/{den}
        </span>
      </div>

      <div
        className="grid gap-1.5 p-3 rounded-2xl bg-slate-50 border-2 border-slate-200"
        style={{ gridTemplateColumns: `repeat(${den}, minmax(0, 1fr))` }}
      >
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

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-bold">
        <div className="p-2.5 rounded-xl bg-indigo-50/70 border border-indigo-200 text-indigo-900 text-center">
          Числитель (сверху) = <strong className="font-mono text-sm">{num}</strong> — сколько долей взяли
        </div>
        <div className="p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200 text-emerald-900 text-center">
          Знаменатель (снизу) = <strong className="font-mono text-sm">{den}</strong> — на сколько разделили
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
        <span className="text-slate-500">На сколько равных долей делим?</span>
        <div className="flex items-center gap-1">
          {[2, 3, 4, 5, 6, 8, 10].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setSafeDen(d)}
              className={`w-8 h-8 rounded-lg font-mono text-xs font-extrabold border transition ${
                den === d
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-indigo-400'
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
   ТЕМА 16: ОСНОВНОЕ СВОЙСТВО ОБЫКНОВЕННОЙ ДРОБИ (РАВНЫЕ ДОЛИ)
   ===================================================================== */
const BASE_FRACS: [number, number][] = [
  [1, 2],
  [2, 3],
  [3, 4],
  [2, 5],
];

export function SceneEquivalentFractions() {
  const [fracIdx, setFracIdx] = useState(0);
  const [mult, setMult] = useState(2);

  const [baseN, baseD] = BASE_FRACS[fracIdx];
  const scaledN = baseN * mult;
  const scaledD = baseD * mult;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold uppercase tracking-wide text-indigo-600">
          ✂️ Режем кусочки мельче — доля не меняется!
        </span>
        <div className="flex gap-1">
          {BASE_FRACS.map(([n, d], idx) => (
            <button
              key={`${n}-${d}`}
              type="button"
              onClick={() => {
                playSound('click');
                setFracIdx(idx);
              }}
              className={`px-2.5 py-1 rounded-xl font-mono text-xs font-extrabold border ${
                fracIdx === idx
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200'
              }`}
            >
              {n}/{d}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-2xl bg-slate-50 border-2 border-slate-200 p-4 space-y-4">
        {/* Исходная полоска */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-extrabold">
            <span className="text-indigo-700">Исходная дробь</span>
            <span className="font-mono text-sm text-indigo-800">
              {baseN}/{baseD}
            </span>
          </div>
          <div
            className="grid gap-1"
            style={{ gridTemplateColumns: `repeat(${baseD}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: baseD }, (_, i) => (
              <div
                key={i}
                className={`h-11 rounded-xl border-2 flex items-center justify-center font-mono text-xs font-extrabold ${
                  i < baseN
                    ? 'bg-indigo-600 border-indigo-700 text-white'
                    : 'bg-white border-slate-300 text-slate-400'
                }`}
              >
                {i < baseN ? `1/${baseD}` : ''}
              </div>
            ))}
          </div>
        </div>

        {/* Разрезанная полоска */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-extrabold">
            <span className="text-emerald-700">
              Каждый кусок разрезали на {mult} {mult === 1 ? 'часть' : mult < 5 ? 'части' : 'частей'} (×{mult})
            </span>
            <span className="font-mono text-sm text-emerald-800">
              {scaledN}/{scaledD}
            </span>
          </div>
          <div
            className="grid gap-0.5"
            style={{ gridTemplateColumns: `repeat(${scaledD}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: scaledD }, (_, i) => (
              <div
                key={i}
                className={`h-11 rounded-lg border transition-all ${
                  i < scaledN
                    ? 'bg-emerald-500 border-emerald-700'
                    : 'bg-white border-slate-300'
                }`}
              />
            ))}
          </div>
        </div>

        <div className="text-center font-mono text-sm sm:text-base font-black text-slate-900 bg-white border border-slate-200 rounded-xl py-2 px-3">
          {baseN}/{baseD} = ({baseN}·{mult}) / ({baseD}·{mult}) ={' '}
          <span className="text-emerald-700">
            {scaledN}/{scaledD}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
        <span className="text-slate-600">Множитель (во сколько раз мельче):</span>
        <div className="flex gap-1.5">
          {[1, 2, 3, 4].map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => {
                playSound('click');
                setMult(k);
              }}
              className={`px-3 py-1.5 rounded-xl font-mono text-xs font-extrabold border-2 transition ${
                mult === k
                  ? 'bg-emerald-600 border-emerald-700 text-white'
                  : 'bg-white border-slate-200 text-slate-700 hover:border-emerald-400'
              }`}
            >
              ×{k}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/* =====================================================================
   ТЕМА 17: ПРАВИЛЬНЫЕ И НЕПРАВИЛЬНЫЕ ДРОБИ (СРАВНЕНИЕ С 1 ЦЕЛОЙ)
   ===================================================================== */
export function SceneProperImproper() {
  const [den, setDen] = useState(4);
  const [num, setNum] = useState(3);

  const relation = num < den ? '< 1' : num === den ? '= 1' : '> 1';
  const isProper = num < den;
  const barCount = Math.max(1, Math.ceil(num / den));

  function updateDen(nextDen: number) {
    playSound('click');
    setDen(nextDen);
    if (num > nextDen * 2 + 2) setNum(nextDen * 2);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold uppercase tracking-wide text-indigo-600">
          ⚖️ Сравнение дроби с 1 целой
        </span>
        <span
          className={`px-3 py-1 rounded-full text-xs font-extrabold ${
            isProper
              ? 'bg-emerald-500 text-white'
              : num === den
                ? 'bg-indigo-600 text-white'
                : 'bg-amber-500 text-white'
          }`}
        >
          {num}/{den} {relation} · {isProper ? 'Правильная' : 'Неправильная'}
        </span>
      </div>

      {/* Плитки целых единиц */}
      <div className="rounded-2xl bg-slate-50 border-2 border-slate-200 p-4 space-y-3">
        <div className="space-y-2.5">
          {Array.from({ length: barCount }, (_, bIdx) => {
            const filledInBar = Math.max(0, Math.min(den, num - bIdx * den));
            return (
              <div key={bIdx} className="space-y-1">
                <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
                  <span>Целая плитка #{bIdx + 1}</span>
                  <span className="font-mono">
                    {filledInBar}/{den}
                  </span>
                </div>
                <div
                  className="grid gap-1"
                  style={{ gridTemplateColumns: `repeat(${den}, minmax(0, 1fr))` }}
                >
                  {Array.from({ length: den }, (_, i) => (
                    <div
                      key={i}
                      className={`h-10 rounded-xl border-2 transition-all ${
                        i < filledInBar
                          ? isProper
                            ? 'bg-emerald-500 border-emerald-700'
                            : 'bg-amber-500 border-amber-700'
                          : 'bg-white border-slate-300'
                      }`}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        <div className="text-center text-xs font-bold text-slate-600">
          {isProper ? (
            <>
              Числитель (<strong>{num}</strong>) меньше знаменателя (<strong>{den}</strong>) — не хватает до 1 целой → дробь <strong>правильная</strong>.
            </>
          ) : num === den ? (
            <>
              Числитель равен знаменателю (<strong>{num}/{den} = 1</strong>) — дробь равна единице и считается <strong>неправильной</strong>!
            </>
          ) : (
            <>
              Числитель (<strong>{num}</strong>) больше знаменателя (<strong>{den}</strong>) — переполнили 1 целую плитку → дробь <strong>неправильная</strong>.
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-bold">
        <label className="p-2.5 rounded-xl bg-white border border-slate-200 space-y-1">
          <div className="flex justify-between">
            <span>Числитель:</span>
            <span className="font-mono text-indigo-700">{num}</span>
          </div>
          <input
            type="range"
            min={1}
            max={den * 2 + 2}
            value={num}
            onChange={(e) => setNum(Number(e.target.value))}
            className="w-full accent-indigo-600"
          />
        </label>

        <div className="p-2.5 rounded-xl bg-white border border-slate-200 flex items-center justify-between gap-2">
          <span>Знаменатель:</span>
          <div className="flex gap-1">
            {[3, 4, 5, 6].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => updateDen(d)}
                className={`w-8 h-8 rounded-lg font-mono text-xs font-extrabold border ${
                  den === d
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-slate-50 text-slate-700 border-slate-200'
                }`}
              >
                {d}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* =====================================================================
   ТЕМА 18: СМЕШАННЫЕ ЧИСЛА (УПАКОВКА КУСКОВ В ЦЕЛЫЕ ПИЦЦЫ)
   ===================================================================== */
export function SceneMixedConverter() {
  const [den, setDen] = useState(4);
  const [num, setNum] = useState(11);
  const [packed, setPacked] = useState(true);

  const whole = Math.floor(num / den);
  const rem = num % den;
  const g = rem > 0 ? gcd(rem, den) : 1;

  function changeDen(nextDen: number) {
    playSound('click');
    setDen(nextDen);
    setNum(nextDen * 2 + Math.min(nextDen - 1, 2));
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold uppercase tracking-wide text-indigo-600">
          📦 Перевод: Неправильная дробь ↔ Смешанное число
        </span>
        <span className="px-3 py-1 rounded-full bg-indigo-600 text-white font-mono text-sm font-black">
          {num}/{den} = {rem === 0 ? whole : `${whole} ${rem}/${den}`}
        </span>
      </div>

      <div className="rounded-2xl bg-slate-50 border-2 border-slate-200 p-4 space-y-3">
        {!packed ? (
          <div className="space-y-2 text-center animate-pop">
            <div className="flex flex-wrap justify-center gap-1.5">
              {Array.from({ length: num }, (_, i) => (
                <div
                  key={i}
                  className="px-2.5 py-2 rounded-xl bg-amber-100 border-2 border-amber-400 font-mono text-xs font-extrabold text-amber-900"
                >
                  1/{den}
                </div>
              ))}
            </div>
            <div className="text-xs font-bold text-slate-600">
              Россыпью лежит <strong>{num}</strong> долей по <strong>1/{den}</strong> (дробь{' '}
              <span className="font-mono">{num}/{den}</span>)
            </div>
          </div>
        ) : (
          <div className="space-y-3 animate-pop">
            <div className="flex flex-wrap items-center justify-center gap-3">
              {/* Целые блоки */}
              {Array.from({ length: whole }, (_, wIdx) => (
                <div
                  key={wIdx}
                  className="p-2 rounded-2xl bg-emerald-100 border-2 border-emerald-500 flex flex-col items-center gap-1"
                >
                  <div className="flex gap-1">
                    {Array.from({ length: den }, (_, j) => (
                      <div
                        key={j}
                        className="w-6 h-8 rounded-md bg-emerald-600 text-white text-[9px] font-bold flex items-center justify-center"
                      >
                        1/{den}
                      </div>
                    ))}
                  </div>
                  <span className="text-[11px] font-extrabold text-emerald-800">
                    1 целая ({den}/{den})
                  </span>
                </div>
              ))}

              {/* Остаток */}
              {rem > 0 && (
                <div className="p-2 rounded-2xl bg-indigo-50 border-2 border-dashed border-indigo-400 flex flex-col items-center gap-1">
                  <div className="flex gap-1">
                    {Array.from({ length: den }, (_, j) => (
                      <div
                        key={j}
                        className={`w-6 h-8 rounded-md border text-[9px] font-bold flex items-center justify-center ${
                          j < rem
                            ? 'bg-indigo-600 border-indigo-700 text-white'
                            : 'bg-white border-slate-300 text-slate-300'
                        }`}
                      >
                        {j < rem ? `1/${den}` : ''}
                      </div>
                    ))}
                  </div>
                  <span className="text-[11px] font-extrabold text-indigo-700">
                    Остаток: {rem}/{den}
                  </span>
                </div>
              )}
            </div>

            <div className="text-center text-xs font-bold text-slate-700 bg-white border border-slate-200 rounded-xl p-2.5 font-mono">
              {num} : {den} = <span className="text-emerald-700">{whole}</span> (ост.{' '}
              <span className="text-indigo-700">{rem}</span>) →{' '}
              <strong>
                {rem === 0
                  ? whole
                  : `${whole} и ${rem}/${den}${g > 1 ? ` = ${whole} и ${rem / g}/${den / g}` : ''}`}
              </strong>
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
          <div className="inline-flex items-center gap-1 px-2 py-1 rounded-xl bg-white border border-slate-200">
            <span className="text-slate-500">Числ.:</span>
            <button
              type="button"
              onClick={() => {
                playSound('click');
                setNum((v) => Math.max(den, v - 1));
              }}
              className="w-7 h-7 rounded-lg bg-slate-100 font-black"
            >
              −
            </button>
            <span className="w-7 text-center font-mono text-sm font-black">{num}</span>
            <button
              type="button"
              onClick={() => {
                playSound('click');
                setNum((v) => Math.min(den * 3 + den - 1, v + 1));
              }}
              className="w-7 h-7 rounded-lg bg-slate-100 font-black"
            >
              +
            </button>
          </div>

          <div className="inline-flex items-center gap-1">
            {[3, 4, 5].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => changeDen(d)}
                className={`px-2.5 py-1.5 rounded-xl font-mono text-xs font-extrabold border ${
                  den === d
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200'
                }`}
              >
                ÷{d}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            playSound('click');
            setPacked((v) => !v);
          }}
          className="btn-tactile px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 border-indigo-800 text-white text-xs font-extrabold"
        >
          {packed ? '✂️ Рассыпать на доли' : '📦 Собрать целые части'}
        </button>
      </div>
    </div>
  );
}

/* =====================================================================
   ТЕМА 19: ДРОБИ И СМЕШАННЫЕ ЧИСЛА НА КООРДИНАТНОМ ЛУЧЕ
   ===================================================================== */
export function SceneFractionRay() {
  const [den, setDen] = useState(4);
  const [stepIdx, setStepIdx] = useState(7);

  const maxUnits = 3;
  const totalTicks = maxUnits * den;
  const safeStep = Math.min(stepIdx, totalTicks);
  const whole = Math.floor(safeStep / den);
  const rem = safeStep % den;

  const mixedLabel =
    safeStep === 0
      ? '0'
      : rem === 0
        ? String(whole)
        : whole === 0
          ? `${rem}/${den}`
          : `${whole} ${rem}/${den}`;

  function changeDen(nextDen: number) {
    playSound('click');
    setDen(nextDen);
    setStepIdx(Math.min(nextDen * maxUnits, nextDen + 1));
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold uppercase tracking-wide text-indigo-600">
          📏 Нажми на любую отметку луча
        </span>
        <span className="px-3 py-1 rounded-full bg-indigo-600 text-white font-mono text-xs sm:text-sm font-black">
          M({safeStep}/{den}) = {mixedLabel}
        </span>
      </div>

      <div className="rounded-2xl bg-slate-50 border-2 border-slate-200 p-3 sm:p-4 overflow-x-auto">
        <svg viewBox="0 0 640 120" className="w-full min-w-[460px] h-auto select-none">
          <g className="text-slate-700">
            <line
              x1={32}
              y1={64}
              x2={606}
              y2={64}
              stroke="currentColor"
              strokeWidth={3}
              strokeLinecap="round"
            />
            <polygon points="620,64 604,56 604,72" fill="currentColor" />
          </g>

          {Array.from({ length: totalTicks + 1 }, (_, i) => {
            const x = 32 + (i / totalTicks) * 552;
            const isWhole = i % den === 0;
            const isSel = i === safeStep;

            return (
              <g
                key={i}
                onClick={() => {
                  playSound('click');
                  setStepIdx(i);
                }}
                className="cursor-pointer"
              >
                <line
                  x1={x}
                  y1={isWhole ? 50 : 57}
                  x2={x}
                  y2={isWhole ? 78 : 71}
                  className={isWhole ? 'text-slate-800' : 'text-slate-400'}
                  stroke="currentColor"
                  strokeWidth={isWhole ? 3 : 1.8}
                />
                <circle
                  cx={x}
                  cy={64}
                  r={isSel ? 9 : 13}
                  fill={isSel ? '#4F46E5' : 'transparent'}
                  className="hover:fill-indigo-400/35 transition"
                />
                {isSel && <circle cx={x} cy={64} r={3.8} fill="#FFFFFF" />}
                {isSel && (
                  <text
                    x={x}
                    y={28}
                    textAnchor="middle"
                    fontSize={13}
                    fontWeight={800}
                    fill="#4F46E5"
                  >
                    {safeStep}/{den}
                  </text>
                )}
                {isWhole && (
                  <text
                    x={x}
                    y={102}
                    textAnchor="middle"
                    fontSize={15}
                    fontWeight={800}
                    className="text-slate-800"
                    fill="currentColor"
                  >
                    {i / den}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
        <span className="text-slate-600">
          Единичный отрезок (от 0 до 1) разбит на <strong>{den}</strong> равных долей
        </span>
        <div className="flex gap-1">
          {[2, 3, 4, 5, 6].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => changeDen(d)}
              className={`px-2.5 py-1 rounded-xl font-mono text-xs font-extrabold border ${
                den === d
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200'
              }`}
            >
              1/{d}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
'use client';

import { useState } from 'react';
import { playSound } from '@/lib/audio/sound';
import { gcd, lcm } from '@/lib/math/utils';

function formatNiceFraction(n: number, d: number): string {
  if (n === 0) return '0';
  const g = gcd(n, d);
  const rn = n / g;
  const rd = d / g;
  if (rd === 1) return String(rn);
  if (rn > rd) {
    const w = Math.floor(rn / rd);
    const r = rn % rd;
    return `${w} ${r}/${rd}`;
  }
  return `${rn}/${rd}`;
}

/* =====================================================================
   ТЕМА 21: ОБЩИЙ ЗНАМЕНАТЕЛЬ И СРАВНЕНИЕ ДРОБЕЙ
   ===================================================================== */
const COMPARE_PRESETS: { n1: number; d1: number; n2: number; d2: number }[] = [
  { n1: 1, d1: 2, n2: 2, d2: 3 },
  { n1: 3, d1: 4, n2: 5, d2: 6 },
  { n1: 2, d1: 5, n2: 1, d2: 2 },
  { n1: 2, d1: 3, n2: 3, d2: 5 },
  { n1: 3, d1: 4, n2: 7, d2: 12 },
];

export function SceneCommonDenominator() {
  const [idx, setIdx] = useState(0);
  const [unified, setUnified] = useState(false);

  const { n1, d1, n2, d2 } = COMPARE_PRESETS[idx];
  const L = lcm(d1, d2);
  const k1 = L / d1;
  const k2 = L / d2;
  const m1 = n1 * k1;
  const m2 = n2 * k2;
  const sign = m1 < m2 ? '<' : m1 > m2 ? '>' : '=';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold uppercase tracking-wide text-indigo-600">
          ✂️ Режем обе полоски на одинаковые доли
        </span>
        <div className="flex flex-wrap gap-1">
          {COMPARE_PRESETS.map((p, i) => (
            <button
              key={i}
              type="button"
              onClick={() => {
                playSound('click');
                setIdx(i);
                setUnified(false);
              }}
              className={`px-2 py-1 rounded-xl font-mono text-xs font-extrabold border transition ${
                idx === i
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-indigo-400'
              }`}
            >
              {p.n1}/{p.d1} и {p.n2}/{p.d2}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-2xl bg-slate-50 border-2 border-slate-200 p-4 space-y-4">
        {/* Первая дробь */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-extrabold">
            <span className="text-indigo-700">
              Дробь 1{unified ? ` (×${k1})` : ''}
            </span>
            <span className="font-mono text-sm text-indigo-800">
              {unified ? `${n1}/${d1} = ${m1}/${L}` : `${n1}/${d1}`}
            </span>
          </div>
          <div
            className="grid gap-0.5"
            style={{
              gridTemplateColumns: `repeat(${unified ? L : d1}, minmax(0, 1fr))`,
            }}
          >
            {Array.from({ length: unified ? L : d1 }, (_, i) => (
              <div
                key={i}
                className={`h-11 rounded-lg border-2 flex items-center justify-center font-mono text-[10px] font-extrabold transition-all ${
                  i < (unified ? m1 : n1)
                    ? 'bg-indigo-600 border-indigo-700 text-white'
                    : 'bg-white border-slate-300 text-slate-300'
                }`}
              >
                {!unified && i < n1 ? `1/${d1}` : ''}
              </div>
            ))}
          </div>
        </div>

        {/* Вторая дробь */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-extrabold">
            <span className="text-emerald-700">
              Дробь 2{unified ? ` (×${k2})` : ''}
            </span>
            <span className="font-mono text-sm text-emerald-800">
              {unified ? `${n2}/${d2} = ${m2}/${L}` : `${n2}/${d2}`}
            </span>
          </div>
          <div
            className="grid gap-0.5"
            style={{
              gridTemplateColumns: `repeat(${unified ? L : d2}, minmax(0, 1fr))`,
            }}
          >
            {Array.from({ length: unified ? L : d2 }, (_, i) => (
              <div
                key={i}
                className={`h-11 rounded-lg border-2 flex items-center justify-center font-mono text-[10px] font-extrabold transition-all ${
                  i < (unified ? m2 : n2)
                    ? 'bg-emerald-500 border-emerald-700 text-white'
                    : 'bg-white border-slate-300 text-slate-300'
                }`}
              >
                {!unified && i < n2 ? `1/${d2}` : ''}
              </div>
            ))}
          </div>
        </div>

        {unified ? (
          <div className="p-3 rounded-xl bg-white border border-indigo-200 text-center space-y-1 animate-pop">
            <div className="font-mono text-base sm:text-lg font-black text-slate-900">
              {m1}/{L} <span className="text-indigo-600 mx-1">{sign}</span> {m2}/{L}
              <span className="text-slate-400 mx-2">⇒</span>
              {n1}/{d1} <span className="text-indigo-600 mx-1">{sign}</span> {n2}/{d2}
            </div>
            <div className="text-xs font-bold text-slate-600">
              Когда дольки стали одинаковыми (по 1/{L}), достаточно сравнить числители: {m1} {sign} {m2}!
            </div>
          </div>
        ) : (
          <div className="text-center text-xs font-bold text-slate-500">
            Сейчас куски разного размера ({d1} и {d2} долей). Нажми кнопку ниже, чтобы привести к НОЗ = {L}!
          </div>
        )}
      </div>

      <div className="flex justify-center">
        <button
          type="button"
          onClick={() => {
            playSound(unified ? 'click' : 'success');
            setUnified((v) => !v);
          }}
          className="btn-tactile px-5 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 border-indigo-800 text-white text-xs sm:text-sm font-extrabold"
        >
          {unified
            ? '↺ Вернуть разные доли'
            : `✨ Привести к общему знаменателю (НОЗ = ${L})`}
        </button>
      </div>
    </div>
  );
}

/* =====================================================================
   ТЕМА 22: СЛОЖЕНИЕ И ВЫЧИТАНИЕ ОБЫКНОВЕННЫХ ДРОБЕЙ
   ===================================================================== */
const ADD_SUB_PRESETS: {
  op: '+' | '-';
  n1: number;
  d1: number;
  n2: number;
  d2: number;
}[] = [
  { op: '+', n1: 1, d1: 2, n2: 1, d2: 3 },
  { op: '+', n1: 1, d1: 4, n2: 1, d2: 6 },
  { op: '+', n1: 2, d1: 3, n2: 1, d2: 4 },
  { op: '-', n1: 3, d1: 4, n2: 1, d2: 6 },
  { op: '-', n1: 2, d1: 3, n2: 1, d2: 2 },
  { op: '-', n1: 5, d1: 6, n2: 1, d2: 4 },
];

export function SceneFracAddSub() {
  const [presetIdx, setPresetIdx] = useState(0);
  const [stage, setStage] = useState<0 | 1 | 2>(0);

  const p = ADD_SUB_PRESETS[presetIdx];
  const L = lcm(p.d1, p.d2);
  const m1 = p.n1 * (L / p.d1);
  const m2 = p.n2 * (L / p.d2);
  const resTop = p.op === '+' ? m1 + m2 : m1 - m2;
  const reducedText = formatNiceFraction(resTop, L);

  function selectPreset(i: number) {
    playSound('click');
    setPresetIdx(i);
    setStage(0);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold uppercase tracking-wide text-indigo-600">
          🧩 Складываем и вычитаем дроби по шагам
        </span>
        <div className="flex flex-wrap gap-1">
          {ADD_SUB_PRESETS.map((item, i) => (
            <button
              key={i}
              type="button"
              onClick={() => selectPreset(i)}
              className={`px-2 py-1 rounded-xl font-mono text-xs font-extrabold border transition ${
                presetIdx === i
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-indigo-400'
              }`}
            >
              {item.n1}/{item.d1} {item.op} {item.n2}/{item.d2}
            </button>
          ))}
        </div>
      </div>

      {/* Индикатор 3 шагов */}
      <div className="grid grid-cols-3 gap-1.5 text-[11px] font-extrabold">
        {[
          '1. Разные доли',
          `2. Общий знам. (${L})`,
          p.op === '+' ? '3. Складываем' : '3. Вычитаем',
        ].map((label, sIdx) => (
          <button
            key={label}
            type="button"
            onClick={() => {
              playSound(sIdx === 2 ? 'success' : 'click');
              setStage(sIdx as 0 | 1 | 2);
            }}
            className={`py-2 px-2 rounded-xl border-2 transition ${
              stage === sIdx
                ? 'bg-indigo-600 border-indigo-700 text-white'
                : stage > sIdx
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                  : 'bg-white border-slate-200 text-slate-500'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="rounded-2xl bg-slate-50 border-2 border-slate-200 p-4 space-y-4">
        {stage < 2 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-extrabold text-indigo-700">
                <span>Первая дробь</span>
                <span className="font-mono">
                  {stage === 0 ? `${p.n1}/${p.d1}` : `${m1}/${L}`}
                </span>
              </div>
              <div
                className="grid gap-0.5"
                style={{
                  gridTemplateColumns: `repeat(${stage === 0 ? p.d1 : L}, minmax(0, 1fr))`,
                }}
              >
                {Array.from({ length: stage === 0 ? p.d1 : L }, (_, i) => (
                  <div
                    key={i}
                    className={`h-10 rounded-lg border-2 ${
                      i < (stage === 0 ? p.n1 : m1)
                        ? 'bg-indigo-600 border-indigo-700'
                        : 'bg-white border-slate-300'
                    }`}
                  />
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-extrabold text-emerald-700">
                <span>Вторая дробь ({p.op})</span>
                <span className="font-mono">
                  {stage === 0 ? `${p.n2}/${p.d2}` : `${m2}/${L}`}
                </span>
              </div>
              <div
                className="grid gap-0.5"
                style={{
                  gridTemplateColumns: `repeat(${stage === 0 ? p.d2 : L}, minmax(0, 1fr))`,
                }}
              >
                {Array.from({ length: stage === 0 ? p.d2 : L }, (_, i) => (
                  <div
                    key={i}
                    className={`h-10 rounded-lg border-2 ${
                      i < (stage === 0 ? p.n2 : m2)
                        ? p.op === '+'
                          ? 'bg-emerald-500 border-emerald-700'
                          : 'bg-rose-500 border-rose-700'
                        : 'bg-white border-slate-300'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-3 animate-pop">
            <div className="text-xs font-extrabold text-slate-600 text-center">
              Итоговая полоска (каждая долька = 1/{L}):
            </div>
            <div
              className="grid gap-0.5"
              style={{
                gridTemplateColumns: `repeat(${Math.max(L, resTop)}, minmax(0, 1fr))`,
              }}
            >
              {Array.from({ length: Math.max(L, resTop) }, (_, i) => {
                if (p.op === '+') {
                  const isFirst = i < m1;
                  const isSecond = i >= m1 && i < m1 + m2;
                  return (
                    <div
                      key={i}
                      className={`h-12 rounded-lg border-2 transition-all ${
                        isFirst
                          ? 'bg-indigo-600 border-indigo-700'
                          : isSecond
                            ? 'bg-emerald-500 border-emerald-700'
                            : 'bg-white border-slate-300'
                      }`}
                    />
                  );
                }

                // Для вычитания показываем оставшиеся и зачёркнутые
                const isRemaining = i < resTop;
                const isRemoved = i >= resTop && i < m1;
                return (
                  <div
                    key={i}
                    className={`h-12 rounded-lg border-2 flex items-center justify-center font-black text-xs transition-all ${
                      isRemaining
                        ? 'bg-indigo-600 border-indigo-700 text-white'
                        : isRemoved
                          ? 'bg-rose-100 border-rose-400 border-dashed text-rose-600'
                          : 'bg-white border-slate-300'
                    }`}
                  >
                    {isRemoved ? '✕' : ''}
                  </div>
                );
              })}
            </div>

            <div className="p-3 rounded-xl bg-white border border-emerald-300 text-center font-mono text-sm sm:text-base font-black text-slate-900">
              {p.n1}/{p.d1} {p.op} {p.n2}/{p.d2} = {m1}/{L} {p.op} {m2}/{L} ={' '}
              <span className="text-emerald-700">
                {resTop}/{L}
                {reducedText !== `${resTop}/${L}` ? ` = ${reducedText}` : ''}
              </span>
            </div>
          </div>
        )}
      </div>

      <div className="flex justify-center">
        <button
          type="button"
          onClick={() => {
            const next = ((stage + 1) % 3) as 0 | 1 | 2;
            playSound(next === 2 ? 'success' : 'click');
            setStage(next);
          }}
          className="btn-tactile px-5 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 border-indigo-800 text-white text-xs sm:text-sm font-extrabold"
        >
          {stage === 0
            ? `Шаг 2: Привести к знаменателю ${L} →`
            : stage === 1
              ? p.op === '+'
                ? 'Шаг 3: Соединить доли →'
                : 'Шаг 3: Убрать лишние доли →'
              : '↺ Повторить с начала'}
        </button>
      </div>
    </div>
  );
}

/* =====================================================================
   ТЕМА 23: СЛОЖЕНИЕ СМЕШАННЫХ ЧИСЕЛ (ПЕРЕПОЛНЕНИЕ ЧЕРЕЗ 1 ЦЕЛУЮ)
   ===================================================================== */
export function SceneMixedAddCarry() {
  const [den, setDen] = useState(5);
  const [w1, setW1] = useState(1);
  const [r1, setR1] = useState(3);
  const [w2, setW2] = useState(2);
  const [r2, setR2] = useState(4);
  const [packed, setPacked] = useState(false);

  const sumW = w1 + w2;
  const sumR = r1 + r2;
  const extraWhole = Math.floor(sumR / den);
  const remR = sumR % den;
  const finalW = sumW + extraWhole;
  const overflow = sumR >= den;

  function changeDen(nextDen: number) {
    playSound('click');
    setDen(nextDen);
    setR1(Math.max(1, nextDen - 1));
    setR2(Math.max(1, nextDen - 2));
    setPacked(false);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold uppercase tracking-wide text-indigo-600">
          📦 Сложение смешанных чисел и переход через 1
        </span>
        <span className="px-3 py-1 rounded-full bg-indigo-600 text-white font-mono text-xs sm:text-sm font-black">
          {w1} {r1}/{den} + {w2} {r2}/{den} ={' '}
          {remR === 0 ? finalW : `${finalW} ${remR}/${den}`}
        </span>
      </div>

      <div className="rounded-2xl bg-slate-50 border-2 border-slate-200 p-4 space-y-3">
        {!packed ? (
          <div className="space-y-3 animate-pop">
            {/* Сумма целых и сумма дробных отдельно */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3 rounded-2xl bg-white border border-emerald-200 space-y-2">
                <div className="text-xs font-extrabold text-emerald-700">
                  1) Целые плитки: {w1} + {w2} = {sumW}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {Array.from({ length: w1 }, (_, i) => (
                    <span
                      key={`w1-${i}`}
                      className="px-2.5 py-1.5 rounded-xl bg-emerald-600 text-white font-mono text-xs font-black"
                    >
                      1
                    </span>
                  ))}
                  {Array.from({ length: w2 }, (_, i) => (
                    <span
                      key={`w2-${i}`}
                      className="px-2.5 py-1.5 rounded-xl bg-teal-600 text-white font-mono text-xs font-black"
                    >
                      1
                    </span>
                  ))}
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-white border border-indigo-200 space-y-2">
                <div className="text-xs font-extrabold text-indigo-700">
                  2) Доли: {r1}/{den} + {r2}/{den} = {sumR}/{den}
                </div>
                <div className="flex flex-wrap gap-1">
                  {Array.from({ length: r1 }, (_, i) => (
                    <span
                      key={`r1-${i}`}
                      className="px-2 py-1 rounded-lg bg-indigo-500 text-white font-mono text-[11px] font-bold"
                    >
                      1/{den}
                    </span>
                  ))}
                  {Array.from({ length: r2 }, (_, i) => (
                    <span
                      key={`r2-${i}`}
                      className="px-2 py-1 rounded-lg bg-violet-500 text-white font-mono text-[11px] font-bold"
                    >
                      1/{den}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="text-center text-xs font-bold text-slate-600">
              {overflow ? (
                <span className="text-amber-700">
                  ⚠️ Внимание! Набралось <strong>{sumR}/{den}</strong> — это неправильная дробь! Нажми кнопку, чтобы упаковать новую целую.
                </span>
              ) : (
                <span>
                  Дробная часть {sumR}/{den} правильная — целых добавлять не нужно. Попробуй увеличить числители!
                </span>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-3 animate-pop">
            <div className="flex flex-wrap items-center justify-center gap-2">
              {Array.from({ length: sumW }, (_, i) => (
                <div
                  key={`base-${i}`}
                  className="px-3 py-2 rounded-xl bg-emerald-600 text-white font-mono text-xs font-black"
                >
                  1 целая
                </div>
              ))}
              {extraWhole > 0 && (
                <div className="px-3 py-2 rounded-xl bg-amber-500 text-white font-mono text-xs font-black ring-2 ring-amber-300 animate-pop">
                  +{extraWhole} новая целая ({den}/{den})!
                </div>
              )}
              {remR > 0 && (
                <div className="px-3 py-2 rounded-xl bg-indigo-100 border-2 border-indigo-400 text-indigo-900 font-mono text-xs font-black">
                  Остаток: {remR}/{den}
                </div>
              )}
            </div>

            <div className="p-2.5 rounded-xl bg-white border border-emerald-300 text-center font-mono text-sm font-black text-slate-900">
              {sumW} + {sumR}/{den} = {sumW} +{' '}
              {remR === 0 ? extraWhole : `${extraWhole} ${remR}/${den}`} ={' '}
              <span className="text-emerald-700">
                {formatNiceFraction(finalW * den + remR, den)}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Контролы чисел */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 px-2 py-1 rounded-xl bg-indigo-50 border border-indigo-200">
            <span className="text-indigo-700">1-е:</span>
            <button
              type="button"
              onClick={() => {
                playSound('click');
                setW1((v) => Math.max(1, v - 1));
                setPacked(false);
              }}
              className="w-6 h-6 rounded-md bg-white border border-indigo-200 font-black"
            >
              −
            </button>
            <span className="font-mono px-1">{w1}</span>
            <button
              type="button"
              onClick={() => {
                playSound('click');
                setW1((v) => Math.min(3, v + 1));
                setPacked(false);
              }}
              className="w-6 h-6 rounded-md bg-white border border-indigo-200 font-black"
            >
              +
            </button>
            <span className="text-slate-400 mx-0.5">|</span>
            <button
              type="button"
              onClick={() => {
                playSound('click');
                setR1((v) => Math.max(1, v - 1));
                setPacked(false);
              }}
              className="w-6 h-6 rounded-md bg-white border border-indigo-200 font-black"
            >
              −
            </button>
            <span className="font-mono px-1">
              {r1}/{den}
            </span>
            <button
              type="button"
              onClick={() => {
                playSound('click');
                setR1((v) => Math.min(den - 1, v + 1));
                setPacked(false);
              }}
              className="w-6 h-6 rounded-md bg-white border border-indigo-200 font-black"
            >
              +
            </button>
          </div>

          <div className="inline-flex items-center gap-1 px-2 py-1 rounded-xl bg-violet-50 border border-violet-200">
            <span className="text-violet-700">2-е:</span>
            <button
              type="button"
              onClick={() => {
                playSound('click');
                setW2((v) => Math.max(1, v - 1));
                setPacked(false);
              }}
              className="w-6 h-6 rounded-md bg-white border border-violet-200 font-black"
            >
              −
            </button>
            <span className="font-mono px-1">{w2}</span>
            <button
              type="button"
              onClick={() => {
                playSound('click');
                setW2((v) => Math.min(3, v + 1));
                setPacked(false);
              }}
              className="w-6 h-6 rounded-md bg-white border border-violet-200 font-black"
            >
              +
            </button>
            <span className="text-slate-400 mx-0.5">|</span>
            <button
              type="button"
              onClick={() => {
                playSound('click');
                setR2((v) => Math.max(1, v - 1));
                setPacked(false);
              }}
              className="w-6 h-6 rounded-md bg-white border border-violet-200 font-black"
            >
              −
            </button>
            <span className="font-mono px-1">
              {r2}/{den}
            </span>
            <button
              type="button"
              onClick={() => {
                playSound('click');
                setR2((v) => Math.min(den - 1, v + 1));
                setPacked(false);
              }}
              className="w-6 h-6 rounded-md bg-white border border-violet-200 font-black"
            >
              +
            </button>
          </div>

          <div className="inline-flex gap-1">
            {[4, 5, 6].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => changeDen(d)}
                className={`px-2 py-1 rounded-lg font-mono text-xs font-extrabold border ${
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
            playSound(packed ? 'click' : 'success');
            setPacked((v) => !v);
          }}
          className="btn-tactile px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 border-emerald-800 text-white text-xs font-extrabold"
        >
          {packed ? '↺ Показать по частям' : '📦 Упаковать целую часть'}
        </button>
      </div>
    </div>
  );
}

/* =====================================================================
   ТЕМА 24: ВЫЧИТАНИЕ СМЕШАННЫХ ЧИСЕЛ (ЗАЁМ 1 ЦЕЛОЙ — РАЗЛАМЫВАНИЕ ПЛИТКИ)
   ===================================================================== */
const BORROW_PRESETS: {
  label: string;
  w1: number;
  r1: number;
  w2: number;
  r2: number;
  d: number;
}[] = [
  { label: '3 1/4 − 1 3/4', w1: 3, r1: 1, w2: 1, r2: 3, d: 4 },
  { label: '4 − 2/5', w1: 4, r1: 0, w2: 0, r2: 2, d: 5 },
  { label: '4 2/5 − 1 4/5', w1: 4, r1: 2, w2: 1, r2: 4, d: 5 },
  { label: '3 1/6 − 1 5/6', w1: 3, r1: 1, w2: 1, r2: 5, d: 6 },
];

export function SceneMixedSubBorrow() {
  const [presetIdx, setPresetIdx] = useState(0);
  const [step, setStep] = useState<0 | 1 | 2>(0);

  const p = BORROW_PRESETS[presetIdx];
  const borrowedWhole = p.w1 - 1;
  const borrowedNum = p.r1 + p.d;
  const resWhole = borrowedWhole - p.w2;
  const resNum = borrowedNum - p.r2;
  const finalStr = formatNiceFraction(resWhole * p.d + resNum, p.d);

  function pickPreset(i: number) {
    playSound('click');
    setPresetIdx(i);
    setStep(0);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold uppercase tracking-wide text-amber-700">
          🔨 Заём единицы: разламываем 1 целую на доли
        </span>
        <div className="flex flex-wrap gap-1">
          {BORROW_PRESETS.map((item, i) => (
            <button
              key={item.label}
              type="button"
              onClick={() => pickPreset(i)}
              className={`px-2 py-1 rounded-xl font-mono text-xs font-extrabold border transition ${
                presetIdx === i
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-amber-400'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-2xl bg-slate-50 border-2 border-slate-200 p-4 space-y-4">
        {/* Визуал целых плиток */}
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          {Array.from({ length: step === 0 ? p.w1 : borrowedWhole }, (_, i) => {
            const crossedWhole = step === 2 && i >= resWhole;
            const highlightToBreak = step === 0 && i === p.w1 - 1;
            return (
              <div
                key={`wh-${i}`}
                className={`px-3 py-2.5 rounded-2xl border-2 font-mono text-xs font-black transition-all ${
                  crossedWhole
                    ? 'bg-rose-100 border-rose-400 border-dashed text-rose-600 line-through'
                    : highlightToBreak
                      ? 'bg-amber-100 border-amber-500 text-amber-950 ring-2 ring-amber-300'
                      : 'bg-emerald-600 border-emerald-700 text-white'
                }`}
              >
                {crossedWhole ? '✕ 1' : highlightToBreak ? '🔨 1 целая' : '1 целая'}
              </div>
            );
          })}

          {/* Разломленная целая + исходный остаток */}
          <div className="p-2 rounded-2xl bg-white border-2 border-indigo-200 flex flex-wrap items-center gap-1">
            {Array.from({ length: step === 0 ? p.r1 : borrowedNum }, (_, i) => {
              const isFromBreak = step >= 1 && i < p.d;
              const isSubtracted = step === 2 && i >= resNum;
              return (
                <div
                  key={`sl-${i}`}
                  className={`w-9 h-9 rounded-lg border-2 font-mono text-[10px] font-extrabold flex items-center justify-center transition-all animate-pop ${
                    isSubtracted
                      ? 'bg-rose-100 border-rose-400 border-dashed text-rose-600'
                      : isFromBreak
                        ? 'bg-amber-500 border-amber-700 text-white'
                        : 'bg-indigo-600 border-indigo-700 text-white'
                  }`}
                >
                  {isSubtracted ? '✕' : `1/${p.d}`}
                </div>
              );
            })}
            {step === 0 && p.r1 === 0 && (
              <span className="px-2 py-1 text-xs font-bold text-slate-400">
                0/{p.d} (долей нет!)
              </span>
            )}
          </div>
        </div>

        {/* Текстовое пояснение текущего шага */}
        <div className="p-3 rounded-xl bg-white border border-slate-200 text-center space-y-1">
          {step === 0 && (
            <div className="text-xs sm:text-sm font-bold text-slate-700">
              Нужно вычесть <strong className="font-mono text-rose-600">{p.r2}/{p.d}</strong>, но у нас всего{' '}
              <strong className="font-mono text-indigo-700">{p.r1}/{p.d}</strong> — не хватает!
              Займём оранжевую целую плитку и разломим её на <strong>{p.d} долей</strong>.
            </div>
          )}
          {step === 1 && (
            <div className="text-xs sm:text-sm font-bold text-amber-900 animate-pop">
              Разломили 1 целую ({p.d}/{p.d}): теперь у нас{' '}
              <span className="font-mono font-black text-indigo-700">
                {borrowedWhole} {borrowedNum}/{p.d}
              </span>
              . Из {borrowedNum} долей уже легко вычесть {p.r2}!
            </div>
          )}
          {step === 2 && (
            <div className="font-mono text-sm sm:text-base font-black text-emerald-700 animate-pop">
              {borrowedWhole} {borrowedNum}/{p.d} − {p.w2 > 0 ? `${p.w2} ` : ''}
              {p.r2}/{p.d} = {resWhole > 0 ? `${resWhole} ` : ''}
              {resNum}/{p.d}
              {finalStr !== `${resWhole > 0 ? `${resWhole} ` : ''}${resNum}/${p.d}`
                ? ` = ${finalStr}`
                : ''}
            </div>
          )}
        </div>
      </div>

      <div className="flex justify-center gap-2">
        <button
          type="button"
          onClick={() => {
            const next = ((step + 1) % 3) as 0 | 1 | 2;
            playSound(next === 2 ? 'celebrate' : 'click');
            setStep(next);
          }}
          className={`btn-tactile px-5 py-2.5 rounded-2xl text-xs sm:text-sm font-extrabold text-white ${
            step === 0
              ? 'bg-amber-500 hover:bg-amber-600 border-amber-700'
              : step === 1
                ? 'bg-emerald-600 hover:bg-emerald-700 border-emerald-800'
                : 'bg-slate-800 hover:bg-slate-900 border-slate-950'
          }`}
        >
          {step === 0
            ? `🔨 Разломить 1 целую на ${p.d}/${p.d}`
            : step === 1
              ? `✂️ Вычесть ${p.w2 > 0 ? `${p.w2} ` : ''}${p.r2}/${p.d}`
              : '↺ Показать заново'}
        </button>
      </div>
    </div>
  );
}

/* =====================================================================
   ТЕМА 25: УМНОЖЕНИЕ ДРОБЕЙ ЧЕРЕЗ СЕТКУ ПЛОЩАДЕЙ
   ===================================================================== */
export function SceneFracMultiplyGrid() {
  const [n1, setN1] = useState(2);
  const [d1, setD1] = useState(3);
  const [n2, setN2] = useState(3);
  const [d2, setD2] = useState(4);

  const totalCells = d1 * d2;
  const overlapCells = n1 * n2;
  const reduced = formatNiceFraction(overlapCells, totalCells);

  function setSafeD1(next: number) {
    playSound('click');
    setD1(next);
    if (n1 >= next) setN1(next - 1);
  }

  function setSafeD2(next: number) {
    playSound('click');
    setD2(next);
    if (n2 >= next) setN2(next - 1);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold uppercase tracking-wide text-indigo-600">
          🟦 Умножение дробей как часть от части (сетка)
        </span>
        <span className="px-3 py-1 rounded-full bg-violet-600 text-white font-mono text-xs sm:text-sm font-black">
          {n1}/{d1} · {n2}/{d2} = {overlapCells}/{totalCells}
          {reduced !== `${overlapCells}/${totalCells}` ? ` = ${reduced}` : ''}
        </span>
      </div>

      <div className="rounded-2xl bg-slate-50 border-2 border-slate-200 p-4 flex flex-col items-center gap-3">
        {/* Квадратная сетка d1 колонок × d2 строк */}
        <div
          className="grid gap-1 p-2 rounded-2xl bg-white border-2 border-slate-300 shadow-xs"
          style={{ gridTemplateColumns: `repeat(${d1}, 38px)` }}
        >
          {Array.from({ length: totalCells }, (_, idx) => {
            const col = idx % d1;
            const row = Math.floor(idx / d1);
            const inFirst = col < n1;
            const inSecond = row < n2;
            const inBoth = inFirst && inSecond;

            let cellCls = 'bg-slate-100 border-slate-200 text-slate-300';
            if (inBoth) {
              cellCls =
                'bg-violet-600 border-violet-800 text-white shadow-xs scale-[1.03]';
            } else if (inFirst) {
              cellCls = 'bg-indigo-100 border-indigo-300 text-indigo-500';
            } else if (inSecond) {
              cellCls = 'bg-emerald-100 border-emerald-300 text-emerald-600';
            }

            return (
              <div
                key={idx}
                className={`w-[38px] h-[34px] rounded-lg border-2 flex items-center justify-center text-xs font-black transition-all ${cellCls}`}
              >
                {inBoth ? '✓' : ''}
              </div>
            );
          })}
        </div>

        <div className="text-center text-xs font-bold text-slate-600">
          Всего клеток: <strong>{d1} · {d2} = {totalCells}</strong> (знаменатель).
          На пересечении <span className="text-indigo-600">{n1} столб.</span> и{' '}
          <span className="text-emerald-600">{n2} строк</span> — ровно{' '}
          <strong className="text-violet-700">{n1} · {n2} = {overlapCells} клеток</strong>!
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-bold">
        <div className="p-3 rounded-xl bg-indigo-50/70 border border-indigo-200 space-y-2">
          <div className="flex justify-between">
            <span className="text-indigo-800">1-я дробь (столбцы):</span>
            <span className="font-mono text-indigo-700 font-black">
              {n1}/{d1}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span>Числ. ({n1}):</span>
            <input
              type="range"
              min={1}
              max={d1 - 1}
              value={n1}
              onChange={(e) => setN1(Number(e.target.value))}
              className="w-28 accent-indigo-600"
            />
          </div>
          <div className="flex items-center justify-between gap-1">
            <span>Знам.:</span>
            <div className="flex gap-1">
              {[2, 3, 4, 5, 6].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setSafeD1(d)}
                  className={`w-7 h-7 rounded-lg font-mono text-xs font-extrabold border ${
                    d1 === d
                      ? 'bg-indigo-600 text-white border-indigo-700'
                      : 'bg-white text-slate-700 border-indigo-200'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-2">
          <div className="flex justify-between">
            <span className="text-emerald-800">2-я дробь (строки):</span>
            <span className="font-mono text-emerald-700 font-black">
              {n2}/{d2}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span>Числ. ({n2}):</span>
            <input
              type="range"
              min={1}
              max={d2 - 1}
              value={n2}
              onChange={(e) => setN2(Number(e.target.value))}
              className="w-28 accent-emerald-600"
            />
          </div>
          <div className="flex items-center justify-between gap-1">
            <span>Знам.:</span>
            <div className="flex gap-1">
              {[2, 3, 4, 5, 6].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setSafeD2(d)}
                  className={`w-7 h-7 rounded-lg font-mono text-xs font-extrabold border ${
                    d2 === d
                      ? 'bg-emerald-600 text-white border-emerald-700'
                      : 'bg-white text-slate-700 border-emerald-200'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* =====================================================================
   ТЕМА 26: ВЗАИМНО ОБРАТНЫЕ ЧИСЛА (ЭФФЕКТ ПЕРЕВОРОТА)
   ===================================================================== */
const RECIP_PRESETS: {
  id: string;
  label: string;
  prepText: string | null;
  top: number;
  bot: number;
}[] = [
  { id: 'f1', label: '3/5', prepText: null, top: 3, bot: 5 },
  { id: 'f2', label: '7/4', prepText: null, top: 7, bot: 4 },
  { id: 'n1', label: '6', prepText: '6 = 6/1', top: 6, bot: 1 },
  { id: 'm1', label: '1 2/3', prepText: '1 2/3 = 5/3', top: 5, bot: 3 },
  { id: 'm2', label: '2 1/4', prepText: '2 1/4 = 9/4', top: 9, bot: 4 },
];

export function SceneReciprocalFlip() {
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const item = RECIP_PRESETS[idx];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold uppercase tracking-wide text-indigo-600">
          🔄 Взаимно обратные числа (произведение = 1)
        </span>
        <div className="flex flex-wrap gap-1">
          {RECIP_PRESETS.map((p, i) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                playSound('click');
                setIdx(i);
                setFlipped(false);
              }}
              className={`px-2.5 py-1 rounded-xl font-mono text-xs font-extrabold border ${
                idx === i
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <div className="min-h-[150px] rounded-2xl bg-slate-50 border-2 border-slate-200 p-4 flex flex-col items-center justify-center gap-3">
        {item.prepText && (
          <div className="px-3 py-1 rounded-xl bg-amber-50 border border-amber-200 text-xs font-extrabold text-amber-900">
            Шаг 1: переводим в неправильную дробь → <span className="font-mono">{item.prepText}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-center gap-4">
          {/* Исходная дробь */}
          <div className="w-20 p-2 rounded-2xl bg-white border-2 border-indigo-300 flex flex-col items-center font-mono text-xl font-black shadow-xs">
            <span className="text-indigo-700">{item.top}</span>
            <span className="w-10 h-0.5 bg-slate-800 my-1" />
            <span className="text-emerald-700">{item.bot}</span>
          </div>

          {flipped ? (
            <>
              <span className="text-2xl font-black text-slate-400">·</span>

              {/* Перевёрнутая дробь */}
              <div className="w-20 p-2 rounded-2xl bg-emerald-50 border-2 border-emerald-400 flex flex-col items-center font-mono text-xl font-black shadow-xs animate-pop">
                <span className="text-emerald-700">{item.bot}</span>
                <span className="w-10 h-0.5 bg-slate-800 my-1" />
                <span className="text-indigo-700">{item.top}</span>
              </div>

              <span className="text-2xl font-black text-slate-400">=</span>

              <div className="px-4 py-3 rounded-2xl bg-emerald-600 text-white font-mono text-2xl font-black shadow-sm animate-pop">
                1
              </div>
            </>
          ) : (
            <div className="text-xs font-bold text-slate-500 max-w-[200px]">
              Нажми кнопку — поменяем числитель и знаменатель местами!
            </div>
          )}
        </div>

        {flipped && (
          <div className="text-xs font-bold text-emerald-800 text-center">
            Числа <strong>{item.top}</strong> и <strong>{item.bot}</strong> сокращаются крест-накрест — всегда получается ровно <strong>1</strong>!
          </div>
        )}
      </div>

      <div className="flex justify-center">
        <button
          type="button"
          onClick={() => {
            playSound(flipped ? 'click' : 'success');
            setFlipped((v) => !v);
          }}
          className="btn-tactile px-5 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 border-indigo-800 text-white text-xs sm:text-sm font-extrabold"
        >
          {flipped ? '↺ Сбросить' : '🔄 Найти обратное число'}
        </button>
      </div>
    </div>
  );
}

/* =====================================================================
   ТЕМА 27: ДЕЛЕНИЕ ОБЫКНОВЕННЫХ ДРОБЕЙ
   ===================================================================== */
const DIV_ALGO_PRESETS = [
  { n1: 3, d1: 4, n2: 2, d2: 5 },
  { n1: 2, d1: 3, n2: 4, d2: 5 },
  { n1: 5, d1: 6, n2: 1, d2: 2 },
  { n1: 4, d1: 5, n2: 2, d2: 3 },
];

export function SceneFracDivision() {
  const [mode, setMode] = useState<'meaning' | 'rule'>('meaning');

  // Режим 1: Сколько дробей 1/d поместится в whole целых?
  const [whole, setWhole] = useState(2);
  const [pieceDen, setPieceDen] = useState(3);

  // Режим 2: Алгоритм «Оставить → Умножить → Перевернуть»
  const [algoIdx, setAlgoIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const cur = DIV_ALGO_PRESETS[algoIdx];
  const ansTop = cur.n1 * cur.d2;
  const ansBot = cur.d1 * cur.n2;
  const niceAns = formatNiceFraction(ansTop, ansBot);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold uppercase tracking-wide text-indigo-600">
          ✂️ Деление дробей: смысл и правило
        </span>
        <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200">
          <button
            type="button"
            onClick={() => {
              playSound('click');
              setMode('meaning');
            }}
            className={`px-2.5 py-1 rounded-lg text-xs font-extrabold transition ${
              mode === 'meaning' ? 'bg-indigo-600 text-white' : 'text-slate-600'
            }`}
          >
            Почему ответ растёт?
          </button>
          <button
            type="button"
            onClick={() => {
              playSound('click');
              setMode('rule');
            }}
            className={`px-2.5 py-1 rounded-lg text-xs font-extrabold transition ${
              mode === 'rule' ? 'bg-emerald-600 text-white' : 'text-slate-600'
            }`}
          >
            Правило переворота
          </button>
        </div>
      </div>

      {mode === 'meaning' ? (
        <div className="space-y-4">
          <div className="rounded-2xl bg-slate-50 border-2 border-slate-200 p-4 space-y-3">
            <div className="text-center font-mono text-lg sm:text-xl font-black text-slate-900">
              {whole} : 1/{pieceDen} ={' '}
              <span className="text-indigo-600">{whole * pieceDen}</span>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3">
              {Array.from({ length: whole }, (_, wIdx) => (
                <div
                  key={wIdx}
                  className="p-2 rounded-2xl bg-white border-2 border-indigo-200 flex gap-1"
                >
                  {Array.from({ length: pieceDen }, (_, pIdx) => (
                    <div
                      key={pIdx}
                      className="w-9 h-10 rounded-lg bg-indigo-600 text-white font-mono text-[10px] font-extrabold flex items-center justify-center"
                    >
                      1/{pieceDen}
                    </div>
                  ))}
                </div>
              ))}
            </div>

            <div className="text-center text-xs font-bold text-slate-600">
              В <strong>{whole}</strong> целых плитках помещается ровно{' '}
              <strong>
                {whole} · {pieceDen} = {whole * pieceDen}
              </strong>{' '}
              кусочков по <strong>1/{pieceDen}</strong>! Вот почему делить на дробь = умножать на перевёрнутую.
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
            <div className="flex items-center gap-1.5">
              <span className="text-slate-500">Целых:</span>
              {[1, 2, 3].map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => {
                    playSound('click');
                    setWhole(w);
                  }}
                  className={`w-8 h-8 rounded-lg font-mono text-xs font-extrabold border ${
                    whole === w
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200'
                  }`}
                >
                  {w}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-slate-500">Размер кусочка:</span>
              {[2, 3, 4, 5].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => {
                    playSound('click');
                    setPieceDen(d);
                  }}
                  className={`px-2.5 py-1 rounded-lg font-mono text-xs font-extrabold border ${
                    pieceDen === d
                      ? 'bg-indigo-600 text-white border-indigo-700'
                      : 'bg-white text-slate-700 border-slate-200'
                  }`}
                >
                  1/{d}
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap justify-center gap-1.5">
            {DIV_ALGO_PRESETS.map((p, i) => (
              <button
                key={i}
                type="button"
                onClick={() => {
                  playSound('click');
                  setAlgoIdx(i);
                  setFlipped(false);
                }}
                className={`px-2.5 py-1 rounded-xl font-mono text-xs font-extrabold border ${
                  algoIdx === i
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200'
                }`}
              >
                {p.n1}/{p.d1} : {p.n2}/{p.d2}
              </button>
            ))}
          </div>

          <div className="rounded-2xl bg-slate-50 border-2 border-slate-200 p-4 flex flex-col items-center gap-3">
            <div className="flex flex-wrap items-center justify-center gap-3 font-mono text-lg sm:text-xl font-black">
              <div className="px-3.5 py-2 rounded-2xl bg-white border-2 border-indigo-300 text-indigo-800">
                {cur.n1}/{cur.d1}
                <div className="text-[9px] font-sans font-bold text-slate-400 text-center">
                  Оставляем
                </div>
              </div>

              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center text-xl font-black transition-all ${
                  flipped
                    ? 'bg-emerald-600 text-white scale-110'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                {flipped ? '·' : ':'}
              </div>

              <div
                className={`px-3.5 py-2 rounded-2xl border-2 transition-all ${
                  flipped
                    ? 'bg-emerald-50 border-emerald-500 text-emerald-800 animate-pop'
                    : 'bg-white border-slate-300 text-slate-800'
                }`}
              >
                {flipped ? `${cur.d2}/${cur.n2}` : `${cur.n2}/${cur.d2}`}
                <div className="text-[9px] font-sans font-bold text-center opacity-70">
                  {flipped ? 'Перевернули!' : 'Делитель'}
                </div>
              </div>

              {flipped && (
                <>
                  <span className="text-slate-400">=</span>
                  <div className="px-4 py-2 rounded-2xl bg-indigo-600 text-white animate-pop">
                    {niceAns}
                  </div>
                </>
              )}
            </div>

            {flipped && (
              <div className="text-xs font-bold text-slate-600 font-mono">
                ({cur.n1} · {cur.d2}) / ({cur.d1} · {cur.n2}) = {ansTop}/{ansBot}
                {niceAns !== `${ansTop}/${ansBot}` ? ` = ${niceAns}` : ''}
              </div>
            )}
          </div>

          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => {
                playSound(flipped ? 'click' : 'success');
                setFlipped((v) => !v);
              }}
              className="btn-tactile px-5 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 border-emerald-800 text-white text-xs sm:text-sm font-extrabold"
            >
              {flipped
                ? '↺ Вернуть знак деления'
                : '🔄 Заменить «:» на «·» и перевернуть делитель'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
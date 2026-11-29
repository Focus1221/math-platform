'use client';

import { useState } from 'react';
import { playSound } from '@/lib/audio/sound';
import { gcd } from '@/lib/math/utils';

/* =====================================================================
   ТЕМА 29: ДРОБЬ ОТ ЧИСЛА И ЧИСЛО ПО ЕГО ДРОБИ
   ===================================================================== */
export function SceneFractionPartsBar() {
  const [mode, setMode] = useState<'of' | 'by'>('of');
  const [den, setDen] = useState(5);
  const [num, setNum] = useState(3);
  const [unitVal, setUnitVal] = useState(20);

  const total = den * unitVal;
  const part = num * unitVal;

  function changeDen(nextDen: number) {
    playSound('click');
    setDen(nextDen);
    if (num >= nextDen) setNum(nextDen - 1);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold uppercase tracking-wide text-indigo-600">
          🎯 Схема «Целое и его части»
        </span>
        <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200">
          <button
            type="button"
            onClick={() => {
              playSound('click');
              setMode('of');
            }}
            className={`px-2.5 py-1 rounded-lg text-xs font-extrabold transition ${
              mode === 'of' ? 'bg-indigo-600 text-white' : 'text-slate-600'
            }`}
          >
            Дробь от числа
          </button>
          <button
            type="button"
            onClick={() => {
              playSound('click');
              setMode('by');
            }}
            className={`px-2.5 py-1 rounded-lg text-xs font-extrabold transition ${
              mode === 'by' ? 'bg-emerald-600 text-white' : 'text-slate-600'
            }`}
          >
            Число по дроби
          </button>
        </div>
      </div>

      <div className="rounded-2xl bg-slate-50 border-2 border-slate-200 p-4 space-y-3">
        <div className="flex items-center justify-between text-xs font-extrabold">
          <span className="text-slate-600">
            Всё целое ({den} долей):{' '}
            <strong className={mode === 'by' ? 'text-emerald-700' : 'text-slate-900'}>
              {total}
            </strong>
          </span>
          <span className="text-indigo-700">
            Выделено {num}/{den} = <strong>{part}</strong>
          </span>
        </div>

        <div
          className="grid gap-1.5"
          style={{ gridTemplateColumns: `repeat(${den}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: den }, (_, i) => {
            const active = i < num;
            return (
              <button
                key={i}
                type="button"
                onClick={() => {
                  playSound('click');
                  setNum(Math.max(1, Math.min(den - 1, i + 1)));
                }}
                className={`h-14 rounded-xl border-2 flex flex-col items-center justify-center transition ${
                  active
                    ? mode === 'of'
                      ? 'bg-indigo-600 border-indigo-700 text-white'
                      : 'bg-emerald-600 border-emerald-700 text-white'
                    : 'bg-white border-slate-300 text-slate-600 hover:border-indigo-400'
                }`}
              >
                <span className="font-mono text-sm font-black">{unitVal}</span>
                <span className="text-[9px] font-bold opacity-80">1/{den}</span>
              </button>
            );
          })}
        </div>

        <div className="p-3 rounded-xl bg-white border border-slate-200 text-center space-y-1">
          {mode === 'of' ? (
            <>
              <div className="text-xs font-bold text-slate-500">
                Известно целое ({total}), ищем часть ({num}/{den}):
              </div>
              <div className="font-mono text-sm sm:text-base font-black text-indigo-700">
                {total} : {den} · {num} = {unitVal} · {num} = {part}
              </div>
            </>
          ) : (
            <>
              <div className="text-xs font-bold text-slate-500">
                Известна часть ({num}/{den} = {part}), ищем всё целое:
              </div>
              <div className="font-mono text-sm sm:text-base font-black text-emerald-700">
                {part} : {num} · {den} = {unitVal} · {den} = {total}
              </div>
            </>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
        <div className="flex items-center gap-1">
          <span className="text-slate-500 mr-1">Долей:</span>
          {[4, 5, 6, 8].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => changeDen(d)}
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

        <div className="flex items-center gap-1">
          <span className="text-slate-500 mr-1">1 доля =</span>
          {[10, 20, 50, 100].map((u) => (
            <button
              key={u}
              type="button"
              onClick={() => {
                playSound('click');
                setUnitVal(u);
              }}
              className={`px-2.5 py-1.5 rounded-lg font-mono text-xs font-extrabold border ${
                unitVal === u
                  ? 'bg-indigo-600 text-white border-indigo-700'
                  : 'bg-white text-slate-700 border-slate-200'
              }`}
            >
              {u}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/* =====================================================================
   ТЕМА 30: ЗАДАЧИ НА СОВМЕСТНУЮ РАБОТУ (ДВЕ ТРУБЫ И БАССЕЙН)
   ===================================================================== */
const PIPE_PRESETS: { t1: number; t2: number; together: number }[] = [
  { t1: 3, t2: 6, together: 2 },
  { t1: 4, t2: 12, together: 3 },
  { t1: 6, t2: 12, together: 4 },
  { t1: 10, t2: 15, together: 6 },
];

export function SceneJointWorkPipes() {
  const [presetIdx, setPresetIdx] = useState(0);
  const [hour, setHour] = useState(1);

  const p = PIPE_PRESETS[presetIdx];
  const pct1 = Math.min(100, (hour / p.t1) * 100);
  const pct2 = Math.min(100 - pct1, (hour / p.t2) * 100);
  const totalPct = Math.min(100, Math.round(pct1 + pct2));
  const isFull = hour >= p.together;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold uppercase tracking-wide text-indigo-600">
          🚰 Бассейн и две трубы (скорости складываются!)
        </span>
        <div className="flex flex-wrap gap-1">
          {PIPE_PRESETS.map((item, i) => (
            <button
              key={i}
              type="button"
              onClick={() => {
                playSound('click');
                setPresetIdx(i);
                setHour(1);
              }}
              className={`px-2.5 py-1 rounded-xl font-mono text-xs font-extrabold border ${
                presetIdx === i
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200'
              }`}
            >
              {item.t1}ч и {item.t2}ч
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-2xl bg-slate-50 border-2 border-slate-200 p-4 space-y-3.5">
        <div className="grid grid-cols-2 gap-2 text-xs font-bold">
          <div className="p-2.5 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-900">
            Труба 1: весь бак за <strong>{p.t1} ч</strong> → за 1 ч наливает{' '}
            <strong className="font-mono">1/{p.t1}</strong>
          </div>
          <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900">
            Труба 2: весь бак за <strong>{p.t2} ч</strong> → за 1 ч наливает{' '}
            <strong className="font-mono">1/{p.t2}</strong>
          </div>
        </div>

        {/* Резервуар с двумя вкладами */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-extrabold">
            <span className="text-slate-600">Прошло времени: {hour} ч</span>
            <span className={isFull ? 'text-emerald-600' : 'text-indigo-700'}>
              {isFull ? '✓ Бассейн полный (100%)!' : `Заполнено: ${totalPct}%`}
            </span>
          </div>
          <div className="h-12 w-full rounded-2xl bg-white border-2 border-slate-300 overflow-hidden flex shadow-inner">
            <div
              className="h-full bg-indigo-500 transition-all duration-300 flex items-center justify-center text-white text-[11px] font-extrabold overflow-hidden"
              style={{ width: `${pct1}%` }}
            >
              {pct1 >= 16 ? `${hour}/${p.t1}` : ''}
            </div>
            <div
              className="h-full bg-emerald-500 transition-all duration-300 flex items-center justify-center text-white text-[11px] font-extrabold overflow-hidden"
              style={{ width: `${pct2}%` }}
            >
              {pct2 >= 16 ? `${hour}/${p.t2}` : ''}
            </div>
          </div>
        </div>

        <div className="p-2.5 rounded-xl bg-white border border-slate-200 text-center font-mono text-xs sm:text-sm font-black text-slate-900">
          За 1 ч вместе: 1/{p.t1} + 1/{p.t2} = 1/{p.together} → весь бак за{' '}
          <span className="text-emerald-700">{p.together} ч</span>!
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2">
        <span className="text-xs font-bold text-slate-500">Включить обе трубы на:</span>
        {Array.from({ length: p.together }, (_, i) => i + 1).map((h) => (
          <button
            key={h}
            type="button"
            onClick={() => {
              playSound(h === p.together ? 'celebrate' : 'click');
              setHour(h);
            }}
            className={`px-3.5 py-1.5 rounded-xl font-mono text-xs font-extrabold border-2 transition ${
              hour === h
                ? h === p.together
                  ? 'bg-emerald-600 border-emerald-700 text-white'
                  : 'bg-indigo-600 border-indigo-700 text-white'
                : 'bg-white border-slate-200 text-slate-700'
            }`}
          >
            {h} ч
          </button>
        ))}
      </div>
    </div>
  );
}

/* =====================================================================
   ТЕМА 31: ДЕСЯТИЧНАЯ ДРОБЬ. РАЗРЯДЫ ПОСЛЕ ЗАПЯТОЙ
   ===================================================================== */
export function SceneDecimalPlaceValue() {
  const [ones, setOnes] = useState(3);
  const [d1, setD1] = useState(0);
  const [d2, setD2] = useState(5);
  const [d3, setD3] = useState(0);

  function step(val: number, delta: number, setter: (v: number) => void) {
    playSound('click');
    const next = val + delta;
    setter(next < 0 ? 9 : next > 9 ? 0 : next);
  }

  const rawText = `${ones},${d1}${d2}${d3}`;
  const cleanText = rawText.replace(/0+$/, '').replace(/,$/, '');
  const hasTrailingZero = rawText !== cleanText;
  const hasInnerZero = d1 === 0 && (d2 > 0 || d3 > 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold uppercase tracking-wide text-indigo-600">
          🔢 Разряды десятичной дроби
        </span>
        <span className="px-3 py-1 rounded-full bg-slate-900 text-white font-mono text-base font-black">
          {rawText}
          {hasTrailingZero ? ` = ${cleanText}` : ''}
        </span>
      </div>

      <div className="flex items-stretch justify-center gap-1.5 sm:gap-2.5">
        {(
          [
            { label: 'Целые', sub: '1', val: ones, set: setOnes, cls: 'bg-slate-50 border-slate-300 text-slate-900' },
            { label: 'Десятые', sub: '1/10', val: d1, set: setD1, cls: 'bg-indigo-50/70 border-indigo-300 text-indigo-900' },
            { label: 'Сотые', sub: '1/100', val: d2, set: setD2, cls: 'bg-emerald-50/70 border-emerald-300 text-emerald-900' },
            { label: 'Тысячные', sub: '1/1000', val: d3, set: setD3, cls: 'bg-amber-50/70 border-amber-300 text-amber-900' },
          ] as const
        ).map((col, idx) => (
          <div key={col.label} className="contents">
            {idx === 1 && (
              <div className="flex items-center justify-center font-mono text-4xl font-black text-rose-600 px-0.5 self-center">
                ,
              </div>
            )}
            <div
              className={`flex-1 max-w-[92px] rounded-2xl border-2 p-2 flex flex-col items-center gap-1.5 ${col.cls}`}
            >
              <span className="text-[10px] font-extrabold uppercase text-center leading-tight">
                {col.label}
              </span>
              <button
                type="button"
                onClick={() => step(col.val, 1, col.set)}
                className="w-full py-0.5 rounded-lg bg-white/85 hover:bg-white border border-black/10 text-xs font-black"
              >
                ▲
              </button>
              <span className="font-mono text-2xl sm:text-3xl font-black tabular-nums">
                {col.val}
              </span>
              <button
                type="button"
                onClick={() => step(col.val, -1, col.set)}
                className="w-full py-0.5 rounded-lg bg-white/85 hover:bg-white border border-black/10 text-xs font-black"
              >
                ▼
              </button>
              <span className="font-mono text-[10px] font-bold opacity-75">
                {col.sub}
              </span>
            </div>
          </div>
        ))}
      </div>

      <div className="px-3.5 py-2.5 rounded-2xl bg-indigo-50/70 border border-indigo-200 text-xs font-bold text-indigo-900">
        {hasTrailingZero ? (
          <>
            ✨ Нули <strong>в самом конце</strong> после запятой можно отбрасывать: <span className="font-mono">{rawText} = {cleanText}</span>!
          </>
        ) : hasInnerZero ? (
          <>
            🛡️ Ноль <strong>внутри</strong> после запятой убирать нельзя — он держит разряд десятых!
          </>
        ) : (
          <>
            Каждая следующая позиция вправо в <strong>10 раз меньше</strong> предыдущей: десятые → сотые → тысячные.
          </>
        )}
      </div>
    </div>
  );
}

/* =====================================================================
   ТЕМА 32: ПЕРЕВОД ДЕСЯТИЧНОЙ ↔ ОБЫКНОВЕННОЙ ДРОБИ
   ===================================================================== */
const BRIDGE_ITEMS = [
  { dec: '0,5', rawN: 5, rawD: 10 },
  { dec: '0,25', rawN: 25, rawD: 100 },
  { dec: '0,75', rawN: 75, rawD: 100 },
  { dec: '0,4', rawN: 4, rawD: 10 },
  { dec: '0,35', rawN: 35, rawD: 100 },
  { dec: '0,125', rawN: 125, rawD: 1000 },
];

export function SceneDecimalFracBridge() {
  const [idx, setIdx] = useState(1);
  const [step, setStep] = useState<0 | 1 | 2>(2);

  const item = BRIDGE_ITEMS[idx];
  const g = gcd(item.rawN, item.rawD);
  const redN = item.rawN / g;
  const redD = item.rawD / g;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold uppercase tracking-wide text-indigo-600">
          🌉 Мост: Десятичная ↔ Обыкновенная
        </span>
        <div className="flex flex-wrap gap-1">
          {BRIDGE_ITEMS.map((b, i) => (
            <button
              key={b.dec}
              type="button"
              onClick={() => {
                playSound('click');
                setIdx(i);
                setStep(0);
              }}
              className={`px-2.5 py-1 rounded-xl font-mono text-xs font-extrabold border ${
                idx === i
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200'
              }`}
            >
              {b.dec}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-2xl bg-slate-50 border-2 border-slate-200 p-4 flex flex-col sm:flex-row items-center justify-around gap-3">
        <div className="px-4 py-3 rounded-2xl bg-indigo-100 border-2 border-indigo-300 text-center min-w-[100px]">
          <div className="text-[10px] font-extrabold uppercase text-indigo-600">
            Десятичная
          </div>
          <div className="font-mono text-2xl font-black text-indigo-900">
            {item.dec}
          </div>
        </div>

        <span className="text-xl font-black text-slate-400">→</span>

        <div
          className={`px-4 py-3 rounded-2xl border-2 text-center min-w-[116px] transition ${
            step >= 1
              ? 'bg-amber-50 border-amber-400 text-amber-900 animate-pop'
              : 'bg-white border-dashed border-slate-300 text-slate-400'
          }`}
        >
          <div className="text-[10px] font-extrabold uppercase opacity-75">
            Со знаменателем {item.rawD}
          </div>
          <div className="font-mono text-2xl font-black">
            {step >= 1 ? `${item.rawN}/${item.rawD}` : '?'}
          </div>
        </div>

        <span className="text-xl font-black text-slate-400">→</span>

        <div
          className={`px-4 py-3 rounded-2xl border-2 text-center min-w-[116px] transition ${
            step >= 2
              ? 'bg-emerald-600 border-emerald-700 text-white animate-pop'
              : 'bg-white border-dashed border-slate-300 text-slate-400'
          }`}
        >
          <div className="text-[10px] font-extrabold uppercase opacity-80">
            {step >= 2 ? `Сократили ÷${g}` : 'Несократимая'}
          </div>
          <div className="font-mono text-2xl font-black">
            {step >= 2 ? `${redN}/${redD}` : '?'}
          </div>
        </div>
      </div>

      <div className="flex justify-center">
        <button
          type="button"
          onClick={() => {
            const next = ((step + 1) % 3) as 0 | 1 | 2;
            playSound(next === 2 ? 'success' : 'click');
            setStep(next);
          }}
          className="btn-tactile px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 border-indigo-800 text-white text-xs sm:text-sm font-extrabold"
        >
          {step === 0
            ? `Шаг 1: Записать со знаменателем ${item.rawD} →`
            : step === 1
              ? `Шаг 2: Сократить на ${g} →`
              : '↺ Повторить шаги'}
        </button>
      </div>
    </div>
  );
}

/* =====================================================================
   ТЕМА 33: ДЕСЯТИЧНЫЕ НА ЛУЧЕ И СРАВНЕНИЕ ЛОВУШЕК
   ===================================================================== */
const TRAP_PAIRS = [
  { a: '3,4', b: '3,28', aPad: '3,40', bPad: '3,28', sign: '>' as const },
  { a: '2,09', b: '2,2', aPad: '2,09', bPad: '2,20', sign: '<' as const },
  { a: '4,5', b: '4,50', aPad: '4,50', bPad: '4,50', sign: '=' as const },
  { a: '1,35', b: '1,4', aPad: '1,35', bPad: '1,40', sign: '<' as const },
];

export function SceneDecimalRayCompare() {
  const [mode, setMode] = useState<'ray' | 'traps'>('ray');
  const [tick, setTick] = useState(4); // 2,4
  const [pairIdx, setPairIdx] = useState(0);
  const [aligned, setAligned] = useState(false);

  const pair = TRAP_PAIRS[pairIdx];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold uppercase tracking-wide text-indigo-600">
          📏 Десятичные дроби: луч и сравнение
        </span>
        <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200">
          <button
            type="button"
            onClick={() => {
              playSound('click');
              setMode('ray');
            }}
            className={`px-2.5 py-1 rounded-lg text-xs font-extrabold transition ${
              mode === 'ray' ? 'bg-indigo-600 text-white' : 'text-slate-600'
            }`}
          >
            Луч (от 2 до 3)
          </button>
          <button
            type="button"
            onClick={() => {
              playSound('click');
              setMode('traps');
            }}
            className={`px-2.5 py-1 rounded-lg text-xs font-extrabold transition ${
              mode === 'traps' ? 'bg-amber-500 text-white' : 'text-slate-600'
            }`}
          >
            Ловушки сравнения
          </button>
        </div>
      </div>

      {mode === 'ray' ? (
        <div className="space-y-3">
          <div className="rounded-2xl bg-slate-50 border-2 border-slate-200 p-3 sm:p-4 overflow-x-auto">
            <svg viewBox="0 0 600 112" className="w-full min-w-[420px] h-auto select-none">
              <g className="text-slate-700">
                <line x1={36} y1={62} x2={570} y2={62} stroke="currentColor" strokeWidth={3} />
                <polygon points="582,62 567,54 567,70" fill="currentColor" />
              </g>
              {Array.from({ length: 11 }, (_, i) => {
                const x = 36 + i * 50;
                const isSel = i === tick;
                const isEnd = i === 0 || i === 10;
                const label = i === 0 ? '2' : i === 10 ? '3' : `2,${i}`;
                return (
                  <g
                    key={i}
                    onClick={() => {
                      playSound('click');
                      setTick(i);
                    }}
                    className="cursor-pointer"
                  >
                    <line
                      x1={x}
                      y1={isEnd ? 48 : 54}
                      x2={x}
                      y2={isEnd ? 76 : 70}
                      className="text-slate-500"
                      stroke="currentColor"
                      strokeWidth={isEnd ? 3 : 2}
                    />
                    <circle
                      cx={x}
                      cy={62}
                      r={isSel ? 10 : 15}
                      fill={isSel ? '#4F46E5' : 'transparent'}
                      className="hover:fill-indigo-400/30 transition"
                    />
                    {isSel && <circle cx={x} cy={62} r={4} fill="#FFFFFF" />}
                    {isSel && (
                      <text x={x} y={28} textAnchor="middle" fontSize={13} fontWeight={800} fill="#4F46E5">
                        A({label})
                      </text>
                    )}
                    <text
                      x={x}
                      y={96}
                      textAnchor="middle"
                      fontSize={isEnd ? 14 : 11}
                      fontWeight={isSel || isEnd ? 800 : 600}
                      className={isSel ? undefined : 'text-slate-600'}
                      fill={isSel ? '#4F46E5' : 'currentColor'}
                    >
                      {label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
          <div className="text-center text-xs font-bold text-slate-600">
            Отрезок от 2 до 3 поделили на 10 десятых. Чем правее дробь — тем она больше!
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap justify-center gap-1.5">
            {TRAP_PAIRS.map((p, i) => (
              <button
                key={i}
                type="button"
                onClick={() => {
                  playSound('click');
                  setPairIdx(i);
                  setAligned(false);
                }}
                className={`px-2.5 py-1 rounded-xl font-mono text-xs font-extrabold border ${
                  pairIdx === i
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200'
                }`}
              >
                {p.a} и {p.b}
              </button>
            ))}
          </div>

          <div className="rounded-2xl bg-slate-50 border-2 border-slate-200 p-5 flex flex-col items-center gap-3">
            <div className="flex items-center justify-center gap-4 font-mono text-3xl font-black">
              <span className="px-4 py-2 rounded-2xl bg-white border-2 border-indigo-300 text-indigo-800">
                {aligned ? pair.aPad : pair.a}
              </span>
              <span className="w-11 h-11 rounded-2xl bg-amber-500 text-white flex items-center justify-center">
                {aligned ? pair.sign : '?'}
              </span>
              <span className="px-4 py-2 rounded-2xl bg-white border-2 border-emerald-300 text-emerald-800">
                {aligned ? pair.bPad : pair.b}
              </span>
            </div>

            <div className="text-xs font-bold text-slate-600 text-center">
              {aligned
                ? `Уравняли знаки после запятой: сразу видно, что ${pair.aPad} ${pair.sign} ${pair.bPad}!`
                : 'Не смотри на длину записи! Нажми кнопку — допишем ноль для честного сравнения.'}
            </div>
          </div>

          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => {
                playSound(aligned ? 'click' : 'success');
                setAligned((v) => !v);
              }}
              className="btn-tactile px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 border-amber-700 text-white text-xs sm:text-sm font-extrabold"
            >
              {aligned ? '↺ Убрать нули' : '✨ Уравнять знаки и сравнить'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/* =====================================================================
   ТЕМА 34: СЛОЖЕНИЕ И ВЫЧИТАНИЕ ДЕСЯТИЧНЫХ (ЗАПЯТАЯ ПОД ЗАПЯТОЙ)
   ===================================================================== */
const COL_PRESETS = [
  { a: '4,5', b: '2,37', op: '+' as const, aPad: '4,50', bPad: '2,37', res: '6,87' },
  { a: '6,2', b: '1,45', op: '−' as const, aPad: '6,20', bPad: '1,45', res: '4,75' },
  { a: '5', b: '1,38', op: '−' as const, aPad: '5,00', bPad: '1,38', res: '3,62' },
  { a: '3,75', b: '2,4', op: '+' as const, aPad: '3,75', bPad: '2,40', res: '6,15' },
];

export function SceneDecimalColumnAddSub() {
  const [idx, setIdx] = useState(0);
  const [aligned, setAligned] = useState(false);

  const p = COL_PRESETS[idx];

  function renderAlignedRow(str: string, highlightZeroFrom?: string) {
    return str.split('').map((ch, i) => {
      const isComma = ch === ',';
      const isAddedZero =
        highlightZeroFrom !== undefined && i >= highlightZeroFrom.length;
      return (
        <span
          key={i}
          className={`inline-flex w-7 h-9 items-center justify-center rounded-lg font-mono text-xl font-black ${
            isComma
              ? 'text-rose-600 bg-rose-50 w-5'
              : isAddedZero
                ? 'bg-amber-100 text-amber-800 border border-amber-300'
                : 'text-slate-900'
          }`}
        >
          {ch}
        </span>
      );
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold uppercase tracking-wide text-indigo-600">
          🧲 Главное правило: запятая под запятой!
        </span>
        <div className="flex flex-wrap gap-1">
          {COL_PRESETS.map((item, i) => (
            <button
              key={i}
              type="button"
              onClick={() => {
                playSound('click');
                setIdx(i);
                setAligned(false);
              }}
              className={`px-2 py-1 rounded-xl font-mono text-xs font-extrabold border ${
                idx === i
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200'
              }`}
            >
              {item.a} {item.op} {item.b}
            </button>
          ))}
        </div>
      </div>

      <div className="min-h-[164px] rounded-2xl bg-slate-50 border-2 border-slate-200 p-4 flex flex-col items-center justify-center gap-3">
        {!aligned ? (
          <div className="text-center space-y-2 animate-pop">
            <div className="font-mono text-3xl font-black text-slate-900">
              {p.a} {p.op} {p.b}
            </div>
            <div className="text-xs font-bold text-slate-500">
              У чисел разное количество знаков после запятой. Нажми кнопку, чтобы выровнять их в столбик!
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border-2 border-indigo-200 px-6 py-4 space-y-1 shadow-xs animate-pop">
            <div className="flex items-center justify-end gap-1">
              <span className="w-6 text-center font-mono text-lg font-black text-indigo-600">
                {p.op}
              </span>
              <div className="flex gap-0.5">{renderAlignedRow(p.aPad, p.a)}</div>
            </div>
            <div className="flex items-center justify-end gap-1 pb-1.5 border-b-2 border-slate-800">
              <span className="w-6" />
              <div className="flex gap-0.5">{renderAlignedRow(p.bPad, p.b)}</div>
            </div>
            <div className="flex items-center justify-end gap-1 pt-1">
              <span className="w-6 text-center font-mono text-lg font-black text-emerald-600">
                =
              </span>
              <div className="flex gap-0.5">{renderAlignedRow(p.res)}</div>
            </div>
          </div>
        )}
      </div>

      <div className="flex justify-center">
        <button
          type="button"
          onClick={() => {
            playSound(aligned ? 'click' : 'success');
            setAligned((v) => !v);
          }}
          className="btn-tactile px-5 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 border-indigo-800 text-white text-xs sm:text-sm font-extrabold"
        >
          {aligned
            ? '↺ Вернуть в строчку'
            : '🧲 Выровнять запятые, дописать 0 и посчитать'}
        </button>
      </div>
    </div>
  );
}

/* =====================================================================
   ТЕМЫ 35–36: УМНОЖЕНИЕ ДЕСЯТИЧНЫХ (ПОДСЧЁТ ЗНАКОВ ПОСЛЕ ЗАПЯТОЙ)
   ===================================================================== */
const MUL_PRESETS = {
  nat: [
    { a: '2,4', b: '3', aInt: 24, bInt: 3, k1: 1, k2: 0, res: '7,2' },
    { a: '1,25', b: '4', aInt: 125, bInt: 4, k1: 2, k2: 0, res: '5,00 = 5' },
    { a: '0,35', b: '6', aInt: 35, bInt: 6, k1: 2, k2: 0, res: '2,10 = 2,1' },
  ],
  dec: [
    { a: '1,2', b: '0,4', aInt: 12, bInt: 4, k1: 1, k2: 1, res: '0,48' },
    { a: '0,3', b: '0,05', aInt: 3, bInt: 5, k1: 1, k2: 2, res: '0,015' },
    { a: '2,5', b: '1,3', aInt: 25, bInt: 13, k1: 1, k2: 1, res: '3,25' },
  ],
};

export function SceneDecimalMultiplyCounter({
  initialMode = 'dec',
}: {
  initialMode?: 'nat' | 'dec';
}) {
  const [mode, setMode] = useState<'nat' | 'dec'>(initialMode);
  const [idx, setIdx] = useState(0);
  const [step, setStep] = useState<0 | 1 | 2>(0);

  const list = MUL_PRESETS[mode];
  const p = list[idx % list.length];
  const rawProd = p.aInt * p.bInt;
  const totalShift = p.k1 + p.k2;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold uppercase tracking-wide text-indigo-600">
          ✖️ Счётчик знаков после запятой
        </span>
        <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200">
          <button
            type="button"
            onClick={() => {
              playSound('click');
              setMode('nat');
              setIdx(0);
              setStep(0);
            }}
            className={`px-2.5 py-1 rounded-lg text-xs font-extrabold transition ${
              mode === 'nat' ? 'bg-indigo-600 text-white' : 'text-slate-600'
            }`}
          >
            На натуральное
          </button>
          <button
            type="button"
            onClick={() => {
              playSound('click');
              setMode('dec');
              setIdx(0);
              setStep(0);
            }}
            className={`px-2.5 py-1 rounded-lg text-xs font-extrabold transition ${
              mode === 'dec' ? 'bg-indigo-600 text-white' : 'text-slate-600'
            }`}
          >
            Дробь × Дробь
          </button>
        </div>
      </div>

      <div className="flex flex-wrap justify-center gap-1.5">
        {list.map((item, i) => (
          <button
            key={i}
            type="button"
            onClick={() => {
              playSound('click');
              setIdx(i);
              setStep(0);
            }}
            className={`px-2.5 py-1 rounded-xl font-mono text-xs font-extrabold border ${
              idx === i
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-200'
            }`}
          >
            {item.a} · {item.b}
          </button>
        ))}
      </div>

      <div className="rounded-2xl bg-slate-50 border-2 border-slate-200 p-4 space-y-3 text-center">
        <div className="flex flex-wrap items-center justify-center gap-3 font-mono text-2xl sm:text-3xl font-black">
          <div className="px-3.5 py-2 rounded-2xl bg-white border-2 border-indigo-200">
            <div>{p.a}</div>
            <div className="text-[10px] font-sans font-bold text-indigo-600">
              {p.k1} зн. после «,»
            </div>
          </div>
          <span className="text-slate-400">·</span>
          <div className="px-3.5 py-2 rounded-2xl bg-white border-2 border-emerald-200">
            <div>{p.b}</div>
            <div className="text-[10px] font-sans font-bold text-emerald-600">
              {p.k2} зн. после «,»
            </div>
          </div>
        </div>

        {step >= 1 && (
          <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs sm:text-sm font-bold text-amber-900 animate-pop">
            Шаг 1 (забываем про запятые):{' '}
            <span className="font-mono font-black">
              {p.aInt} · {p.bInt} = {rawProd}
            </span>
          </div>
        )}

        {step >= 2 && (
          <div className="p-3 rounded-xl bg-emerald-50 border-2 border-emerald-400 text-xs sm:text-sm font-bold text-emerald-950 animate-pop">
            Шаг 2 (отделяем справа {p.k1} + {p.k2} = <strong>{totalShift}</strong>{' '}
            {totalShift === 1 ? 'знак' : 'знака'}):{' '}
            <span className="font-mono text-lg font-black text-emerald-700 ml-1">
              {p.res}
            </span>
          </div>
        )}
      </div>

      <div className="flex justify-center">
        <button
          type="button"
          onClick={() => {
            const next = ((step + 1) % 3) as 0 | 1 | 2;
            playSound(next === 2 ? 'success' : 'click');
            setStep(next);
          }}
          className="btn-tactile px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 border-indigo-800 text-white text-xs sm:text-sm font-extrabold"
        >
          {step === 0
            ? 'Шаг 1: Умножить как целые →'
            : step === 1
              ? `Шаг 2: Отделить ${totalShift} зн. справа →`
              : '↺ Повторить'}
        </button>
      </div>
    </div>
  );
}

/* =====================================================================
   ТЕМЫ 37–38: ДЕЛЕНИЕ ДЕСЯТИЧНЫХ (ПЕРЕНОС ЗАПЯТОЙ В ДЕЛИТЕЛЕ)
   ===================================================================== */
const DIV_SHIFT_PRESETS = {
  nat: [
    { a: '7,2', b: '3', shift: 0, newA: '7,2', newB: '3', ans: '2,4', note: 'Делим 7 на 3 (берём 2), сразу ставим запятую и сносим 2 → 12 : 3 = 4.' },
    { a: '1,44', b: '4', shift: 0, newA: '1,44', newB: '4', ans: '0,36', note: 'Целая часть 1 меньше 4 → частное начинается с 0,!' },
    { a: '0,45', b: '5', shift: 0, newA: '0,45', newB: '5', ans: '0,09', note: '0 < 5 (пишем 0,), 4 < 5 (пишем ещё 0), 45 : 5 = 9 → 0,09!' },
  ],
  dec: [
    { a: '4,8', b: '0,6', shift: 1, newA: '48', newB: '6', ans: '8', note: 'Сдвинули запятую вправо на 1 знак — получили 48 : 6 = 8.' },
    { a: '1,25', b: '0,5', shift: 1, newA: '12,5', newB: '5', ans: '2,5', note: 'Сдвинули запятую на 1 знак вправо → делим 12,5 на натуральное 5.' },
    { a: '0,36', b: '0,04', shift: 2, newA: '36', newB: '4', ans: '9', note: 'В делителе 0,04 два знака → переносим запятую на 2 знака вправо!' },
  ],
};

export function SceneDecimalDivideShift({
  initialMode = 'dec',
}: {
  initialMode?: 'nat' | 'dec';
}) {
  const [mode, setMode] = useState<'nat' | 'dec'>(initialMode);
  const [idx, setIdx] = useState(0);
  const [solved, setSolved] = useState(false);

  const list = DIV_SHIFT_PRESETS[mode];
  const p = list[idx % list.length];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold uppercase tracking-wide text-indigo-600">
          ➗ Деление десятичных дробей
        </span>
        <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200">
          <button
            type="button"
            onClick={() => {
              playSound('click');
              setMode('nat');
              setIdx(0);
              setSolved(false);
            }}
            className={`px-2.5 py-1 rounded-lg text-xs font-extrabold transition ${
              mode === 'nat' ? 'bg-indigo-600 text-white' : 'text-slate-600'
            }`}
          >
            На натуральное
          </button>
          <button
            type="button"
            onClick={() => {
              playSound('click');
              setMode('dec');
              setIdx(0);
              setSolved(false);
            }}
            className={`px-2.5 py-1 rounded-lg text-xs font-extrabold transition ${
              mode === 'dec' ? 'bg-indigo-600 text-white' : 'text-slate-600'
            }`}
          >
            На десятичную
          </button>
        </div>
      </div>

      <div className="flex flex-wrap justify-center gap-1.5">
        {list.map((item, i) => (
          <button
            key={i}
            type="button"
            onClick={() => {
              playSound('click');
              setIdx(i);
              setSolved(false);
            }}
            className={`px-2.5 py-1 rounded-xl font-mono text-xs font-extrabold border ${
              idx === i
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-200'
            }`}
          >
            {item.a} : {item.b}
          </button>
        ))}
      </div>

      <div className="rounded-2xl bg-slate-50 border-2 border-slate-200 p-4 space-y-3 text-center">
        <div className="flex flex-wrap items-center justify-center gap-2 font-mono text-2xl sm:text-3xl font-black">
          <span className="px-3.5 py-1.5 rounded-2xl bg-white border-2 border-indigo-200 text-indigo-800">
            {solved ? p.newA : p.a}
          </span>
          <span className="text-slate-400">:</span>
          <span
            className={`px-3.5 py-1.5 rounded-2xl border-2 transition ${
              solved
                ? 'bg-emerald-50 border-emerald-400 text-emerald-800'
                : 'bg-white border-slate-300 text-slate-800'
            }`}
          >
            {solved ? p.newB : p.b}
          </span>
          {solved && (
            <>
              <span className="text-slate-400">=</span>
              <span className="px-4 py-1.5 rounded-2xl bg-indigo-600 text-white animate-pop">
                {p.ans}
              </span>
            </>
          )}
        </div>

        <div className="text-xs font-bold text-slate-600">
          {solved
            ? p.note
            : p.shift > 0
              ? `Делить на десятичную неудобно — перенесём запятую вправо на ${p.shift} ${p.shift === 1 ? 'знак' : 'знака'} в обоих числах!`
              : 'Нажми кнопку, чтобы увидеть правило постановки запятой в частном.'}
        </div>
      </div>

      <div className="flex justify-center">
        <button
          type="button"
          onClick={() => {
            playSound(solved ? 'click' : 'success');
            setSolved((v) => !v);
          }}
          className="btn-tactile px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 border-indigo-800 text-white text-xs sm:text-sm font-extrabold"
        >
          {solved
            ? '↺ Вернуть исходный пример'
            : p.shift > 0
              ? `→ Перенести запятую на ${p.shift} и разделить`
              : '👀 Показать решение'}
        </button>
      </div>
    </div>
  );
}

/* =====================================================================
   ТЕМЫ 39–40: ВИДЖЕТ «БЕГУЩАЯ ЗАПЯТАЯ» (×/÷ 10, 100, 1000, 0,1, 0,01)
   ===================================================================== */
interface DigitCell {
  ch: string;
  added?: boolean;
}

function shiftDecimalVisual(
  rawStr: string,
  delta: number
): { cells: DigitCell[]; commaAfterIdx: number | null; resultText: string } {
  const [intPart, fracPart = ''] = rawStr.split(',');
  let cells: DigitCell[] = [
    ...intPart.split('').map((ch) => ({ ch })),
    ...fracPart.split('').map((ch) => ({ ch })),
  ];
  let commaIdx = intPart.length + delta;

  if (commaIdx <= 0) {
    const padCount = 1 - commaIdx;
    const pads: DigitCell[] = Array.from({ length: padCount }, () => ({
      ch: '0',
      added: true,
    }));
    cells = [...pads, ...cells];
    commaIdx = 1;
  } else if (commaIdx > cells.length) {
    const padCount = commaIdx - cells.length;
    const pads: DigitCell[] = Array.from({ length: padCount }, () => ({
      ch: '0',
      added: true,
    }));
    cells = [...cells, ...pads];
  }

  while (commaIdx > 1 && cells[0]?.ch === '0') {
    cells.shift();
    commaIdx--;
  }

  while (cells.length > commaIdx && cells[cells.length - 1]?.ch === '0') {
    cells.pop();
  }

  const hasFrac = commaIdx < cells.length;
  const intText = cells.slice(0, commaIdx).map((c) => c.ch).join('');
  const fracText = hasFrac ? cells.slice(commaIdx).map((c) => c.ch).join('') : '';
  const resultText = hasFrac ? `${intText},${fracText}` : intText;

  return {
    cells,
    commaAfterIdx: hasFrac ? commaIdx - 1 : null,
    resultText,
  };
}

const COMMA_BASES = ['3,45', '12,8', '0,7', '4,06'];

const COMMA_OPS: Record<
  'mul' | 'div',
  { id: string; label: string; delta: number; hint: string }[]
> = {
  mul: [
    { id: 'm10', label: '× 10', delta: 1, hint: 'Умножаем на 10 → запятая бежит ВПРАВО на 1 знак' },
    { id: 'm100', label: '× 100', delta: 2, hint: 'Умножаем на 100 → запятая бежит ВПРАВО на 2 знака' },
    { id: 'm1000', label: '× 1000', delta: 3, hint: 'Умножаем на 1000 → ВПРАВО на 3 знака (дописываем 0!)' },
    { id: 'm01', label: '× 0,1', delta: -1, hint: 'Умножить на 0,1 = уменьшить в 10 раз → ВЛЕВО на 1 знак' },
    { id: 'm001', label: '× 0,01', delta: -2, hint: 'Умножить на 0,01 = уменьшить в 100 раз → ВЛЕВО на 2 знака' },
  ],
  div: [
    { id: 'd10', label: '÷ 10', delta: -1, hint: 'Делим на 10 → запятая бежит ВЛЕВО на 1 знак' },
    { id: 'd100', label: '÷ 100', delta: -2, hint: 'Делим на 100 → запятая бежит ВЛЕВО на 2 знака' },
    { id: 'd01', label: '÷ 0,1', delta: 1, hint: 'Разделить на 0,1 = умножить на 10 → ВПРАВО на 1 знак!' },
    { id: 'd001', label: '÷ 0,01', delta: 2, hint: 'Разделить на 0,01 = умножить на 100 → ВПРАВО на 2 знака!' },
    { id: 'd0001', label: '÷ 0,001', delta: 3, hint: 'Разделить на 0,001 = умножить на 1000 → ВПРАВО на 3 знака!' },
  ],
};

export function SceneRunningComma({
  initialMode = 'mul',
}: {
  initialMode?: 'mul' | 'div';
}) {
  const [mode, setMode] = useState<'mul' | 'div'>(initialMode);
  const [baseStr, setBaseStr] = useState('3,45');
  const [opIdx, setOpIdx] = useState(0);

  const ops = COMMA_OPS[mode];
  const activeOp = ops[opIdx % ops.length];
  const shifted = shiftDecimalVisual(baseStr, activeOp.delta);
  const isRight = activeOp.delta > 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold uppercase tracking-wide text-indigo-600">
          🏃 Бегущая запятая
        </span>
        <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200">
          <button
            type="button"
            onClick={() => {
              playSound('click');
              setMode('mul');
              setOpIdx(0);
            }}
            className={`px-2.5 py-1 rounded-lg text-xs font-extrabold transition ${
              mode === 'mul' ? 'bg-indigo-600 text-white' : 'text-slate-600'
            }`}
          >
            Умножение (×)
          </button>
          <button
            type="button"
            onClick={() => {
              playSound('click');
              setMode('div');
              setOpIdx(0);
            }}
            className={`px-2.5 py-1 rounded-lg text-xs font-extrabold transition ${
              mode === 'div' ? 'bg-emerald-600 text-white' : 'text-slate-600'
            }`}
          >
            Деление (÷)
          </button>
        </div>
      </div>

      {/* Выбор числа */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1">
          <span className="text-xs font-bold text-slate-500 mr-1">Число:</span>
          {COMMA_BASES.map((numStr) => (
            <button
              key={numStr}
              type="button"
              onClick={() => {
                playSound('click');
                setBaseStr(numStr);
              }}
              className={`px-2.5 py-1 rounded-xl font-mono text-xs font-extrabold border ${
                baseStr === numStr
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200'
              }`}
            >
              {numStr}
            </button>
          ))}
        </div>

        <span
          className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold ${
            isRight
              ? 'bg-emerald-100 text-emerald-800'
              : 'bg-amber-100 text-amber-900'
          }`}
        >
          {isRight
            ? `→ Вправо на ${activeOp.delta} (число растёт)`
            : `← Влево на ${Math.abs(activeOp.delta)} (число уменьшается)`}
        </span>
      </div>

      {/* Кнопки операций */}
      <div className="flex flex-wrap justify-center gap-1.5">
        {ops.map((op, i) => (
          <button
            key={op.id}
            type="button"
            onClick={() => {
              playSound('click');
              setOpIdx(i);
            }}
            className={`btn-tactile px-3 py-2 rounded-xl font-mono text-xs font-extrabold border transition ${
              opIdx === i
                ? 'bg-indigo-600 border-indigo-800 text-white'
                : 'bg-white border-slate-200 text-slate-700 hover:border-indigo-400'
            }`}
          >
            {op.label}
          </button>
        ))}
      </div>

      {/* Табло бегущей запятой */}
      <div className="rounded-2xl bg-slate-50 border-2 border-slate-200 p-4 space-y-3">
        <div className="text-center font-mono text-sm font-bold text-slate-500">
          {baseStr} {activeOp.label} =
        </div>

        <div className="flex items-center justify-center gap-1 flex-wrap animate-pop" key={`${baseStr}-${activeOp.id}`}>
          {shifted.cells.map((cell, i) => (
            <div key={i} className="contents">
              <div
                className={`w-11 h-12 rounded-2xl border-2 font-mono text-2xl font-black flex items-center justify-center shadow-xs ${
                  cell.added
                    ? 'bg-amber-100 border-amber-400 text-amber-900'
                    : 'bg-white border-indigo-200 text-slate-900'
                }`}
              >
                {cell.ch}
              </div>
              {shifted.commaAfterIdx === i && (
                <div className="w-6 h-12 flex items-end justify-center font-mono text-4xl font-black text-rose-600 pb-0.5">
                  ,
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="text-center text-xs font-bold text-indigo-900 bg-indigo-50/70 border border-indigo-200 rounded-xl p-2.5">
          {activeOp.hint}. Ответ:{' '}
          <strong className="font-mono text-sm">{shifted.resultText}</strong>
        </div>
      </div>
    </div>
  );
}

/* =====================================================================
   ТЕМА 41: ОКРУГЛЕНИЕ ДЕСЯТИЧНЫХ ДРОБЕЙ («ГОРКА ОКРУГЛЕНИЯ»)
   ===================================================================== */
export function SceneDecimalRoundingHill() {
  const [tenth, setTenth] = useState(6); // 4,6
  const [rolled, setRolled] = useState(false);

  const goesUp = tenth >= 5;
  const roundedVal = goesUp ? 5 : 4;

  // Координаты шарика на плавной параболе горки (x: 40..520, вершина x=280, y=28)
  const displayTenth = rolled ? (goesUp ? 10 : 0) : tenth;
  const ballX = 40 + displayTenth * 48;
  const tNorm = (displayTenth - 5) / 5; // -1 .. +1
  const ballY = 26 + tNorm * tNorm * 66;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold uppercase tracking-wide text-indigo-600">
          ⛰️ Горка округления (от 4 до 5)
        </span>
        <span
          className={`px-3 py-1 rounded-full font-mono text-xs sm:text-sm font-black ${
            goesUp ? 'bg-emerald-600 text-white' : 'bg-indigo-600 text-white'
          }`}
        >
          4,{tenth} ≈ {roundedVal}
        </span>
      </div>

      <div className="rounded-2xl bg-slate-50 border-2 border-slate-200 p-3 sm:p-4 overflow-x-auto">
        <svg viewBox="0 0 560 132" className="w-full min-w-[380px] h-auto select-none">
          {/* Линия горки */}
          <path
            d="M 40 92 Q 280 -40 520 92"
            fill="none"
            stroke="#94A3B8"
            strokeWidth={4}
            strokeLinecap="round"
          />
          {/* Разделитель на вершине 4,5 */}
          <line
            x1={280}
            y1={14}
            x2={280}
            y2={108}
            stroke="#F59E0B"
            strokeWidth={2}
            strokeDasharray="4 4"
          />
          <text x={280} y={122} textAnchor="middle" fontSize={11} fontWeight={800} fill="#D97706">
            4,5 (вершина → вправо!)
          </text>

          {/* Левая и правая подписи */}
          <text x={40} y={118} textAnchor="middle" fontSize={16} fontWeight={900} fill="#4F46E5">
            4
          </text>
          <text x={520} y={118} textAnchor="middle" fontSize={16} fontWeight={900} fill="#059669">
            5
          </text>

          {/* Шарик */}
          <g className="transition-all duration-500">
            <circle
              cx={ballX}
              cy={ballY}
              r={14}
              fill={goesUp ? '#059669' : '#4F46E5'}
              stroke="#FFFFFF"
              strokeWidth={3}
            />
            <text
              x={ballX}
              y={ballY + 4}
              textAnchor="middle"
              fontSize={10}
              fontWeight={800}
              fill="#FFFFFF"
            >
              {rolled ? roundedVal : `4,${tenth}`}
            </text>
          </g>
        </svg>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-1.5">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => {
              playSound('click');
              setTenth(d);
              setRolled(false);
            }}
            className={`px-2.5 py-1.5 rounded-xl font-mono text-xs font-extrabold border-2 transition ${
              tenth === d
                ? d >= 5
                  ? 'bg-emerald-600 border-emerald-700 text-white'
                  : 'bg-indigo-600 border-indigo-700 text-white'
                : 'bg-white border-slate-200 text-slate-700'
            }`}
          >
            4,{d}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-bold text-slate-600">
          {goesUp
            ? `Цифра ${tenth} ≥ 5 → скатываемся вправо к ${roundedVal} (+1)!`
            : `Цифра ${tenth} < 5 → скатываемся влево к ${roundedVal}.`}
        </span>
        <button
          type="button"
          onClick={() => {
            playSound(rolled ? 'click' : 'success');
            setRolled((v) => !v);
          }}
          className="btn-tactile px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 border-indigo-800 text-white text-xs font-extrabold"
        >
          {rolled ? '↺ Вернуть на склон' : '⚡ Отпустить шарик (Округлить)'}
        </button>
      </div>
    </div>
  );
}

/* =====================================================================
   ТЕМА 42: ПОСЛЕДОВАТЕЛЬНОСТИ ИЗ ДЕСЯТИЧНЫХ ДРОБЕЙ
   ===================================================================== */
const DEC_SEQ_PRESETS = [
  {
    name: '+0,3 каждый шаг',
    terms: ['0,4', '0,7', '1,0', '1,3', '1,6'],
    jump: '+0,3',
    rule: 'Каждый раз прибавляем 0,3: 1,3 + 0,3 = 1,6',
  },
  {
    name: 'Удвоение (·2)',
    terms: ['0,2', '0,4', '0,8', '1,6', '3,2'],
    jump: '·2',
    rule: 'Каждое число в 2 раза больше: 1,6 · 2 = 3,2',
  },
  {
    name: 'Убывание (−0,5)',
    terms: ['5,0', '4,5', '4,0', '3,5', '3,0'],
    jump: '−0,5',
    rule: 'Каждый шаг вычитаем 0,5: 3,5 − 0,5 = 3,0',
  },
];

export function SceneDecimalSequenceShop() {
  const [idx, setIdx] = useState(0);
  const [open, setOpen] = useState(false);

  const p = DEC_SEQ_PRESETS[idx];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold uppercase tracking-wide text-indigo-600">
          🔮 Закономерности с десятичными дробями
        </span>
        <div className="flex flex-wrap gap-1">
          {DEC_SEQ_PRESETS.map((item, i) => (
            <button
              key={item.name}
              type="button"
              onClick={() => {
                playSound('click');
                setIdx(i);
                setOpen(false);
              }}
              className={`px-2.5 py-1 rounded-xl text-[11px] font-extrabold border ${
                idx === i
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
          {p.terms.map((val, i) => {
            const isLast = i === p.terms.length - 1;
            return (
              <div key={i} className="flex items-center gap-2">
                <div
                  onClick={() => {
                    if (isLast && !open) {
                      playSound('success');
                      setOpen(true);
                    }
                  }}
                  className={`px-3 h-12 rounded-2xl border-2 font-mono text-base font-black flex items-center justify-center transition ${
                    isLast
                      ? open
                        ? 'bg-emerald-600 border-emerald-700 text-white animate-pop'
                        : 'bg-amber-100 border-amber-400 text-amber-900 cursor-pointer'
                      : 'bg-white border-indigo-200 text-slate-900'
                  }`}
                >
                  {isLast && !open ? '?' : val}
                </div>
                {i < p.terms.length - 1 && (
                  <span className="px-1.5 py-0.5 rounded-lg bg-indigo-100 text-indigo-700 font-mono text-[11px] font-extrabold">
                    {p.jump}
                  </span>
                )}
              </div>
            );
          })}
        </div>

        <div className="text-center text-xs font-bold text-slate-600">
          {open ? (
            <span className="text-emerald-700">✓ {p.rule}</span>
          ) : (
            <span>Найди число под «?» и нажми на него, чтобы проверить себя!</span>
          )}
        </div>
      </div>
    </div>
  );
}

/* =====================================================================
   ТЕМА 43: МНОЖЕСТВО И ПРИНАДЛЕЖНОСТЬ (∈ / ∉)
   ===================================================================== */
const EVEN_SET = [2, 4, 6, 8, 10];

export function SceneSetMembership() {
  const [selected, setSelected] = useState(6);
  const belongs = EVEN_SET.includes(selected);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold uppercase tracking-wide text-indigo-600">
          ⭕ Множество A = &#123;чётные числа до 10&#125;
        </span>
        <span
          className={`px-3 py-1 rounded-full font-mono text-sm font-black ${
            belongs ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'
          }`}
        >
          {selected} {belongs ? '∈' : '∉'} A
        </span>
      </div>

      <div className="rounded-2xl bg-slate-50 border-2 border-slate-200 p-4 flex flex-col sm:flex-row items-center justify-around gap-4">
        {/* Круг множества A */}
        <div className="relative w-52 h-36 rounded-full bg-indigo-50 border-2 border-indigo-400 flex flex-col items-center justify-center p-3">
          <span className="absolute -top-3 left-6 px-2 py-0.5 rounded-md bg-indigo-600 text-white text-xs font-extrabold">
            Множество A
          </span>
          <div className="flex flex-wrap justify-center gap-2">
            {EVEN_SET.map((n) => (
              <span
                key={n}
                className={`w-9 h-9 rounded-full font-mono text-sm font-black flex items-center justify-center transition ${
                  selected === n
                    ? 'bg-emerald-600 text-white scale-115 ring-2 ring-emerald-300'
                    : 'bg-white border border-indigo-200 text-indigo-800'
                }`}
              >
                {n}
              </span>
            ))}
          </div>
        </div>

        {/* Снаружи множества */}
        <div className="space-y-2 text-center">
          <div className="text-[11px] font-extrabold uppercase text-slate-400">
            Проверь любое число
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => {
                  playSound(EVEN_SET.includes(n) ? 'success' : 'click');
                  setSelected(n);
                }}
                className={`w-9 h-9 rounded-xl font-mono text-sm font-extrabold border-2 transition ${
                  selected === n
                    ? EVEN_SET.includes(n)
                      ? 'bg-emerald-600 border-emerald-700 text-white'
                      : 'bg-rose-600 border-rose-700 text-white'
                    : 'bg-white border-slate-200 text-slate-700 hover:border-indigo-400'
                }`}
              >
                {n}
              </button>
            ))}
          </div>
          <div className="text-xs font-bold text-slate-600">
            {belongs
              ? `Число ${selected} внутри круга → ${selected} ∈ A (принадлежит)`
              : `Число ${selected} снаружи круга → ${selected} ∉ A (не принадлежит)`}
          </div>
        </div>
      </div>
    </div>
  );
}

/* =====================================================================
   ТЕМА 44: ОБЪЕДИНЕНИЕ (∪) И ПЕРЕСЕЧЕНИЕ (∩) МНОЖЕСТВ
   ===================================================================== */
export function SceneSetsOperationsInteractive() {
  const [op, setOp] = useState<'inter' | 'union'>('inter');

  const onlyA = [2, 4, 8];
  const both = [6, 12];
  const onlyB = [3, 9, 15];
  const resultList =
    op === 'inter'
      ? both
      : [...onlyA, ...both, ...onlyB].sort((a, b) => a - b);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold uppercase tracking-wide text-indigo-600">
          ⭕ Пересечение (∩) vs Объединение (∪)
        </span>
        <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200">
          <button
            type="button"
            onClick={() => {
              playSound('click');
              setOp('inter');
            }}
            className={`px-3 py-1 rounded-lg text-xs font-extrabold transition ${
              op === 'inter' ? 'bg-indigo-600 text-white' : 'text-slate-600'
            }`}
          >
            A ∩ B (Общие)
          </button>
          <button
            type="button"
            onClick={() => {
              playSound('click');
              setOp('union');
            }}
            className={`px-3 py-1 rounded-lg text-xs font-extrabold transition ${
              op === 'union' ? 'bg-emerald-600 text-white' : 'text-slate-600'
            }`}
          >
            A ∪ B (Все вместе)
          </button>
        </div>
      </div>

      <div className="rounded-2xl bg-slate-50 border-2 border-slate-200 p-4 space-y-3">
        <div className="grid grid-cols-3 gap-2 text-center">
          <div
            className={`p-3 rounded-2xl border-2 transition ${
              op === 'union'
                ? 'bg-emerald-100 border-emerald-500'
                : 'bg-white border-slate-200 opacity-55'
            }`}
          >
            <div className="text-[10px] font-extrabold uppercase text-indigo-700">
              Только A (чётные)
            </div>
            <div className="font-mono text-base font-black text-slate-900 mt-1">
              {onlyA.join(', ')}
            </div>
          </div>

          <div
            className={`p-3 rounded-2xl border-2 transition ${
              op === 'inter'
                ? 'bg-indigo-600 border-indigo-800 text-white scale-105 shadow-sm'
                : 'bg-emerald-500 border-emerald-700 text-white'
            }`}
          >
            <div className="text-[10px] font-extrabold uppercase opacity-90">
              Общие (A ∩ B)
            </div>
            <div className="font-mono text-lg font-black mt-1">
              {both.join(', ')}
            </div>
          </div>

          <div
            className={`p-3 rounded-2xl border-2 transition ${
              op === 'union'
                ? 'bg-emerald-100 border-emerald-500'
                : 'bg-white border-slate-200 opacity-55'
            }`}
          >
            <div className="text-[10px] font-extrabold uppercase text-emerald-700">
              Только B (÷3)
            </div>
            <div className="font-mono text-base font-black text-slate-900 mt-1">
              {onlyB.join(', ')}
            </div>
          </div>
        </div>

        <div className="p-2.5 rounded-xl bg-white border border-slate-200 text-center font-mono text-sm font-black text-indigo-800">
          {op === 'inter' ? 'A ∩ B' : 'A ∪ B'} = &#123; {resultList.join('; ')} &#125; ({resultList.length} эл.)
        </div>
      </div>
    </div>
  );
}

/* =====================================================================
   ТЕМА 45: ТЕКСТОВЫЕ ЗАДАЧИ (ДИАГРАММА ЭЙЛЕРА–ВЕННА)
   ===================================================================== */
export function SceneVennWordBuilder() {
  const [football, setFootball] = useState(14);
  const [chess, setChess] = useState(10);
  const [both, setBoth] = useState(4);

  const safeBoth = Math.min(both, football, chess);
  const onlyF = football - safeBoth;
  const onlyC = chess - safeBoth;
  const totalUnique = onlyF + safeBoth + onlyC;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold uppercase tracking-wide text-indigo-600">
          ⚽♟️ Конструктор задач на круги Эйлера–Венна
        </span>
        <span className="px-3 py-1 rounded-full bg-indigo-600 text-white text-xs font-extrabold">
          Всего ребят: {totalUnique}
        </span>
      </div>

      <div className="rounded-2xl bg-slate-50 border-2 border-slate-200 p-4 space-y-3">
        <svg viewBox="0 0 420 170" className="w-full max-w-md mx-auto select-none">
          <circle
            cx={155}
            cy={92}
            r={66}
            fill="rgba(99, 102, 241, 0.2)"
            stroke="#4F46E5"
            strokeWidth={2.5}
          />
          <circle
            cx={265}
            cy={92}
            r={66}
            fill="rgba(16, 185, 129, 0.2)"
            stroke="#059669"
            strokeWidth={2.5}
          />

          <text x={112} y={20} textAnchor="middle" fontSize={12} fontWeight={800} fill="#4F46E5">
            Футбол ({football})
          </text>
          <text x={308} y={20} textAnchor="middle" fontSize={12} fontWeight={800} fill="#059669">
            Шахматы ({chess})
          </text>

          <text x={125} y={88} textAnchor="middle" fontSize={22} fontWeight={900} fill="#312E81">
            {onlyF}
          </text>
          <text x={125} y={106} textAnchor="middle" fontSize={10} fontWeight={700} fill="#4F46E5">
            только футбол
          </text>

          <text x={210} y={88} textAnchor="middle" fontSize={24} fontWeight={900} fill="#D97706">
            {safeBoth}
          </text>
          <text x={210} y={106} textAnchor="middle" fontSize={10} fontWeight={800} fill="#B45309">
            оба кружка
          </text>

          <text x={295} y={88} textAnchor="middle" fontSize={22} fontWeight={900} fill="#065F46">
            {onlyC}
          </text>
          <text x={295} y={106} textAnchor="middle" fontSize={10} fontWeight={700} fill="#059669">
            только шахматы
          </text>
        </svg>

        <div className="p-2.5 rounded-xl bg-white border border-indigo-200 text-center font-mono text-xs sm:text-sm font-black text-slate-900">
          Всего = {football} + {chess} − <span className="text-amber-600">{safeBoth}</span> ={' '}
          <span className="text-indigo-700">{totalUnique}</span>{' '}
          <span className="font-sans text-[11px] font-bold text-slate-500">
            (вычитаем общих, чтобы не считать дважды!)
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs font-bold">
        <label className="p-2.5 rounded-xl bg-indigo-50/70 border border-indigo-200 space-y-1">
          <div className="flex justify-between">
            <span>Футбол:</span>
            <span className="font-mono text-indigo-700">{football}</span>
          </div>
          <input
            type="range"
            min={5}
            max={20}
            value={football}
            onChange={(e) => setFootball(Number(e.target.value))}
            className="w-full accent-indigo-600"
          />
        </label>
        <label className="p-2.5 rounded-xl bg-amber-50/70 border border-amber-300 space-y-1">
          <div className="flex justify-between">
            <span>Оба кружка:</span>
            <span className="font-mono text-amber-800">{safeBoth}</span>
          </div>
          <input
            type="range"
            min={0}
            max={Math.min(football, chess)}
            value={safeBoth}
            onChange={(e) => setBoth(Number(e.target.value))}
            className="w-full accent-amber-500"
          />
        </label>
        <label className="p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-1">
          <div className="flex justify-between">
            <span>Шахматы:</span>
            <span className="font-mono text-emerald-700">{chess}</span>
          </div>
          <input
            type="range"
            min={5}
            max={20}
            value={chess}
            onChange={(e) => setChess(Number(e.target.value))}
            className="w-full accent-emerald-600"
          />
        </label>
      </div>
    </div>
  );
}
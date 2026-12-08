'use client';

import { useState } from 'react';
import { playSound } from '@/lib/audio/sound';
import { gcd } from '@/lib/math/utils';

/* =====================================================================
   ТЕМА 47: ПРОЦЕНТ (ИНТЕРАКТИВНАЯ СЕТКА 10×10 И ПЕРЕВОД В ДРОБИ)
   ===================================================================== */
export function ScenePercentSquare() {
  const [percent, setPercent] = useState(25);

  const g = percent > 0 ? gcd(percent, 100) : 1;
  const decStr =
    percent === 0
      ? '0'
      : percent === 100
        ? '1'
        : String(Number((percent / 100).toFixed(2))).replace('.', ',');
  const fracStr =
    percent === 0
      ? '0'
      : percent === 100
        ? '1'
        : g > 1
          ? `${percent}/100 = ${percent / g}/${100 / g}`
          : `${percent}/100`;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold uppercase tracking-wide text-indigo-600">
          💯 1% = одна сотая квадрата (1 клетка из 100)
        </span>
        <span className="px-3 py-1 rounded-full bg-indigo-600 text-white font-mono text-sm font-black">
          {percent}% = {decStr}
        </span>
      </div>

      <div className="rounded-2xl bg-slate-50 border-2 border-slate-200 p-4 flex flex-col sm:flex-row items-center justify-around gap-4">
        <div className="grid grid-cols-10 gap-1 p-2 rounded-2xl bg-white border-2 border-slate-200 shrink-0 shadow-xs">
          {Array.from({ length: 100 }, (_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => {
                playSound('click');
                setPercent(i + 1);
              }}
              aria-label={`${i + 1}%`}
              className={`w-4 h-4 sm:w-5 sm:h-5 rounded-[4px] transition-colors ${
                i < percent
                  ? 'bg-indigo-600 hover:bg-indigo-500'
                  : 'bg-slate-200 hover:bg-indigo-200'
              }`}
            />
          ))}
        </div>

        <div className="flex-1 w-full space-y-2.5">
          <div className="p-3 rounded-2xl bg-white border border-indigo-200 space-y-2 text-xs font-bold">
            <div className="flex justify-between">
              <span className="text-slate-500">Проценты:</span>
              <span className="font-mono text-indigo-700 font-black">{percent}%</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Десятичная дробь:</span>
              <span className="font-mono text-slate-900 font-black">{decStr}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Обыкновенная дробь:</span>
              <span className="font-mono text-emerald-700 font-black">{fracStr}</span>
            </div>
            <div className="flex justify-between pt-1.5 border-t border-slate-100">
              <span className="text-slate-400">Осталось до 100%:</span>
              <span className="font-mono text-slate-600">{100 - percent}%</span>
            </div>
          </div>

          <input
            type="range"
            min={0}
            max={100}
            value={percent}
            onChange={(e) => setPercent(Number(e.target.value))}
            className="w-full accent-indigo-600"
          />

          <div className="flex flex-wrap gap-1 justify-center">
            {[1, 10, 20, 25, 50, 75, 100].map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => {
                  playSound('click');
                  setPercent(v);
                }}
                className={`px-2 py-1 rounded-lg font-mono text-xs font-extrabold border ${
                  percent === v
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200'
                }`}
              >
                {v}%
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* =====================================================================
   ТЕМА 48: ТРИ ГЛАВНЫЕ ЗАДАЧИ НА ПРОЦЕНТЫ
   ===================================================================== */
export function ScenePercentThreeTypes() {
  const [mode, setMode] = useState<'of' | 'ratio' | 'whole'>('of');
  const [whole, setWhole] = useState(200);
  const [pct, setPct] = useState(25);

  const part = (whole * pct) / 100;
  const onePct = whole / 100;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold uppercase tracking-wide text-indigo-600">
          🧭 3 главные формулы процентов на одной полоске
        </span>
        <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200">
          {(
            [
              ['of', 'Найти часть'],
              ['ratio', 'Сколько %?'],
              ['whole', 'Найти 100%'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                playSound('click');
                setMode(id);
              }}
              className={`px-2.5 py-1 rounded-lg text-xs font-extrabold transition ${
                mode === id ? 'bg-indigo-600 text-white' : 'text-slate-600'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-2xl bg-slate-50 border-2 border-slate-200 p-4 space-y-4">
        {/* Визуальная полоска 0% .. 100% */}
        <div className="space-y-1.5">
          <div className="flex justify-between text-xs font-extrabold">
            <span className={mode === 'of' ? 'text-indigo-700' : 'text-slate-600'}>
              Часть: <span className="font-mono">{part}</span> (
              <span className={mode === 'ratio' ? 'text-amber-600' : ''}>{pct}%</span>)
            </span>
            <span className={mode === 'whole' ? 'text-emerald-700' : 'text-slate-600'}>
              Всё целое (100%): <span className="font-mono">{whole}</span>
            </span>
          </div>

          <div className="h-11 w-full rounded-2xl bg-white border-2 border-slate-300 overflow-hidden flex">
            <div
              className="h-full bg-gradient-to-r from-indigo-600 to-violet-600 text-white font-mono text-xs font-black flex items-center justify-center transition-all duration-300"
              style={{ width: `${Math.max(10, pct)}%` }}
            >
              {pct}% ({part})
            </div>
            <div className="flex-1 flex items-center justify-center text-[11px] font-bold text-slate-400">
              {100 - pct}%
            </div>
          </div>
        </div>

        {/* Формула под выбранный тип */}
        <div className="p-3 rounded-xl bg-white border border-indigo-200 text-center space-y-1 animate-pop" key={mode}>
          {mode === 'of' && (
            <>
              <div className="text-xs font-bold text-slate-500">
                Находим {pct}% от числа {whole}: делим на 100 (находим 1%) и умножаем на {pct}
              </div>
              <div className="font-mono text-sm sm:text-base font-black text-indigo-700">
                {whole} : 100 · {pct} = {onePct} · {pct} = {part}
              </div>
            </>
          )}
          {mode === 'ratio' && (
            <>
              <div className="text-xs font-bold text-slate-500">
                Сколько % составляет {part} от {whole}? Делим часть на целое и умножаем на 100%
              </div>
              <div className="font-mono text-sm sm:text-base font-black text-amber-700">
                ({part} : {whole}) · 100% = {pct}%
              </div>
            </>
          )}
          {mode === 'whole' && (
            <>
              <div className="text-xs font-bold text-slate-500">
                Известно, что {pct}% числа равны {part}: делим на {pct} (находим 1%) и умножаем на 100
              </div>
              <div className="font-mono text-sm sm:text-base font-black text-emerald-700">
                {part} : {pct} · 100 = {onePct} · 100 = {whole}
              </div>
            </>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
        <div className="flex items-center gap-1">
          <span className="text-slate-500">Целое:</span>
          {[100, 200, 300, 400].map((w) => (
            <button
              key={w}
              type="button"
              onClick={() => {
                playSound('click');
                setWhole(w);
              }}
              className={`px-2.5 py-1 rounded-lg font-mono text-xs font-extrabold border ${
                whole === w
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200'
              }`}
            >
              {w}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1">
          <span className="text-slate-500">Процент:</span>
          {[10, 20, 25, 50, 75].map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => {
                playSound('click');
                setPct(p);
              }}
              className={`px-2.5 py-1 rounded-lg font-mono text-xs font-extrabold border ${
                pct === p
                  ? 'bg-indigo-600 text-white border-indigo-700'
                  : 'bg-white text-slate-700 border-slate-200'
              }`}
            >
              {p}%
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/* =====================================================================
   ТЕМА 49: ТЕКСТОВЫЕ ЗАДАЧИ НА ПРОЦЕНТЫ (ЦЕННИК СКИДКИ / НАЦЕНКИ В ТЕНГЕ)
   ===================================================================== */
export function SceneDiscountTag() {
  const [price, setPrice] = useState(4000);
  const [pct, setPct] = useState(20);
  const [dir, setDir] = useState<'down' | 'up'>('down');

  const delta = (price * pct) / 100;
  const finalPrice = dir === 'down' ? price - delta : price + delta;
  const finalPct = dir === 'down' ? 100 - pct : 100 + pct;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold uppercase tracking-wide text-indigo-600">
          🏷️ Магазин в тенге: скидка и наценка
        </span>
        <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200">
          <button
            type="button"
            onClick={() => {
              playSound('click');
              setDir('down');
            }}
            className={`px-2.5 py-1 rounded-lg text-xs font-extrabold transition ${
              dir === 'down' ? 'bg-emerald-600 text-white' : 'text-slate-600'
            }`}
          >
            Скидка (−%)
          </button>
          <button
            type="button"
            onClick={() => {
              playSound('click');
              setDir('up');
            }}
            className={`px-2.5 py-1 rounded-lg text-xs font-extrabold transition ${
              dir === 'up' ? 'bg-rose-600 text-white' : 'text-slate-600'
            }`}
          >
            Наценка (+%)
          </button>
        </div>
      </div>

      <div className="rounded-2xl bg-slate-50 border-2 border-slate-200 p-4 flex flex-col sm:flex-row items-center justify-around gap-4">
        {/* Старый и новый ценник */}
        <div className="p-4 rounded-2xl bg-white border-2 border-indigo-200 shadow-xs text-center min-w-[190px] space-y-1">
          <div className="text-xs font-bold text-slate-400 line-through font-mono">
            {price.toLocaleString('ru-RU')} ₸
          </div>
          <div
            className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-extrabold ${
              dir === 'down'
                ? 'bg-emerald-100 text-emerald-800'
                : 'bg-rose-100 text-rose-800'
            }`}
          >
            {dir === 'down' ? `−${pct}% (−${delta} ₸)` : `+${pct}% (+${delta} ₸)`}
          </div>
          <div className="font-mono text-3xl font-black text-slate-900 pt-1">
            {finalPrice.toLocaleString('ru-RU')} ₸
          </div>
          <div className="text-[11px] font-bold text-indigo-700">
            Это {finalPct}% от прежней цены
          </div>
        </div>

        <div className="space-y-2 text-xs font-bold text-slate-700 max-w-xs">
          <div className="p-2.5 rounded-xl bg-white border border-slate-200">
            <strong>Шаг 1:</strong> Находим {pct}% от {price} ₸ →{' '}
            <span className="font-mono text-indigo-700">
              {price} : 100 · {pct} = {delta} ₸
            </span>
          </div>
          <div className="p-2.5 rounded-xl bg-white border border-slate-200">
            <strong>Шаг 2:</strong> {dir === 'down' ? 'Вычитаем скидку' : 'Прибавляем наценку'} →{' '}
            <span className="font-mono text-emerald-700">
              {price} {dir === 'down' ? '−' : '+'} {delta} = {finalPrice} ₸
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-bold">
        <div className="p-2.5 rounded-xl bg-white border border-slate-200 flex items-center justify-between gap-2">
          <span>Цена (₸):</span>
          <div className="flex gap-1">
            {[2000, 4000, 6000, 10000].map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => {
                  playSound('click');
                  setPrice(val);
                }}
                className={`px-2 py-1 rounded-lg font-mono text-[11px] font-extrabold border ${
                  price === val
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-slate-50 text-slate-700 border-slate-200'
                }`}
              >
                {val}
              </button>
            ))}
          </div>
        </div>

        <label className="p-2.5 rounded-xl bg-white border border-slate-200 space-y-1">
          <div className="flex justify-between">
            <span>Процент:</span>
            <span className="font-mono text-indigo-700">{pct}%</span>
          </div>
          <input
            type="range"
            min={5}
            max={50}
            step={5}
            value={pct}
            onChange={(e) => setPct(Number(e.target.value))}
            className="w-full accent-indigo-600"
          />
        </label>
      </div>
    </div>
  );
}

/* =====================================================================
   ТЕМА 50: УГОЛ И ВИДЫ УГЛОВ
   ===================================================================== */
export function SceneAngleClassifier() {
  const [deg, setDeg] = useState(60);

  const cx = 150;
  const cy = 128;
  const r = 98;
  const arcR = 40;
  const rad = (-deg * Math.PI) / 180;
  const x2 = cx + r * Math.cos(rad);
  const y2 = cy + r * Math.sin(rad);
  const ax = cx + arcR * Math.cos(rad);
  const ay = cy + arcR * Math.sin(rad);

  const kind =
    deg < 90
      ? { label: 'Острый (< 90°)', cls: 'bg-emerald-500 text-white', stroke: '#10B981' }
      : deg === 90
        ? { label: 'Прямой (= 90°)', cls: 'bg-indigo-600 text-white', stroke: '#4F46E5' }
        : deg < 180
          ? { label: 'Тупой (90° < α < 180°)', cls: 'bg-amber-500 text-white', stroke: '#F59E0B' }
          : { label: 'Развёрнутый (= 180°)', cls: 'bg-violet-600 text-white', stroke: '#7C3AED' };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold uppercase tracking-wide text-indigo-600">
          📐 Покрути луч и посмотри вид угла
        </span>
        <span className={`px-3 py-1 rounded-full text-xs font-extrabold ${kind.cls}`}>
          {deg}° · {kind.label}
        </span>
      </div>

      <div className="rounded-2xl bg-slate-50 border-2 border-slate-200 p-3 flex flex-col sm:flex-row items-center justify-around gap-4">
        <svg viewBox="0 0 300 155" className="w-64 h-36 shrink-0 select-none">
          {/* Полуокружность подсказка */}
          <path
            d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
            fill="none"
            stroke="rgba(148,163,184,0.35)"
            strokeWidth={1.5}
            strokeDasharray="4 4"
          />
          {/* Ориентир 90° */}
          <line
            x1={cx}
            y1={cy}
            x2={cx}
            y2={cy - r}
            stroke="rgba(99,102,241,0.25)"
            strokeWidth={1.5}
            strokeDasharray="4 4"
          />
          {/* Сектор угла */}
          <path
            d={`M ${cx} ${cy} L ${cx + arcR} ${cy} A ${arcR} ${arcR} 0 0 0 ${ax.toFixed(1)} ${ay.toFixed(1)} Z`}
            fill={kind.stroke}
            fillOpacity={0.25}
            stroke={kind.stroke}
            strokeWidth={2}
          />
          {deg === 90 && (
            <rect
              x={cx}
              y={cy - 18}
              width={18}
              height={18}
              fill="none"
              stroke="#4F46E5"
              strokeWidth={2.5}
            />
          )}
          <line x1={cx} y1={cy} x2={cx + r} y2={cy} stroke="#1E293B" strokeWidth={3.5} strokeLinecap="round" />
          <line x1={cx} y1={cy} x2={x2} y2={y2} stroke={kind.stroke} strokeWidth={3.5} strokeLinecap="round" />
          <circle cx={cx} cy={cy} r={5} fill="#0F172A" />
        </svg>

        <div className="w-full max-w-xs space-y-3">
          <input
            type="range"
            min={10}
            max={180}
            step={5}
            value={deg}
            onChange={(e) => setDeg(Number(e.target.value))}
            className="w-full accent-indigo-600"
          />
          <div className="flex flex-wrap gap-1.5 justify-center">
            {[30, 45, 60, 90, 120, 150, 180].map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => {
                  playSound('click');
                  setDeg(v);
                }}
                className={`px-2.5 py-1 rounded-lg font-mono text-xs font-extrabold border ${
                  deg === v
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200'
                }`}
              >
                {v}°
              </button>
            ))}
          </div>
          <div className="text-center text-xs font-bold text-slate-600">
            До развёрнутого (180°) не хватает: <strong className="font-mono">{180 - deg}°</strong>
          </div>
        </div>
      </div>
    </div>
  );
}

/* =====================================================================
   ТЕМА 51: МНОГОУГОЛЬНИК (ВЕРШИНЫ, СТОРОНЫ, ДИАГОНАЛИ И ПЕРИМЕТР)
   ===================================================================== */
const POLY_NAMES: Record<number, string> = {
  3: 'Треугольник',
  4: 'Четырёхугольник (квадрат)',
  5: 'Пятиугольник',
  6: 'Шестиугольник',
  7: 'Семиугольник',
  8: 'Восьмиугольник',
};

export function ScenePolygonBuilder() {
  const [sides, setSides] = useState(5);
  const [sideLen, setSideLen] = useState(4);
  const [showDiag, setShowDiag] = useState(true);

  const vertices = Array.from({ length: sides }, (_, i) => {
    const a = -Math.PI / 2 + (2 * Math.PI * i) / sides;
    return {
      x: 90 + 66 * Math.cos(a),
      y: 90 + 66 * Math.sin(a),
    };
  });

  const pointsAttr = vertices.map((v) => `${v.x.toFixed(1)},${v.y.toFixed(1)}`).join(' ');
  const diagCount = (sides * (sides - 3)) / 2;
  const perimeter = sides * sideLen;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold uppercase tracking-wide text-indigo-600">
          ⬟ Конструктор многоугольников
        </span>
        <span className="px-3 py-1 rounded-full bg-indigo-600 text-white text-xs font-extrabold">
          {POLY_NAMES[sides]} · P = {perimeter} см
        </span>
      </div>

      <div className="rounded-2xl bg-slate-50 border-2 border-slate-200 p-4 flex flex-col sm:flex-row items-center justify-around gap-4">
        <svg viewBox="0 0 180 180" className="w-44 h-44 shrink-0 select-none">
          <polygon
            points={pointsAttr}
            fill="rgba(99, 102, 241, 0.16)"
            stroke="#4F46E5"
            strokeWidth={3}
            strokeLinejoin="round"
          />

          {/* Диагонали из первой вершины */}
          {showDiag &&
            sides > 3 &&
            vertices.slice(2, sides - 1).map((v, i) => (
              <line
                key={i}
                x1={vertices[0].x}
                y1={vertices[0].y}
                x2={v.x}
                y2={v.y}
                stroke="#F59E0B"
                strokeWidth={2}
                strokeDasharray="4 3"
              />
            ))}

          {vertices.map((v, i) => (
            <circle key={i} cx={v.x} cy={v.y} r={5} fill="#4F46E5" stroke="#FFFFFF" strokeWidth={2} />
          ))}
        </svg>

        <div className="space-y-3 w-full max-w-xs">
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="p-2 rounded-xl bg-white border border-slate-200">
              <div className="font-mono text-lg font-black text-indigo-700">{sides}</div>
              <div className="text-[10px] font-bold text-slate-500">вершин / сторон</div>
            </div>
            <div className="p-2 rounded-xl bg-white border border-slate-200">
              <div className="font-mono text-lg font-black text-amber-600">{diagCount}</div>
              <div className="text-[10px] font-bold text-slate-500">всего диагоналей</div>
            </div>
            <div className="p-2 rounded-xl bg-white border border-slate-200">
              <div className="font-mono text-lg font-black text-emerald-700">{perimeter}</div>
              <div className="text-[10px] font-bold text-slate-500">периметр (см)</div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-1">
            <span className="text-xs font-bold text-slate-500">Углов:</span>
            <div className="flex gap-1">
              {[3, 4, 5, 6, 7, 8].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => {
                    playSound('click');
                    setSides(n);
                  }}
                  className={`w-8 h-8 rounded-lg font-mono text-xs font-extrabold border ${
                    sides === n
                      ? 'bg-indigo-600 text-white border-indigo-700'
                      : 'bg-white text-slate-700 border-slate-200'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 text-xs font-bold">
            <span>Сторона: {sideLen} см</span>
            <input
              type="range"
              min={2}
              max={10}
              value={sideLen}
              onChange={(e) => setSideLen(Number(e.target.value))}
              className="w-32 accent-emerald-600"
            />
          </div>

          <button
            type="button"
            onClick={() => {
              playSound('click');
              setShowDiag((v) => !v);
            }}
            className="w-full py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-xs font-extrabold"
          >
            {showDiag ? 'Скрыть диагонали из вершины' : 'Показать диагонали'}
          </button>
        </div>
      </div>
    </div>
  );
}

/* =====================================================================
   ТЕМА 52: ОКРУЖНОСТЬ, КРУГ И КРУГОВОЙ СЕКТОР
   ===================================================================== */
export function SceneCircleSectorBuilder() {
  const [radius, setRadius] = useState(5);
  const [sectorDeg, setSectorDeg] = useState(90);

  const cx = 95;
  const cy = 95;
  const R = 74;
  const rad = ((sectorDeg - 90) * Math.PI) / 180;
  const xEnd = cx + R * Math.cos(rad);
  const yEnd = cy + R * Math.sin(rad);
  const largeArc = sectorDeg > 180 ? 1 : 0;
  const pct = Math.round((sectorDeg / 360) * 100);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold uppercase tracking-wide text-indigo-600">
          ⭕ Радиус, диаметр (d = 2r) и круговой сектор
        </span>
        <span className="px-3 py-1 rounded-full bg-indigo-600 text-white font-mono text-xs font-black">
          r = {radius} см · d = {radius * 2} см
        </span>
      </div>

      <div className="rounded-2xl bg-slate-50 border-2 border-slate-200 p-4 flex flex-col sm:flex-row items-center justify-around gap-4">
        <svg viewBox="0 0 190 190" className="w-44 h-44 shrink-0 select-none">
          <circle
            cx={cx}
            cy={cy}
            r={R}
            fill="#FFFFFF"
            stroke="#334155"
            strokeWidth={3}
          />

          {/* Круговой сектор */}
          {sectorDeg >= 360 ? (
            <circle cx={cx} cy={cy} r={R - 1.5} fill="rgba(99, 102, 241, 0.35)" />
          ) : (
            <path
              d={`M ${cx} ${cy} L ${cx} ${cy - R} A ${R} ${R} 0 ${largeArc} 1 ${xEnd.toFixed(1)} ${yEnd.toFixed(1)} Z`}
              fill="rgba(99, 102, 241, 0.35)"
              stroke="#4F46E5"
              strokeWidth={2.5}
            />
          )}

          {/* Диаметр горизонтальный */}
          <line
            x1={cx - R}
            y1={cy}
            x2={cx + R}
            y2={cy}
            stroke="#10B981"
            strokeWidth={2.5}
            strokeDasharray="5 3"
          />
          <circle cx={cx} cy={cy} r={4.5} fill="#0F172A" />
          <text x={cx + 28} y={cy + 14} fontSize={11} fontWeight={800} fill="#059669">
            d = {radius * 2}
          </text>
          <text x={cx + 6} y={cy - 34} fontSize={11} fontWeight={800} fill="#4F46E5">
            r = {radius}
          </text>
        </svg>

        <div className="w-full max-w-xs space-y-3 text-xs font-bold">
          <label className="block space-y-1">
            <div className="flex justify-between">
              <span>Радиус (r):</span>
              <span className="font-mono text-indigo-700">{radius} см (d = {radius * 2} см)</span>
            </div>
            <input
              type="range"
              min={2}
              max={12}
              value={radius}
              onChange={(e) => setRadius(Number(e.target.value))}
              className="w-full accent-emerald-600"
            />
          </label>

          <label className="block space-y-1">
            <div className="flex justify-between">
              <span>Угол сектора:</span>
              <span className="font-mono text-indigo-700">{sectorDeg}° ({pct}% круга)</span>
            </div>
            <input
              type="range"
              min={30}
              max={360}
              step={15}
              value={sectorDeg}
              onChange={(e) => setSectorDeg(Number(e.target.value))}
              className="w-full accent-indigo-600"
            />
          </label>

          <div className="flex flex-wrap gap-1 justify-center">
            {[45, 90, 120, 180, 270, 360].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => {
                  playSound('click');
                  setSectorDeg(d);
                }}
                className={`px-2 py-1 rounded-lg font-mono text-xs font-extrabold border ${
                  sectorDeg === d
                    ? 'bg-indigo-600 text-white border-indigo-700'
                    : 'bg-white text-slate-700 border-slate-200'
                }`}
              >
                {d}°
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* =====================================================================
   ТЕМА 53: ДИАГРАММЫ (КРУГОВАЯ, СТОЛБЧАТАЯ, ЛИНЕЙНАЯ НА ОДНИХ ДАННЫХ)
   ===================================================================== */
const CHART_DATA = [
  { label: 'Футбол', value: 12, color: '#4F46E5' },
  { label: 'Шахматы', value: 6, color: '#10B981' },
  { label: 'Рисование', value: 9, color: '#F59E0B' },
  { label: 'Роботы', value: 3, color: '#EC4899' },
];

const CHART_TOTAL = CHART_DATA.reduce((s, d) => s + d.value, 0);
const CHART_MAX = Math.max(...CHART_DATA.map((d) => d.value));

const CHART_SLICES = (() => {
  const result: {
    label: string;
    value: number;
    color: string;
    start: number;
    deg: number;
    pct: number;
  }[] = [];
  let acc = 0;
  for (const d of CHART_DATA) {
    const deg = (d.value / CHART_TOTAL) * 360;
    result.push({
      ...d,
      start: acc,
      deg,
      pct: Math.round((d.value / CHART_TOTAL) * 100),
    });
    acc += deg;
  }
  return result;
})();

export function SceneDiagramsSwitch() {
  const [chartType, setChartType] = useState<'pie' | 'bar' | 'line'>('pie');

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold uppercase tracking-wide text-indigo-600">
          📊 Одни и те же данные (30 учеников) в 3 видах диаграмм
        </span>
        <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200">
          {(
            [
              ['pie', 'Круговая'],
              ['bar', 'Столбчатая'],
              ['line', 'Линейная'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                playSound('click');
                setChartType(id);
              }}
              className={`px-2.5 py-1 rounded-lg text-xs font-extrabold transition ${
                chartType === id ? 'bg-indigo-600 text-white' : 'text-slate-600'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-2xl bg-slate-50 border-2 border-slate-200 p-4 flex flex-col sm:flex-row items-center justify-around gap-4">
        {chartType === 'pie' && (
          <svg viewBox="0 0 180 180" className="w-44 h-44 shrink-0 animate-pop">
            {CHART_SLICES.map((s) => {
              const r = 74;
              const cx = 90;
              const cy = 90;
              const a1 = ((s.start - 90) * Math.PI) / 180;
              const a2 = ((s.start + s.deg - 90) * Math.PI) / 180;
              const x1 = cx + r * Math.cos(a1);
              const y1 = cy + r * Math.sin(a1);
              const x2 = cx + r * Math.cos(a2);
              const y2 = cy + r * Math.sin(a2);
              const largeArc = s.deg > 180 ? 1 : 0;
              return (
                <path
                  key={s.label}
                  d={`M ${cx} ${cy} L ${x1.toFixed(1)} ${y1.toFixed(1)} A ${r} ${r} 0 ${largeArc} 1 ${x2.toFixed(1)} ${y2.toFixed(1)} Z`}
                  fill={s.color}
                  stroke="#FFFFFF"
                  strokeWidth={2}
                />
              );
            })}
          </svg>
        )}

        {chartType === 'bar' && (
          <div className="w-56 h-44 flex items-end justify-around gap-3 pt-4 pb-1 border-b-2 border-slate-300 animate-pop">
            {CHART_DATA.map((d) => (
              <div key={d.label} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
                <span className="text-xs font-extrabold text-slate-800">{d.value}</span>
                <div
                  className="w-full rounded-t-xl"
                  style={{
                    height: `${Math.round((d.value / CHART_MAX) * 80)}%`,
                    backgroundColor: d.color,
                  }}
                />
              </div>
            ))}
          </div>
        )}

        {chartType === 'line' && (
          <svg viewBox="0 0 240 160" className="w-56 h-44 shrink-0 animate-pop">
            <line x1={24} y1={132} x2={224} y2={132} stroke="#94A3B8" strokeWidth={2} />
            <line x1={24} y1={18} x2={24} y2={132} stroke="#94A3B8" strokeWidth={2} />
            <polyline
              fill="none"
              stroke="#4F46E5"
              strokeWidth={3}
              points={CHART_DATA.map(
                (d, i) => `${44 + i * 54},${132 - (d.value / CHART_MAX) * 100}`
              ).join(' ')}
            />
            {CHART_DATA.map((d, i) => {
              const x = 44 + i * 54;
              const y = 132 - (d.value / CHART_MAX) * 100;
              return (
                <g key={d.label}>
                  <circle cx={x} cy={y} r={6} fill={d.color} stroke="#FFFFFF" strokeWidth={2} />
                  <text x={x} y={y - 10} textAnchor="middle" fontSize={11} fontWeight={800} fill="#0F172A">
                    {d.value}
                  </text>
                  <text x={x} y={148} textAnchor="middle" fontSize={9} fontWeight={700} fill="#475569">
                    {d.label.slice(0, 6)}
                  </text>
                </g>
              );
            })}
          </svg>
        )}

        <div className="space-y-1.5 w-full max-w-[240px]">
          {CHART_SLICES.map((s) => (
            <div
              key={s.label}
              className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold"
            >
              <span className="flex items-center gap-2">
                <span
                  className="w-3 h-3 rounded-full shrink-0"
                  style={{ backgroundColor: s.color }}
                />
                <span>{s.label}</span>
              </span>
              <span className="font-mono text-slate-700">
                {s.value} ({s.pct}% · {Math.round(s.deg)}°)
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* =====================================================================
   ТЕМА 54: СТАТИСТИКА (СРЕДНЕЕ АРИФМЕТИЧЕСКОЕ, РАЗМАХ И МОДА)
   ===================================================================== */
export function SceneStatisticsLab() {
  const [scores, setScores] = useState<number[]>([8, 10, 7, 10, 5]);

  function bump(idx: number, delta: number) {
    playSound('click');
    setScores((prev) =>
      prev.map((v, i) => (i === idx ? Math.max(2, Math.min(10, v + delta)) : v))
    );
  }

  const sum = scores.reduce((a, b) => a + b, 0);
  const mean = (sum / scores.length).toFixed(1).replace('.', ',');
  const minVal = Math.min(...scores);
  const maxVal = Math.max(...scores);
  const range = maxVal - minVal;

  // Мода
  const freq = new Map<number, number>();
  for (const v of scores) freq.set(v, (freq.get(v) || 0) + 1);
  const maxFreq = Math.max(...freq.values());
  const modes = Array.from(freq.entries())
    .filter(([, cnt]) => cnt === maxFreq)
    .map(([v]) => v);
  const modeLabel = maxFreq <= 1 ? 'нет' : modes.join(', ');

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold uppercase tracking-wide text-indigo-600">
          📈 Поменяй баллы — статистика пересчитается сама
        </span>
        <span className="text-xs font-bold text-slate-500">Сумма = {sum}</span>
      </div>

      <div className="grid grid-cols-5 gap-2">
        {scores.map((val, i) => (
          <div
            key={i}
            className="rounded-2xl bg-slate-50 border-2 border-slate-200 p-2 flex flex-col items-center gap-1.5"
          >
            <button
              type="button"
              onClick={() => bump(i, 1)}
              className="w-full py-0.5 rounded-lg bg-white border border-slate-200 text-xs font-black"
            >
              ▲
            </button>
            <span className="font-mono text-2xl font-black text-slate-900">{val}</span>
            <button
              type="button"
              onClick={() => bump(i, -1)}
              className="w-full py-0.5 rounded-lg bg-white border border-slate-200 text-xs font-black"
            >
              ▼
            </button>
            <span className="text-[9px] font-bold text-slate-400">#{i + 1}</span>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-center">
        <div className="p-3 rounded-2xl bg-indigo-50 border border-indigo-200">
          <div className="text-[10px] font-extrabold uppercase text-indigo-600">
            Среднее арифм.
          </div>
          <div className="font-mono text-2xl font-black text-indigo-900 mt-0.5">
            {mean}
          </div>
          <div className="text-[10px] text-slate-500">
            ({sum} : {scores.length})
          </div>
        </div>

        <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200">
          <div className="text-[10px] font-extrabold uppercase text-amber-700">
            Размах
          </div>
          <div className="font-mono text-2xl font-black text-amber-900 mt-0.5">
            {range}
          </div>
          <div className="text-[10px] text-slate-500">
            ({maxVal} − {minVal})
          </div>
        </div>

        <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200">
          <div className="text-[10px] font-extrabold uppercase text-emerald-700">
            Мода (чаще всех)
          </div>
          <div className="font-mono text-2xl font-black text-emerald-900 mt-0.5">
            {modeLabel}
          </div>
          <div className="text-[10px] text-slate-500">
            {maxFreq > 1 ? `встреч. ${maxFreq} р.` : 'все разные'}
          </div>
        </div>
      </div>
    </div>
  );
}

/* =====================================================================
   ТЕМА 55: КУБ, ПАРАЛЛЕЛЕПИПЕД И ИНТЕРАКТИВНАЯ РАЗВЁРТКА КУБА
   ===================================================================== */
interface NetFace {
  r: number;
  c: number;
  id: string;
  label: string;
  pair: 'tb' | 'fb' | 'lr' | 'bad';
}

const CUBE_NETS: {
  id: string;
  name: string;
  valid: boolean;
  note: string;
  faces: NetFace[];
}[] = [
  {
    id: 'cross',
    name: 'Крест (1-4-1)',
    valid: true,
    note: 'Классическая развёртка! Нажми на любую грань — подсветится её противоположная пара.',
    faces: [
      { r: 0, c: 1, id: 'T', label: 'Верх', pair: 'tb' },
      { r: 1, c: 0, id: 'L', label: 'Лево', pair: 'lr' },
      { r: 1, c: 1, id: 'F', label: 'Перед', pair: 'fb' },
      { r: 1, c: 2, id: 'R', label: 'Право', pair: 'lr' },
      { r: 1, c: 3, id: 'B', label: 'Зад', pair: 'fb' },
      { r: 2, c: 1, id: 'D', label: 'Дно', pair: 'tb' },
    ],
  },
  {
    id: 'stairs',
    name: 'Лесенка (1-3-2)',
    valid: true,
    note: 'Тоже складывается в куб! Противоположные грани всегда лежат через одну клетку.',
    faces: [
      { r: 0, c: 0, id: 'T', label: 'Верх', pair: 'tb' },
      { r: 1, c: 0, id: 'L', label: 'Лево', pair: 'lr' },
      { r: 1, c: 1, id: 'F', label: 'Перед', pair: 'fb' },
      { r: 1, c: 2, id: 'R', label: 'Право', pair: 'lr' },
      { r: 2, c: 2, id: 'D', label: 'Дно', pair: 'tb' },
      { r: 2, c: 3, id: 'B', label: 'Зад', pair: 'fb' },
    ],
  },
  {
    id: 'trap',
    name: 'Ловушка ❌',
    valid: false,
    note: 'НЕ складывается в куб! Обе крышки оказались с одной стороны — они наложатся друг на друга, а дно останется дыркой.',
    faces: [
      { r: 0, c: 1, id: 'T1', label: 'Верх', pair: 'bad' },
      { r: 0, c: 2, id: 'T2', label: 'Верх!', pair: 'bad' },
      { r: 1, c: 0, id: 'L', label: 'Лево', pair: 'lr' },
      { r: 1, c: 1, id: 'F', label: 'Перед', pair: 'fb' },
      { r: 1, c: 2, id: 'R', label: 'Право', pair: 'lr' },
      { r: 1, c: 3, id: 'B', label: 'Зад', pair: 'fb' },
    ],
  },
];

const PAIR_STYLES: Record<NetFace['pair'], string> = {
  tb: 'bg-indigo-600 border-indigo-800 text-white',
  fb: 'bg-emerald-600 border-emerald-800 text-white',
  lr: 'bg-amber-500 border-amber-700 text-white',
  bad: 'bg-rose-600 border-rose-800 text-white',
};

export function SceneCubeNetExplorer() {
  const [netIdx, setNetIdx] = useState(0);
  const [activePair, setActivePair] = useState<NetFace['pair'] | null>('tb');
  const [edge, setEdge] = useState(3);

  const net = CUBE_NETS[netIdx];
  const cellMap = new Map(net.faces.map((f) => [`${f.r}-${f.c}`, f]));
  const surfaceArea = 6 * edge * edge;
  const volume = edge * edge * edge;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold uppercase tracking-wide text-indigo-600">
          📦 Развёртка куба: 6 граней, 12 рёбер, 8 вершин
        </span>
        <div className="flex flex-wrap gap-1">
          {CUBE_NETS.map((item, i) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                playSound('click');
                setNetIdx(i);
                setActivePair(item.valid ? 'tb' : 'bad');
              }}
              className={`px-2.5 py-1 rounded-xl text-xs font-extrabold border transition ${
                netIdx === i
                  ? item.valid
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-rose-600 text-white border-rose-700'
                  : 'bg-white text-slate-700 border-slate-200'
              }`}
            >
              {item.name}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-2xl bg-slate-50 border-2 border-slate-200 p-4 flex flex-col sm:flex-row items-center justify-around gap-4">
        {/* Сетка развёртки 3 × 4 */}
        <div className="grid grid-cols-4 gap-1.5">
          {[0, 1, 2].map((r) =>
            [0, 1, 2, 3].map((c) => {
              const face = cellMap.get(`${r}-${c}`);
              if (!face) {
                return <div key={`${r}-${c}`} className="w-14 h-14" />;
              }
              const isHighlighted = activePair === face.pair;
              return (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  onClick={() => {
                    playSound('click');
                    setActivePair(face.pair);
                  }}
                  className={`w-14 h-14 rounded-xl border-2 text-[11px] font-extrabold flex flex-col items-center justify-center transition ${
                    PAIR_STYLES[face.pair]
                  } ${isHighlighted ? 'ring-3 ring-slate-900 scale-105 shadow-md' : 'opacity-75 hover:opacity-100'}`}
                >
                  <span>{face.label}</span>
                </button>
              );
            })
          )}
        </div>

        {/* Формулы куба */}
        <div className="w-full max-w-[230px] space-y-2.5 text-xs font-bold">
          <label className="block p-2.5 rounded-xl bg-white border border-slate-200 space-y-1">
            <div className="flex justify-between">
              <span>Ребро куба (a):</span>
              <span className="font-mono text-indigo-700">{edge} см</span>
            </div>
            <input
              type="range"
              min={2}
              max={6}
              value={edge}
              onChange={(e) => setEdge(Number(e.target.value))}
              className="w-full accent-indigo-600"
            />
          </label>

          <div className="p-2.5 rounded-xl bg-white border border-slate-200 space-y-1 font-mono">
            <div className="flex justify-between">
              <span className="font-sans text-slate-500">Площадь (6a²):</span>
              <span className="text-emerald-700 font-black">{surfaceArea} см²</span>
            </div>
            <div className="flex justify-between">
              <span className="font-sans text-slate-500">Объём (a³):</span>
              <span className="text-indigo-700 font-black">{volume} см³</span>
            </div>
          </div>
        </div>
      </div>

      <div
        className={`px-3.5 py-2.5 rounded-2xl text-xs font-bold border ${
          net.valid
            ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
            : 'bg-rose-50 border-rose-200 text-rose-900'
        }`}
      >
        {net.note}
      </div>
    </div>
  );
}

/* =====================================================================
   ТЕМА 56: ЗАДАЧИ НА РАЗРЕЗАНИЕ И СКЛАДЫВАНИЕ ФИГУР
   ===================================================================== */
export function SceneCutFoldShapes() {
  const [count, setCount] = useState(3);
  const [side, setSide] = useState(4);
  const [glued, setGlued] = useState(true);

  const separatePerim = count * 4 * side;
  const hiddenEdges = (count - 1) * 2;
  const gluedPerim = 2 * (count * side + side);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold uppercase tracking-wide text-indigo-600">
          ✂️ Секрет складывания фигур (куда исчезает периметр?)
        </span>
        <span className="px-3 py-1 rounded-full bg-indigo-600 text-white font-mono text-xs font-black">
          P = {glued ? gluedPerim : separatePerim} см
        </span>
      </div>

      <div className="rounded-2xl bg-slate-50 border-2 border-slate-200 p-4 flex flex-col items-center gap-3">
        <div
          className={`flex items-center justify-center transition-all duration-300 ${
            glued ? 'gap-0' : 'gap-4'
          }`}
        >
          {Array.from({ length: count }, (_, i) => (
            <div
              key={i}
              className={`w-16 h-16 bg-indigo-500/20 border-4 border-indigo-600 flex items-center justify-center font-mono text-xs font-black text-indigo-900 transition-all ${
                glued && i > 0 ? '-ml-1 border-l-2 border-l-rose-400 border-dashed' : ''
              }`}
            >
              {side}×{side}
            </div>
          ))}
        </div>

        <div className="text-center text-xs font-bold text-slate-700 max-w-md">
          {glued ? (
            <>
              Склеили {count} квадрата → получилось <strong>{count * side} × {side} см</strong>.{' '}
              <span className="text-rose-600">
                {hiddenEdges} внутренние стороны спрятались внутри стыков
              </span>
              , поэтому периметр уменьшился с {separatePerim} до{' '}
              <strong className="text-indigo-700">{gluedPerim} см</strong>!
            </>
          ) : (
            <>
              Отдельно у каждого квадрата периметр {4 * side} см → суммарно{' '}
              <strong>{count} · {4 * side} = {separatePerim} см</strong>. Склей их в ряд!
            </>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
        <div className="flex items-center gap-2">
          <span>Квадратов:</span>
          {[2, 3, 4].map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => {
                playSound('click');
                setCount(k);
              }}
              className={`w-8 h-8 rounded-lg font-mono text-xs font-extrabold border ${
                count === k
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200'
              }`}
            >
              {k}
            </button>
          ))}
          <span className="ml-2">Сторона:</span>
          {[3, 4, 5].map((a) => (
            <button
              key={a}
              type="button"
              onClick={() => {
                playSound('click');
                setSide(a);
              }}
              className={`w-8 h-8 rounded-lg font-mono text-xs font-extrabold border ${
                side === a
                  ? 'bg-indigo-600 text-white border-indigo-700'
                  : 'bg-white text-slate-700 border-slate-200'
              }`}
            >
              {a}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            playSound('click');
            setGlued((v) => !v);
          }}
          className="btn-tactile px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 border-indigo-800 text-white text-xs font-extrabold"
        >
          {glued ? '✂️ Разрезать обратно' : '🧲 Сложить в прямоугольник'}
        </button>
      </div>
    </div>
  );
}
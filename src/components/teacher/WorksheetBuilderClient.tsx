'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import MathMarkdown from '@/components/lesson/MathMarkdown';
import SlideVisualBox from '@/components/lesson/SlideVisualBox';
import {
  ALL_GENERATORS,
  createRng,
  GENERATOR_LIST,
  type GeneratedTask,
  type TaskDifficulty,
} from '@/lib/math/generators';
import { playSound } from '@/lib/audio/sound';

export interface WorksheetClassroomOption {
  id: string;
  name: string;
}

interface Props {
  classrooms: WorksheetClassroomOption[];
  initialGeneratorIds: string[];
  initialTitle?: string;
}

type DifficultyMode = TaskDifficulty | 'progressive';

interface GeneratedVariant {
  number: number;
  tasks: {
    index: number;
    generatorId: string;
    topicTitle: string;
    difficulty: TaskDifficulty;
    task: GeneratedTask;
  }[];
}

const DIFF_LABELS: Record<DifficultyMode, string> = {
  base: 'База',
  standard: 'Стандарт',
  pro: 'Профи',
  progressive: 'Нарастающая (База → Профи)',
};

const DIFF_BADGE: Record<TaskDifficulty, string> = {
  base: 'База',
  standard: 'Стандарт',
  pro: 'Профи',
};

const VARIANT_PRESETS = [2, 4, 6, 12, 25];

function formatMathInline(raw: string): string {
  const s = raw.trim();
  if (!s) return '';
  if (s.includes('$')) return s;
  if (/\\[a-zA-Z]+/.test(s)) return `$${s}$`;
  return s;
}

function pickDifficultyForSlot(
  mode: DifficultyMode,
  slotIndex: number,
  totalSlots: number
): TaskDifficulty {
  if (mode !== 'progressive') return mode;
  if (totalSlots <= 1) return 'standard';
  const ratio = slotIndex / Math.max(1, totalSlots - 1);
  if (ratio < 0.34) return 'base';
  if (ratio < 0.72) return 'standard';
  return 'pro';
}

function generateUniqueTask(
  generatorId: string,
  difficulty: TaskDifficulty,
  baseSeed: number,
  usedInVariant: Set<string>,
  usedGlobally: Set<string>
): GeneratedTask {
  const entry = ALL_GENERATORS[generatorId] || ALL_GENERATORS.q1_properties;
  let fallbackFreshInVariant: GeneratedTask | null = null;
  let lastTask: GeneratedTask | null = null;

  for (let attempt = 0; attempt < 24; attempt++) {
    const rng = createRng((baseSeed + attempt * 1009) >>> 0);
    const task = entry.generate(difficulty, rng);
    lastTask = task;

    if (!usedInVariant.has(task.signature)) {
      if (!usedGlobally.has(task.signature)) {
        usedInVariant.add(task.signature);
        usedGlobally.add(task.signature);
        return task;
      }
      if (!fallbackFreshInVariant) {
        fallbackFreshInVariant = task;
      }
    }
  }

  const chosen = fallbackFreshInVariant || lastTask!;
  usedInVariant.add(chosen.signature);
  usedGlobally.add(chosen.signature);
  return chosen;
}

export default function WorksheetBuilderClient({
  classrooms,
  initialGeneratorIds,
  initialTitle,
}: Props) {
  const defaultIds = useMemo(() => {
    const valid = initialGeneratorIds.filter((id) => Boolean(ALL_GENERATORS[id]));
    if (valid.length > 0) return valid;
    return ['q1_properties', 'q1_equations', 'q1_div_rules', 'q1_gcd_lcm'];
  }, [initialGeneratorIds]);

  const [selectedIds, setSelectedIds] = useState<string[]>(defaultIds);
  const [quarterFilter, setQuarterFilter] = useState<number>(0);
  const [search, setSearch] = useState('');

  const [title, setTitle] = useState(
    initialTitle || 'Самостоятельная работа · Математика, 5 класс'
  );
  const [className, setClassName] = useState(classrooms[0]?.name || '5 класс');
  const [dateLabel, setDateLabel] = useState(() =>
    new Date().toLocaleDateString('ru-RU')
  );

  const [variantCount, setVariantCount] = useState<number>(4);
  const [tasksPerVariant, setTasksPerVariant] = useState<number>(6);
  const [difficultyMode, setDifficultyMode] =
    useState<DifficultyMode>('progressive');
  const [columns, setColumns] = useState<1 | 2>(2);
  const [showStudentHeader, setShowStudentHeader] = useState(true);
  const [showWorkLines, setShowWorkLines] = useState(true);
  const [includeAnswerKey, setIncludeAnswerKey] = useState(true);
  const [includeStepsInKey, setIncludeStepsInKey] = useState(false);
  const [seedBase, setSeedBase] = useState<number>(20261);

  const filteredGenerators = useMemo(() => {
    const q = search.trim().toLowerCase();
    return GENERATOR_LIST.filter((g) => {
      if (quarterFilter !== 0 && g.quarter !== quarterFilter) return false;
      if (q && !g.title.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [quarterFilter, search]);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  function toggleGenerator(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function applyPreset(kind: 'blitz' | 'quiz' | 'sor') {
    playSound('click');
    if (kind === 'blitz') {
      setTitle('Пятиминутка · Математика, 5 класс');
      setTasksPerVariant(4);
      setDifficultyMode('base');
      setColumns(2);
      setShowWorkLines(false);
    } else if (kind === 'quiz') {
      setTitle('Самостоятельная работа · Математика, 5 класс');
      setTasksPerVariant(6);
      setDifficultyMode('progressive');
      setColumns(2);
      setShowWorkLines(true);
    } else {
      setTitle('Подготовка к СОР · Математика, 5 класс');
      setTasksPerVariant(8);
      setDifficultyMode('progressive');
      setColumns(1);
      setShowWorkLines(true);
    }
  }

  function selectAllFiltered() {
    const ids = filteredGenerators.map((g) => g.id);
    setSelectedIds((prev) => Array.from(new Set([...prev, ...ids])));
  }

  function rerollNumbers() {
    playSound('click');
    setSeedBase((prev) => (prev + 7919) % 1_000_000);
  }

  const variants = useMemo<GeneratedVariant[]>(() => {
    if (selectedIds.length === 0) return [];
    const safeVariants = Math.min(30, Math.max(1, variantCount));
    const safeTasks = Math.min(12, Math.max(1, tasksPerVariant));
    const usedGlobally = new Set<string>();
    const list: GeneratedVariant[] = [];

    for (let v = 0; v < safeVariants; v++) {
      const usedInVariant = new Set<string>();
      const tasks: GeneratedVariant['tasks'] = [];

      for (let t = 0; t < safeTasks; t++) {
        const genId = selectedIds[(t + v) % selectedIds.length];
        const entry = ALL_GENERATORS[genId];
        if (!entry) continue;

        const diff = pickDifficultyForSlot(difficultyMode, t, safeTasks);
        const slotSeed =
          (seedBase + v * 104729 + t * 1543 + genId.length * 97) >>> 0;
        const task = generateUniqueTask(
          genId,
          diff,
          slotSeed,
          usedInVariant,
          usedGlobally
        );

        tasks.push({
          index: t + 1,
          generatorId: genId,
          topicTitle: entry.title,
          difficulty: diff,
          task,
        });
      }

      list.push({ number: v + 1, tasks });
    }

    return list;
  }, [selectedIds, variantCount, tasksPerVariant, difficultyMode, seedBase]);

  return (
    <div className="min-h-screen bg-[#F6F7FB] print:bg-white">
      {/* Верхняя панель (скрывается при печати) */}
      <header className="print:hidden sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 py-2.5 sm:py-0 sm:min-h-16 flex flex-wrap items-center justify-between gap-2.5">
          <div className="min-w-0">
            <h1 className="text-sm sm:text-lg font-extrabold text-slate-900 leading-tight">
              🖨️ Конструктор печатных карточек и вариантов
            </h1>
            <p className="text-[11px] sm:text-xs text-slate-500">
              Уникальные варианты без списывания · {selectedIds.length} тем ·{' '}
              {variants.length} вар. × {tasksPerVariant} зад.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={rerollNumbers}
              disabled={variants.length === 0}
              className="px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 disabled:opacity-50 text-xs font-extrabold transition"
            >
              🎲 Новые числа
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              disabled={variants.length === 0}
              className="btn-tactile px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 border-indigo-800 disabled:opacity-50 text-white text-xs sm:text-sm font-extrabold"
            >
              🖨️ Печать / PDF
            </button>
            <Link
              href="/teacher/journal"
              className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700"
            >
              ← Журнал
            </Link>
          </div>
        </div>
      </header>

      {/* Панель настроек (скрывается при печати) */}
      <section className="print:hidden max-w-6xl mx-auto px-4 pt-5 space-y-4">
        {/* Быстрые шаблоны */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-extrabold text-slate-500 uppercase">
            Шаблоны:
          </span>
          <button
            type="button"
            onClick={() => applyPreset('blitz')}
            className="px-3 py-1.5 rounded-xl bg-white hover:bg-indigo-50 border border-slate-200 hover:border-indigo-300 text-xs font-bold text-slate-700 transition"
          >
            ⚡ Пятиминутка (4 зад.)
          </button>
          <button
            type="button"
            onClick={() => applyPreset('quiz')}
            className="px-3 py-1.5 rounded-xl bg-white hover:bg-indigo-50 border border-slate-200 hover:border-indigo-300 text-xs font-bold text-slate-700 transition"
          >
            📝 Самостоятельная (6 зад.)
          </button>
          <button
            type="button"
            onClick={() => applyPreset('sor')}
            className="px-3 py-1.5 rounded-xl bg-white hover:bg-indigo-50 border border-slate-200 hover:border-indigo-300 text-xs font-bold text-slate-700 transition"
          >
            🎯 Подготовка к СОР (8 зад.)
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Левая колонка: выбор тем */}
          <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold text-slate-900">
                1. Выбери темы ({selectedIds.length} выбрано)
              </h2>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={selectAllFiltered}
                  className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[11px] font-bold"
                >
                  + Выбрать видимые
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedIds([])}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-rose-50 hover:text-rose-700 text-slate-600 text-[11px] font-bold"
                >
                  Очистить
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex p-1 bg-slate-100 rounded-xl">
                {[0, 1, 2, 3, 4].map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => setQuarterFilter(q)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold transition ${
                      quarterFilter === q
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {q === 0 ? 'Все' : `${q} ч.`}
                  </button>
                ))}
              </div>
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Поиск темы..."
                className="flex-1 min-w-[160px] px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-indigo-400"
              />
            </div>

            <div className="max-h-64 overflow-y-auto pr-1 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {filteredGenerators.map((g) => {
                const checked = selectedSet.has(g.id);
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => toggleGenerator(g.id)}
                    className={`text-left px-3 py-2 rounded-xl border text-xs transition flex items-start gap-2 ${
                      checked
                        ? 'bg-indigo-50 border-indigo-400 text-indigo-950 font-bold'
                        : 'bg-slate-50/70 border-slate-200 text-slate-700 hover:border-indigo-300'
                    }`}
                  >
                    <span className="mt-0.5 shrink-0">
                      {checked ? '☑️' : '⬜'}
                    </span>
                    <span className="leading-snug">{g.title}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Правая колонка: параметры печати */}
          <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 p-4 sm:p-5 space-y-3.5">
            <h2 className="text-sm font-extrabold text-slate-900">
              2. Параметры вариантов и печати
            </h2>

            <div className="space-y-2">
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Заголовок работы"
                className="w-full px-3 py-2 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl"
              />
              <div className="grid grid-cols-2 gap-2">
                {classrooms.length > 0 ? (
                  <select
                    value={className}
                    onChange={(e) => setClassName(e.target.value)}
                    className="px-3 py-2 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl"
                  >
                    {classrooms.map((c) => (
                      <option key={c.id} value={c.name}>
                        Класс {c.name}
                      </option>
                    ))}
                    <option value="5 класс">5 класс (общий)</option>
                  </select>
                ) : (
                  <input
                    type="text"
                    value={className}
                    onChange={(e) => setClassName(e.target.value)}
                    placeholder="Класс"
                    className="px-3 py-2 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl"
                  />
                )}
                <input
                  type="text"
                  value={dateLabel}
                  onChange={(e) => setDateLabel(e.target.value)}
                  placeholder="Дата"
                  className="px-3 py-2 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-600">
                  Вариантов (1–30)
                </label>
                <div className="flex flex-wrap gap-1">
                  {VARIANT_PRESETS.map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setVariantCount(n)}
                      className={`px-2 py-1 rounded-lg text-[11px] font-extrabold border ${
                        variantCount === n
                          ? 'bg-indigo-600 text-white border-indigo-700'
                          : 'bg-slate-50 text-slate-600 border-slate-200'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={variantCount}
                    onChange={(e) =>
                      setVariantCount(
                        Math.min(30, Math.max(1, Number(e.target.value) || 1))
                      )
                    }
                    className="w-14 px-2 py-1 text-xs font-extrabold bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-600">
                  Заданий в варианте (1–12)
                </label>
                <input
                  type="number"
                  min={1}
                  max={12}
                  value={tasksPerVariant}
                  onChange={(e) =>
                    setTasksPerVariant(
                      Math.min(12, Math.max(1, Number(e.target.value) || 1))
                    )
                  }
                  className="w-full px-3 py-1.5 text-xs font-extrabold bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-600">
                  Сложность
                </label>
                <select
                  value={difficultyMode}
                  onChange={(e) =>
                    setDifficultyMode(e.target.value as DifficultyMode)
                  }
                  className="w-full px-2.5 py-2 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl"
                >
                  {(Object.keys(DIFF_LABELS) as DifficultyMode[]).map((k) => (
                    <option key={k} value={k}>
                      {DIFF_LABELS[k]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-600">
                  Колонок на листе A4
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setColumns(1)}
                    className={`py-2 rounded-xl text-xs font-extrabold border ${
                      columns === 1
                        ? 'bg-indigo-600 text-white border-indigo-700'
                        : 'bg-slate-50 text-slate-600 border-slate-200'
                    }`}
                  >
                    1 колонка
                  </button>
                  <button
                    type="button"
                    onClick={() => setColumns(2)}
                    className={`py-2 rounded-xl text-xs font-extrabold border ${
                      columns === 2
                        ? 'bg-indigo-600 text-white border-indigo-700'
                        : 'bg-slate-50 text-slate-600 border-slate-200'
                    }`}
                  >
                    2 карточки
                  </button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1 text-xs font-semibold text-slate-700">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showStudentHeader}
                  onChange={(e) => setShowStudentHeader(e.target.checked)}
                />
                Строка для ФИО
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showWorkLines}
                  onChange={(e) => setShowWorkLines(e.target.checked)}
                />
                Поле для ответа
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeAnswerKey}
                  onChange={(e) => setIncludeAnswerKey(e.target.checked)}
                />
                Лист ключей учителя
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeStepsInKey}
                  disabled={!includeAnswerKey}
                  onChange={(e) => setIncludeStepsInKey(e.target.checked)}
                />
                С шагами решения
              </label>
            </div>
          </div>
        </div>
      </section>

      {/* Область предпросмотра и печати */}
      <main className="max-w-6xl mx-auto p-4 sm:p-6 print:p-0 print:max-w-none space-y-6">
        {variants.length === 0 ? (
          <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center space-y-2">
            <div className="text-4xl">📄</div>
            <h2 className="text-base font-extrabold text-slate-900">
              Выбери хотя бы одну тему выше
            </h2>
            <p className="text-xs text-slate-500">
              Карточки с уникальными числами и отдельный лист ответов появятся здесь мгновенно.
            </p>
          </div>
        ) : (
          <>
            <div
              className={`grid gap-4 print:gap-3 ${
                columns === 2
                  ? 'grid-cols-1 md:grid-cols-2 print:grid-cols-2'
                  : 'grid-cols-1 print:grid-cols-1'
              }`}
            >
              {variants.map((variant) => (
                <article
                  key={variant.number}
                  className="bg-white rounded-2xl border-2 border-dashed border-slate-300 p-4 sm:p-5 break-inside-avoid print:rounded-xl print:border-slate-400 print:p-3.5 space-y-3"
                >
                  <div className="border-b border-slate-200 pb-2.5 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2.5 py-0.5 rounded-lg bg-slate-900 text-white text-[11px] font-extrabold">
                        Вариант {variant.number}
                      </span>
                      <span className="text-[11px] font-bold text-slate-500">
                        {className} · {dateLabel}
                      </span>
                    </div>
                    <h3 className="text-sm font-extrabold text-slate-900 leading-snug">
                      {title}
                    </h3>
                    {showStudentHeader && (
                      <div className="text-[11px] text-slate-600 pt-1">
                        ФИО ученика: __________________________________________
                      </div>
                    )}
                  </div>

                  <ol className="space-y-3">
                    {variant.tasks.map((slot) => (
                      <li
                        key={slot.index}
                        className="text-xs sm:text-sm text-slate-900 space-y-1.5 break-inside-avoid"
                      >
                        <div className="flex items-start gap-2">
                          <span className="w-5 h-5 rounded-md bg-slate-100 border border-slate-300 text-slate-800 text-[11px] font-extrabold inline-flex items-center justify-center shrink-0 mt-0.5">
                            {slot.index}
                          </span>
                          <div className="min-w-0 flex-1 space-y-1.5">
                            <div className="leading-snug">
                              <MathMarkdown content={slot.task.prompt} />
                            </div>

                            {slot.task.visual && (
                              <div className="max-w-sm">
                                <SlideVisualBox
                                  visual={slot.task.visual}
                                  hideAnswers
                                />
                              </div>
                            )}

                            {slot.task.kind === 'choice' &&
                              Array.isArray(slot.task.options) &&
                              slot.task.options.length > 0 && (
                                <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                                  {slot.task.options.map((opt, optIdx) => (
                                    <div
                                      key={optIdx}
                                      className="px-2 py-1 rounded-lg border border-slate-200 bg-slate-50/60 text-xs flex items-center gap-1.5"
                                    >
                                      <span className="font-extrabold text-slate-500">
                                        {String.fromCharCode(65 + optIdx)})
                                      </span>
                                      <MathMarkdown
                                        content={formatMathInline(opt)}
                                      />
                                    </div>
                                  ))}
                                </div>
                              )}

                            {showWorkLines && slot.task.kind !== 'choice' && (
                              <div className="pt-1 text-[11px] text-slate-400">
                                Ответ: _______________________
                              </div>
                            )}
                          </div>
                        </div>
                      </li>
                    ))}
                  </ol>
                </article>
              ))}
            </div>

            {/* Отдельный лист ответов для учителя */}
            {includeAnswerKey && (
              <section className="bg-white rounded-3xl border-2 border-indigo-200 p-5 sm:p-6 space-y-4 break-before-page print:border-slate-400 print:rounded-xl print:p-4">
                <div className="border-b border-slate-200 pb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-extrabold text-slate-900">
                      🔑 Лист ответов для учителя
                    </h2>
                    <p className="text-xs text-slate-500">
                      {title} · {className} · {dateLabel} (код набора: #{seedBase})
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-800 text-xs font-extrabold">
                    Вариантов: {variants.length}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 print:grid-cols-2 print:gap-3">
                  {variants.map((variant) => (
                    <div
                      key={`key-${variant.number}`}
                      className="rounded-2xl border border-slate-200 p-3.5 space-y-2 break-inside-avoid"
                    >
                      <div className="text-xs font-extrabold text-indigo-800 uppercase">
                        Вариант {variant.number}
                      </div>
                      <ol className="space-y-1.5 text-xs">
                        {variant.tasks.map((slot) => (
                          <li key={slot.index} className="space-y-0.5">
                            <div className="flex flex-wrap items-baseline gap-1.5">
                              <span className="font-extrabold text-slate-700">
                                {slot.index}.
                              </span>
                              <span className="font-extrabold text-emerald-700">
                                <MathMarkdown
                                  content={formatMathInline(slot.task.answer)}
                                />
                              </span>
                              <span className="text-[10px] text-slate-400">
                                ({DIFF_BADGE[slot.difficulty]})
                              </span>
                            </div>
                            {includeStepsInKey &&
                              slot.task.steps.length > 0 && (
                                <div className="pl-4 text-[11px] text-slate-500 space-y-0.5">
                                  {slot.task.steps.map((st, sIdx) => (
                                    <div key={sIdx}>
                                      <MathMarkdown content={st} />
                                    </div>
                                  ))}
                                </div>
                              )}
                          </li>
                        ))}
                      </ol>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
}

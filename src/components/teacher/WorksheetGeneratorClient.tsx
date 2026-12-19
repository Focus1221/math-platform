'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import QRCode from 'qrcode';
import MathMarkdown from '@/components/lesson/MathMarkdown';
import SlideVisualBox from '@/components/lesson/SlideVisualBox';
import { playSound } from '@/lib/audio/sound';
import {
  ALL_GENERATORS,
  GENERATOR_LIST,
  generateFreshTask,
  type GeneratedTask,
  type TaskDifficulty,
} from '@/lib/math/generators';

export interface WorksheetClassroom {
  id: string;
  name: string;
  grade_number: number;
  students: { id: string; full_name: string }[];
}

interface Props {
  classrooms: WorksheetClassroom[];
}

type DiffPreset = TaskDifficulty | 'abc';
type LayoutPreset = 'compact2' | 'fullpage';

interface GeneratedVariant {
  index: number;
  label: string;
  studentName?: string;
  tasks: {
    num: number;
    levelLabel: string;
    points: number;
    topicTitle: string;
    task: GeneratedTask;
  }[];
  totalPoints: number;
}

const LEVEL_META: Record<TaskDifficulty, { label: string; points: number }> = {
  base: { label: 'Уровень A', points: 1 },
  standard: { label: 'Уровень B', points: 2 },
  pro: { label: 'Уровень C', points: 3 },
};

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export default function WorksheetGeneratorClient({ classrooms }: Props) {
  const availableGrades = useMemo(() => {
    const set = new Set(GENERATOR_LIST.map((g) => g.gradeNumber ?? 5));
    return Array.from(set).sort((a, b) => a - b);
  }, []);

  const [gradeFilter, setGradeFilter] = useState<number>(availableGrades[0] || 5);
  const [quarterFilter, setQuarterFilter] = useState<1 | 2 | 3 | 4>(1);
  const [selectedGenIds, setSelectedGenIds] = useState<string[]>(['q1_natural']);
  const [title, setTitle] = useState('Карточка-пятиминутка');
  const [diffPreset, setDiffPreset] = useState<DiffPreset>('abc');
  const [tasksPerVariant, setTasksPerVariant] = useState<number>(4);
  const [variantMode, setVariantMode] = useState<'count' | 'class'>('count');
  const [variantCount, setVariantCount] = useState<number>(4);
  const [selectedClassId, setSelectedClassId] = useState<string>(
    classrooms[0]?.id || ''
  );
  const [layout, setLayout] = useState<LayoutPreset>('compact2');
  const [includeAnswerKey, setIncludeAnswerKey] = useState<boolean>(true);
  const [includeStepsInKey, setIncludeStepsInKey] = useState<boolean>(false);
  const [includeQr, setIncludeQr] = useState<boolean>(true);
  const [seedNonce, setSeedNonce] = useState<number>(1);
  const [qrUrl, setQrUrl] = useState<string>('');

  const filteredGenerators = useMemo(
    () =>
      GENERATOR_LIST.filter(
        (g) => (g.gradeNumber ?? 5) === gradeFilter && g.quarter === quarterFilter
      ),
    [gradeFilter, quarterFilter]
  );

  const primaryGenId = selectedGenIds[0] || filteredGenerators[0]?.id || 'q1_natural';

  useEffect(() => {
    if (!includeQr) return;
    let cancelled = false;
    const origin =
      typeof window !== 'undefined'
        ? window.location.origin
        : 'https://math-platform-pink.vercel.app';
    const target = `${origin}/simulators?sim=generator&gen=${encodeURIComponent(primaryGenId)}`;
    QRCode.toDataURL(target, {
      width: 110,
      margin: 1,
      color: { dark: '#0F172A', light: '#FFFFFF' },
    })
      .then((url) => {
        if (!cancelled) setQrUrl(url);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [primaryGenId, includeQr]);

  const activeClass = useMemo(
    () => classrooms.find((c) => c.id === selectedClassId) || null,
    [classrooms, selectedClassId]
  );

  function toggleGen(id: string) {
    playSound('click');
    setSelectedGenIds((prev) => {
      if (prev.includes(id)) {
        return prev.length > 1 ? prev.filter((x) => x !== id) : prev;
      }
      return [...prev, id];
    });
  }

  function handleGradeChange(nextGrade: number) {
    playSound('click');
    setGradeFilter(nextGrade);
    const first = GENERATOR_LIST.find(
      (g) => (g.gradeNumber ?? 5) === nextGrade && g.quarter === quarterFilter
    ) || GENERATOR_LIST.find((g) => (g.gradeNumber ?? 5) === nextGrade);
    if (first) {
      setQuarterFilter(first.quarter);
      setSelectedGenIds([first.id]);
    }
  }

  function applyPreset(preset: 'five_min' | 'sor' | 'homework') {
    playSound('click');
    if (preset === 'five_min') {
      setTitle('Карточка-пятиминутка');
      setTasksPerVariant(3);
      setDiffPreset('abc');
      setLayout('compact2');
    } else if (preset === 'sor') {
      setTitle('Суммативное оценивание за раздел (СОР)');
      setTasksPerVariant(6);
      setDiffPreset('abc');
      setLayout('fullpage');
      setIncludeAnswerKey(true);
    } else {
      setTitle('Тренировочный лист (домашняя работа)');
      setTasksPerVariant(5);
      setDiffPreset('standard');
      setLayout('compact2');
    }
  }

  const variants: GeneratedVariant[] = useMemo(() => {
    const pool = selectedGenIds.filter((id) => Boolean(ALL_GENERATORS[id]));
    const safePool = pool.length > 0 ? pool : [primaryGenId];

    const targets: { label: string; studentName?: string }[] =
      variantMode === 'class' && activeClass && activeClass.students.length > 0
        ? activeClass.students.map((st, idx) => ({
            label: `Вариант ${idx + 1}`,
            studentName: st.full_name,
          }))
        : Array.from({ length: variantCount }, (_, idx) => ({
            label: `Вариант ${idx + 1}`,
          }));

    const globalRecent: string[] = [];

    return targets.map((target, vIdx) => {
      const localRecent: string[] = [];
      const tasks: GeneratedVariant['tasks'] = [];
      let totalPoints = 0;

      for (let tIdx = 0; tIdx < tasksPerVariant; tIdx++) {
        const genId = safePool[(tIdx + vIdx) % safePool.length];
        const entry = ALL_GENERATORS[genId];
        let diff: TaskDifficulty;
        if (diffPreset === 'abc') {
          const ratio = tasksPerVariant <= 1 ? 0 : tIdx / (tasksPerVariant - 1);
          diff = ratio < 0.4 ? 'base' : ratio < 0.8 ? 'standard' : 'pro';
        } else {
          diff = diffPreset;
        }

        const seed = hashSeed(`${seedNonce}:${vIdx}:${tIdx}:${genId}:${diff}`);
        const task = generateFreshTask(
          genId,
          diff,
          [...localRecent, ...globalRecent.slice(-12)],
          seed
        );
        localRecent.push(task.signature);
        globalRecent.push(task.signature);

        const meta = LEVEL_META[diff];
        totalPoints += meta.points;
        tasks.push({
          num: tIdx + 1,
          levelLabel: meta.label,
          points: meta.points,
          topicTitle: entry?.title || '',
          task,
        });
      }

      return {
        index: vIdx + 1,
        label: target.label,
        studentName: target.studentName,
        tasks,
        totalPoints,
      };
    });
  }, [
    selectedGenIds,
    primaryGenId,
    variantMode,
    activeClass,
    variantCount,
    tasksPerVariant,
    diffPreset,
    seedNonce,
  ]);

  return (
    <div className="min-h-screen bg-[#F6F7FB] print:bg-white">
      {/* Шапка (скрывается при печати) */}
      <header className="print:hidden sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 h-16 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-base sm:text-lg font-extrabold text-slate-900">
              🖨️ Генератор карточек, пятиминуток и вариантов СОР
            </h1>
            <p className="text-xs text-slate-500">
              Уникальные варианты с KaTeX-формулами + лист ключей для учителя · Формат A4
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/teacher/journal"
              className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700"
            >
              ← Журнал
            </Link>
            <button
              type="button"
              onClick={() => {
                playSound('click');
                setSeedNonce((n) => n + 1);
              }}
              className="px-3.5 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-800 text-xs font-extrabold transition"
            >
              🎲 Новые числа
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="btn-tactile px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 border-emerald-800 text-white text-xs sm:text-sm font-extrabold"
            >
              🖨️ Печать / PDF
            </button>
          </div>
        </div>
      </header>

      {/* Панель настроек (скрывается при печати) */}
      <section className="print:hidden max-w-6xl mx-auto px-4 pt-5 pb-3 space-y-4">
        <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-xs space-y-4">
          {/* Быстрые шаблоны */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-extrabold text-slate-500">Пресет:</span>
              <button
                type="button"
                onClick={() => applyPreset('five_min')}
                className="px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold"
              >
                ⚡ Пятиминутка (3 зад.)
              </button>
              <button
                type="button"
                onClick={() => applyPreset('sor')}
                className="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-bold"
              >
                🏆 СОР / Контрольная (6 зад.)
              </button>
              <button
                type="button"
                onClick={() => applyPreset('homework')}
                className="px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 text-xs font-bold"
              >
                📝 Тренировочный лист (5 зад.)
              </button>
            </div>

            <div className="text-xs font-bold text-slate-500">
              Сгенерировано: <strong className="text-indigo-700">{variants.length}</strong> вар. ·{' '}
              <strong>{variants.length * tasksPerVariant}</strong> задач
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Колонка 1: Выбор тем */}
            <div className="lg:col-span-2 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {availableGrades.length > 1 && (
                    <div className="inline-flex p-1 bg-slate-100 rounded-xl">
                      {availableGrades.map((g) => (
                        <button
                          key={g}
                          type="button"
                          onClick={() => handleGradeChange(g)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-extrabold transition ${
                            gradeFilter === g
                              ? 'bg-slate-900 text-white'
                              : 'text-slate-600'
                          }`}
                        >
                          {g} класс
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="inline-flex p-1 bg-slate-100 rounded-xl">
                    {([1, 2, 3, 4] as const).map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => {
                          playSound('click');
                          setQuarterFilter(q);
                        }}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold transition ${
                          quarterFilter === q
                            ? 'bg-indigo-600 text-white'
                            : 'text-slate-600'
                        }`}
                      >
                        {q} четв.
                      </button>
                    ))}
                  </div>
                </div>

                <span className="text-[11px] font-bold text-indigo-700">
                  Выбрано тем: {selectedGenIds.length}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-52 overflow-y-auto p-2 rounded-2xl bg-slate-50 border border-slate-200">
                {filteredGenerators.map((g) => {
                  const checked = selectedGenIds.includes(g.id);
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => toggleGen(g.id)}
                      className={`text-left px-2.5 py-1.5 rounded-xl border text-xs font-bold transition flex items-center gap-2 ${
                        checked
                          ? 'bg-indigo-50 border-indigo-400 text-indigo-950'
                          : 'bg-white border-slate-200 text-slate-700 hover:border-indigo-300'
                      }`}
                    >
                      <span
                        className={`w-4 h-4 rounded-md flex items-center justify-center text-[10px] shrink-0 ${
                          checked
                            ? 'bg-indigo-600 text-white'
                            : 'border border-slate-300'
                        }`}
                      >
                        {checked ? '✓' : ''}
                      </span>
                      <span className="truncate">{g.title}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Колонка 2: Параметры листа */}
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Заголовок на листе
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Задач в варианте
                  </label>
                  <select
                    value={tasksPerVariant}
                    onChange={(e) => setTasksPerVariant(Number(e.target.value))}
                    className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                  >
                    {[3, 4, 5, 6, 8, 10].map((n) => (
                      <option key={n} value={n}>
                        {n} задач
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Уровень сложности
                  </label>
                  <select
                    value={diffPreset}
                    onChange={(e) => setDiffPreset(e.target.value as DiffPreset)}
                    className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                  >
                    <option value="abc">Микс A → B → C</option>
                    <option value="base">Только База (A)</option>
                    <option value="standard">Только Стандарт (B)</option>
                    <option value="pro">Только Профи (C)</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block font-bold text-slate-700">
                  Количество вариантов
                </label>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setVariantMode('count')}
                    className={`flex-1 py-1.5 rounded-xl border font-bold ${
                      variantMode === 'count'
                        ? 'bg-indigo-600 text-white border-indigo-700'
                        : 'bg-slate-50 text-slate-600 border-slate-200'
                    }`}
                  >
                    По числу
                  </button>
                  {classrooms.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setVariantMode('class')}
                      className={`flex-1 py-1.5 rounded-xl border font-bold ${
                        variantMode === 'class'
                          ? 'bg-indigo-600 text-white border-indigo-700'
                          : 'bg-slate-50 text-slate-600 border-slate-200'
                      }`}
                    >
                      Именные на класс
                    </button>
                  )}
                </div>

                {variantMode === 'count' ? (
                  <div className="grid grid-cols-4 gap-1.5">
                    {[2, 4, 6, 12].map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => setVariantCount(cnt)}
                        className={`py-1.5 rounded-lg border font-extrabold ${
                          variantCount === cnt
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-700 border-slate-200'
                        }`}
                      >
                        {cnt} вар.
                      </button>
                    ))}
                  </div>
                ) : (
                  <select
                    value={selectedClassId}
                    onChange={(e) => setSelectedClassId(e.target.value)}
                    className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                  >
                    {classrooms.map((c) => (
                      <option key={c.id} value={c.id}>
                        Класс {c.name} ({c.students.length} уч.)
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="grid grid-cols-2 gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => setLayout('compact2')}
                  className={`py-1.5 px-2 rounded-xl border font-bold ${
                    layout === 'compact2'
                      ? 'bg-emerald-50 border-emerald-500 text-emerald-900'
                      : 'bg-white border-slate-200 text-slate-600'
                  }`}
                >
                  ✂️ 2 на лист A4
                </button>
                <button
                  type="button"
                  onClick={() => setLayout('fullpage')}
                  className={`py-1.5 px-2 rounded-xl border font-bold ${
                    layout === 'fullpage'
                      ? 'bg-emerald-50 border-emerald-500 text-emerald-900'
                      : 'bg-white border-slate-200 text-slate-600'
                  }`}
                >
                  📄 1 на стр. (СОР)
                </button>
              </div>

              <div className="flex flex-wrap gap-x-4 gap-y-1.5 pt-1">
                <label className="inline-flex items-center gap-1.5 cursor-pointer font-bold text-slate-700">
                  <input
                    type="checkbox"
                    checked={includeAnswerKey}
                    onChange={(e) => setIncludeAnswerKey(e.target.checked)}
                    className="rounded accent-indigo-600"
                  />
                  Лист ключей
                </label>
                {includeAnswerKey && (
                  <label className="inline-flex items-center gap-1.5 cursor-pointer font-bold text-slate-700">
                    <input
                      type="checkbox"
                      checked={includeStepsInKey}
                      onChange={(e) => setIncludeStepsInKey(e.target.checked)}
                      className="rounded accent-indigo-600"
                    />
                    С решениями
                  </label>
                )}
                <label className="inline-flex items-center gap-1.5 cursor-pointer font-bold text-slate-700">
                  <input
                    type="checkbox"
                    checked={includeQr}
                    onChange={(e) => setIncludeQr(e.target.checked)}
                    className="rounded accent-indigo-600"
                  />
                  QR тренажёра
                </label>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ПЕЧАТНЫЕ КАРТОЧКИ / ВАРИАНТЫ */}
      <main className="max-w-6xl mx-auto p-4 sm:p-6 print:p-0 print:max-w-none space-y-6">
        <div
          className={
            layout === 'compact2'
              ? 'grid grid-cols-1 md:grid-cols-2 gap-4 print:grid-cols-2 print:gap-3'
              : 'space-y-6 print:space-y-0'
          }
        >
          {variants.map((v, idx) => (
            <article
              key={`${seedNonce}-${v.index}`}
              className={`bg-white border-2 border-slate-300 rounded-2xl p-5 print:border-slate-500 print:rounded-xl print:p-4 break-inside-avoid ${
                layout === 'fullpage' && idx > 0 ? 'print:break-before-page' : ''
              }`}
            >
              {/* Шапка карточки */}
              <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded-md bg-slate-900 text-white text-[10px] font-extrabold">
                      {v.label}
                    </span>
                    <span className="text-[11px] font-bold text-slate-500">
                      Макс. {v.totalPoints} б.
                    </span>
                  </div>
                  <h2 className="text-sm sm:text-base font-extrabold text-slate-900 leading-tight">
                    {title || 'Карточка по математике'}
                  </h2>
                  <div className="text-[11px] text-slate-600 pt-0.5">
                    {v.studentName ? (
                      <span>
                        Ученик: <strong className="text-slate-900">{v.studentName}</strong>
                        {activeClass ? ` (${activeClass.name})` : ''}
                      </span>
                    ) : (
                      <span>ФИО: ___________________________ · Класс: _____ · Дата: ________</span>
                    )}
                  </div>
                </div>

                {includeQr && qrUrl && (
                  <div className="shrink-0 text-center">
                    <img
                      src={qrUrl}
                      alt="QR тренажёра"
                      className="w-14 h-14 rounded-lg border border-slate-200"
                    />
                    <div className="text-[8px] font-bold text-slate-400">
                      Тренажёр
                    </div>
                  </div>
                )}
              </div>

              {/* Список заданий */}
              <ol className="mt-3 space-y-3.5">
                {v.tasks.map((item) => (
                  <li key={item.num} className="space-y-1.5 break-inside-avoid">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2 min-w-0 text-xs sm:text-sm text-slate-900">
                        <span className="font-extrabold text-slate-900 shrink-0">
                          {item.num}.
                        </span>
                        <div className="min-w-0">
                          <MathMarkdown content={item.task.prompt} />
                        </div>
                      </div>
                      <span className="shrink-0 text-[10px] font-bold text-slate-500 border border-slate-200 px-1.5 py-0.5 rounded-md whitespace-nowrap">
                        {item.levelLabel} · [{item.points} б.]
                      </span>
                    </div>

                    {item.task.visual && (
                      <div className="pl-5 max-w-sm">
                        <SlideVisualBox visual={item.task.visual} />
                      </div>
                    )}

                    {Array.isArray(item.task.options) && item.task.options.length > 0 && (
                      <div className="pl-5 grid grid-cols-2 gap-1.5 text-xs text-slate-800">
                        {item.task.options.map((ch, cIdx) => (
                          <div
                            key={cIdx}
                            className="px-2 py-1 rounded-lg border border-slate-200 flex items-center gap-1.5"
                          >
                            <span className="font-extrabold">
                              {String.fromCharCode(65 + cIdx)})
                            </span>
                            <MathMarkdown content={ch} />
                          </div>
                        ))}
                      </div>
                    )}

                    <div
                      className={`pl-5 text-[11px] text-slate-400 ${
                        layout === 'fullpage' ? 'pt-6 pb-2' : 'pt-1'
                      }`}
                    >
                      Ответ: ______________________________
                    </div>
                  </li>
                ))}
              </ol>
            </article>
          ))}
        </div>

        {/* ЛИСТ КЛЮЧЕЙ ДЛЯ УЧИТЕЛЯ (всегда с новой страницы при печати) */}
        {includeAnswerKey && (
          <section className="bg-white border-2 border-indigo-200 print:border-slate-500 rounded-2xl p-5 print:p-4 print:break-before-page space-y-4">
            <div className="border-b border-slate-200 pb-2 flex items-center justify-between">
              <div>
                <h2 className="text-base font-extrabold text-slate-900">
                  🔑 Лист ключей для учителя — {title}
                </h2>
                <p className="text-[11px] text-slate-500">
                  Всего вариантов: {variants.length} · Задач в каждом: {tasksPerVariant}
                </p>
              </div>
              <span className="text-[10px] font-mono text-slate-400">
                Seed #{seedNonce}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 print:grid-cols-2">
              {variants.map((v) => (
                <div
                  key={`key-${v.index}`}
                  className="p-3 rounded-xl bg-slate-50 print:bg-white border border-slate-200 space-y-1.5 break-inside-avoid"
                >
                  <div className="text-xs font-extrabold text-slate-900">
                    {v.label}
                    {v.studentName ? ` — ${v.studentName}` : ''}
                  </div>
                  <div className="space-y-1 text-xs">
                    {v.tasks.map((item) => (
                      <div key={item.num} className="space-y-0.5">
                        <div className="flex items-baseline gap-1.5">
                          <span className="font-extrabold text-slate-700">
                            {item.num})
                          </span>
                          <span className="font-mono font-extrabold text-emerald-800">
                            {item.task.answer}
                          </span>
                          <span className="text-[10px] text-slate-400">
                            ({item.points} б.)
                          </span>
                        </div>
                        {includeStepsInKey && item.task.steps.length > 0 && (
                          <div className="pl-4 text-[10px] text-slate-600">
                            {item.task.steps.join(' → ')}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

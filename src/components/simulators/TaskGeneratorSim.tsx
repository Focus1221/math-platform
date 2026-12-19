'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import MathInput from '@/components/ui/MathInput';
import MathMarkdown from '@/components/lesson/MathMarkdown';
import SlideVisualBox from '@/components/lesson/SlideVisualBox';
import { playSound } from '@/lib/audio/sound';
import {
  ALL_GENERATORS,
  GENERATOR_LIST,
  generateFreshTask,
  isTaskAnswerCorrect,
  resolveGeneratorIdForTopic,
  type GeneratedTask,
  type TaskDifficulty,
} from '@/lib/math/generators';
import { recordMistake } from '@/lib/mistakes/mistakeStore';
import type { Topic } from '@/types/db';

interface Props {
  initialSimType?: string;
  initialGeneratorId?: string;
  topic?: Topic | null;
  onResult: (isCorrect: boolean, meta?: { generatorId: string }) => void;
}

const DIFF_META: {
  id: TaskDifficulty;
  label: string;
  icon: string;
  activeCls: string;
}[] = [
  { id: 'base', label: 'База', icon: '🌱', activeCls: 'bg-emerald-600 text-white' },
  {
    id: 'standard',
    label: 'Стандарт',
    icon: '⚡',
    activeCls: 'bg-indigo-600 text-white',
  },
  { id: 'pro', label: 'Профи', icon: '🔥', activeCls: 'bg-violet-600 text-white' },
];

const NEXT_DIFF: Record<TaskDifficulty, TaskDifficulty | null> = {
  base: 'standard',
  standard: 'pro',
  pro: null,
};

function getDeterministicSeed(genId: string, diff: TaskDifficulty): number {
  const str = `${genId}:${diff}`;
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export default function TaskGeneratorSim({
  initialSimType = 'arithmetic',
  initialGeneratorId,
  topic = null,
  onResult,
}: Props) {
  const topicKey = `${topic?.id || ''}:${initialSimType}:${initialGeneratorId || ''}`;
  const resolvedInitialId =
    initialGeneratorId && ALL_GENERATORS[initialGeneratorId]
      ? initialGeneratorId
      : resolveGeneratorIdForTopic(topic, initialSimType);

  const [prevTopicKey, setPrevTopicKey] = useState<string>(topicKey);
  const [generatorId, setGeneratorId] = useState<string>(resolvedInitialId);
  const [difficulty, setDifficulty] = useState<TaskDifficulty>('base');
  const [task, setTask] = useState<GeneratedTask>(() =>
    generateFreshTask(
      resolvedInitialId,
      'base',
      [],
      getDeterministicSeed(resolvedInitialId, 'base')
    )
  );
  const [input, setInput] = useState('');
  const [pickedChoice, setPickedChoice] = useState<string | null>(null);
  const [solvedCurrent, setSolvedCurrent] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [showSteps, setShowSteps] = useState(false);
  const [levelStreak, setLevelStreak] = useState(0);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(
    null
  );

  // Синхронизация при смене темы урока без useEffect и без лишних рендеров
  if (prevTopicKey !== topicKey) {
    setPrevTopicKey(topicKey);
    setGeneratorId(resolvedInitialId);
    setDifficulty('base');
    setTask(
      generateFreshTask(
        resolvedInitialId,
        'base',
        [],
        getDeterministicSeed(resolvedInitialId, 'base')
      )
    );
    setInput('');
    setPickedChoice(null);
    setSolvedCurrent(false);
    setShowHint(false);
    setShowSteps(false);
    setLevelStreak(0);
    setFeedback(null);
  }

  const recentSignaturesRef = useRef<string[]>([task.signature]);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  function clearPendingTimer() {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }

  useEffect(() => {
    clearPendingTimer();
    recentSignaturesRef.current = [task.signature];
    // Сбрасываем историю сигнатур только при смене темы урока
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topicKey]);

  useEffect(() => {
    return () => clearPendingTimer();
  }, []);

  function loadNextTask(
    nextGenId = generatorId,
    nextDiff = difficulty,
    resetStreak = false
  ) {
    clearPendingTimer();
    const fresh = generateFreshTask(
      nextGenId,
      nextDiff,
      recentSignaturesRef.current
    );
    recentSignaturesRef.current = [
      ...recentSignaturesRef.current.slice(-14),
      fresh.signature,
    ];
    setTask(fresh);
    setInput('');
    setPickedChoice(null);
    setSolvedCurrent(false);
    setShowHint(false);
    setShowSteps(false);
    setFeedback(null);
    if (resetStreak) setLevelStreak(0);
  }

  function handleAnswerEvaluation(rawAnswer: string) {
    if (solvedCurrent) return;
    clearPendingTimer();

    const ok = isTaskAnswerCorrect(rawAnswer, task);
    onResult(ok, { generatorId });

    if (ok) {
      setSolvedCurrent(true);
      setLevelStreak((s) => s + 1);
      setFeedback({
        ok: true,
        text: `✓ Верно! Ответ: ${task.answer}. Готовим новый пример...`,
      });
      timerRef.current = setTimeout(() => {
        loadNextTask(generatorId, difficulty, false);
      }, 1450);
    } else {
      setLevelStreak(0);
      setShowHint(true);
      recordMistake({
        generatorId,
        difficulty,
        topicTitle:
          ALL_GENERATORS[generatorId]?.title || topic?.title || 'Тренажёр',
        prompt: task.prompt,
        answer: task.answer,
        hint: task.hint,
        steps: task.steps,
      });
      setFeedback({
        ok: false,
        text: '✗ Пока неверно. Задача добавлена в «Работу над ошибками» — посмотри подсказку или разбор!',
      });
    }
  }

  function handleInputSubmit() {
    if (!input.trim() || solvedCurrent) return;
    handleAnswerEvaluation(input);
  }

  function handleChoiceClick(option: string) {
    if (solvedCurrent) return;
    setPickedChoice(option);
    handleAnswerEvaluation(option);
  }

  function handleSwitchGenerator(nextGenId: string) {
    playSound('click');
    setGeneratorId(nextGenId);
    recentSignaturesRef.current = [];
    loadNextTask(nextGenId, difficulty, true);
  }

  function handleSwitchDifficulty(nextDiff: TaskDifficulty) {
    playSound('click');
    setDifficulty(nextDiff);
    loadNextTask(generatorId, nextDiff, true);
  }

  const currentEntry = ALL_GENERATORS[generatorId] || ALL_GENERATORS.q1_properties;
  const activeGrade = currentEntry.gradeNumber ?? 5;

  const groupedGenerators = useMemo(() => {
    const groups: Record<number, typeof GENERATOR_LIST> = { 1: [], 2: [], 3: [], 4: [] };
    for (const item of GENERATOR_LIST) {
      if ((item.gradeNumber ?? 5) !== activeGrade) continue;
      groups[item.quarter].push(item);
    }
    return groups;
  }, [activeGrade]);

  function handleSwitchGrade(nextGrade: 5 | 6) {
    if (nextGrade === activeGrade) return;
    const first = GENERATOR_LIST.find((g) => (g.gradeNumber ?? 5) === nextGrade);
    if (first) handleSwitchGenerator(first.id);
  }

  const nextDifficulty = NEXT_DIFF[difficulty];
  const nextDiffMeta = nextDifficulty
    ? DIFF_META.find((d) => d.id === nextDifficulty)
    : null;

  return (
    <div className="max-w-2xl mx-auto space-y-4">
      {/* Верхняя панель: класс (5/6), выбор генератора темы и 3 уровня сложности */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <div className="inline-flex p-0.5 bg-white rounded-xl border border-slate-200 shrink-0">
            {([5, 6] as const).map((gr) => (
              <button
                key={gr}
                type="button"
                onClick={() => handleSwitchGrade(gr)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-extrabold transition ${
                  activeGrade === gr
                    ? 'bg-indigo-600 text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {gr} кл.
              </button>
            ))}
          </div>

          <select
            value={generatorId}
            onChange={(e) => handleSwitchGenerator(e.target.value)}
            className="flex-1 min-w-0 px-3 py-2 text-xs font-bold bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-indigo-500"
          >
            {([1, 2, 3, 4] as const).map((q) =>
              groupedGenerators[q].length > 0 ? (
                <optgroup key={q} label={`${activeGrade} класс · ${q} четверть`}>
                  {groupedGenerators[q].map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {entry.title}
                    </option>
                  ))}
                </optgroup>
              ) : null
            )}
          </select>
        </div>

        <div className="inline-flex p-1 bg-white rounded-xl border border-slate-200 shrink-0">
          {DIFF_META.map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => handleSwitchDifficulty(d.id)}
              className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-extrabold transition flex items-center gap-1 ${
                difficulty === d.id
                  ? `${d.activeCls} shadow-xs`
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>{d.icon}</span>
              <span>{d.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Предложение поднять уровень сложности после 3 верных ответов подряд */}
      {levelStreak >= 3 && nextDifficulty && nextDiffMeta && (
        <div className="p-3.5 rounded-2xl bg-gradient-to-r from-indigo-50 via-violet-50 to-emerald-50 border-2 border-indigo-200 flex flex-wrap items-center justify-between gap-2.5 animate-pop">
          <div className="text-xs sm:text-sm font-extrabold text-indigo-950">
            🚀 Идёшь без ошибок ({levelStreak} подряд)! Попробуешь уровень «
            {nextDiffMeta.label}»?
          </div>
          <button
            type="button"
            onClick={() => handleSwitchDifficulty(nextDifficulty)}
            className="btn-tactile px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 border-indigo-800 text-white text-xs font-extrabold shrink-0"
          >
            {nextDiffMeta.icon} Перейти на {nextDiffMeta.label} →
          </button>
        </div>
      )}

      {/* Карточка текущей задачи */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-xs space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-700 text-[11px] font-extrabold">
            <span>🎲</span>
            <span>{task.skillLabel || currentEntry.title}</span>
          </span>

          <button
            type="button"
            onClick={() => {
              playSound('click');
              loadNextTask(generatorId, difficulty, false);
            }}
            className="px-3 py-1 rounded-xl bg-slate-100 hover:bg-indigo-50 text-slate-600 hover:text-indigo-700 text-xs font-bold transition"
          >
            ↻ Другой пример
          </button>
        </div>

        {/* Условие с поддержкой LaTeX */}
        <div className="text-center text-base sm:text-lg font-bold text-slate-900">
          <MathMarkdown content={task.prompt} />
        </div>

        {/* Встроенная SVG-схема, если задача визуальная */}
        {task.visual && <SlideVisualBox visual={task.visual} hideAnswers />}

        {/* Ввод ответа или выбор кнопкой в 1 тап */}
        {task.kind === 'choice' && task.options ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {task.options.map((opt) => {
              const isPicked = pickedChoice === opt;
              const isRight = isTaskAnswerCorrect(opt, task);

              let cls =
                'bg-slate-50 border-slate-200 hover:border-indigo-400 text-slate-800';
              if (solvedCurrent && isRight) {
                cls =
                  'bg-emerald-50 border-emerald-500 text-emerald-900 ring-2 ring-emerald-200';
              } else if (isPicked && !isRight) {
                cls = 'bg-rose-50 border-rose-500 text-rose-900 animate-shake';
              }

              return (
                <button
                  key={opt}
                  type="button"
                  disabled={solvedCurrent}
                  onClick={() => handleChoiceClick(opt)}
                  className={`p-3.5 rounded-2xl border-2 text-sm font-extrabold text-center transition disabled:cursor-default ${cls}`}
                >
                  <MathMarkdown content={opt} inline />
                </button>
              );
            })}
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleInputSubmit();
            }}
            className="flex flex-col sm:flex-row gap-2 max-w-md mx-auto"
          >
            <MathInput
              value={input}
              disabled={solvedCurrent}
              onChange={setInput}
              onSubmit={handleInputSubmit}
              placeholder={task.placeholder || 'Введи ответ...'}
              className="px-4 py-2.5 text-center text-base font-bold bg-slate-50 border-2 border-slate-200 rounded-xl focus:outline-none focus:border-indigo-500 disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={solvedCurrent}
              className="btn-tactile px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 border-indigo-800 disabled:opacity-60 text-white text-sm font-extrabold shadow-xs transition shrink-0"
            >
              Проверить
            </button>
          </form>
        )}

        {/* Обратная связь */}
        {feedback && (
          <div
            className={`p-3.5 rounded-2xl border text-xs sm:text-sm font-bold flex flex-wrap items-center justify-between gap-2 animate-pop ${
              feedback.ok
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            <MathMarkdown content={feedback.text} inline />
            {feedback.ok && (
              <button
                type="button"
                onClick={() => loadNextTask(generatorId, difficulty, false)}
                className="px-3 py-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold transition shrink-0"
              >
                Дальше →
              </button>
            )}
          </div>
        )}

        {/* Подсказка */}
        {showHint && (
          <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs sm:text-sm text-amber-900 animate-pop">
            <div className="font-extrabold mb-0.5">💡 Подсказка</div>
            <MathMarkdown content={task.hint} />
          </div>
        )}

        {/* Пошаговый разбор именно для этих чисел */}
        {showSteps && task.steps.length > 0 && (
          <div className="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-200 space-y-2 animate-pop">
            <div className="text-xs font-extrabold uppercase text-indigo-700">
              👀 Пошаговый разбор
            </div>
            <ol className="space-y-1.5">
              {task.steps.map((stepText, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2 text-xs sm:text-sm text-slate-800"
                >
                  <span className="w-5 h-5 rounded-lg bg-indigo-600 text-white text-[10px] font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                    {idx + 1}
                  </span>
                  <div className="flex-1 min-w-0">
                    <MathMarkdown content={stepText} inline />
                  </div>
                </li>
              ))}
            </ol>
          </div>
        )}

        {/* Нижняя панель помощи */}
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2 border-t border-slate-100">
          {!showHint && (
            <button
              type="button"
              onClick={() => {
                playSound('click');
                setShowHint(true);
              }}
              className="text-xs font-bold text-amber-700 hover:underline"
            >
              💡 Подсказка
            </button>
          )}
          {task.steps.length > 0 && (
            <button
              type="button"
              onClick={() => {
                playSound('click');
                clearPendingTimer();
                setShowSteps((v) => !v);
              }}
              className="text-xs font-bold text-indigo-600 hover:underline"
            >
              {showSteps ? 'Скрыть разбор' : '👀 Показать пошаговый разбор'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
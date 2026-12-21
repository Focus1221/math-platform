'use client';

import { useMemo, useState } from 'react';
import MathInput from '@/components/ui/MathInput';
import MathMarkdown from '@/components/lesson/MathMarkdown';
import SlideVisualBox from '@/components/lesson/SlideVisualBox';
import ConfettiBurst from '@/components/ui/ConfettiBurst';
import { playSound } from '@/lib/audio/sound';
import {
  ALL_GENERATORS,
  generateFreshTask,
  isTaskAnswerCorrect,
  type GeneratedTask,
} from '@/lib/math/generators';
import {
  clearAllMistakes,
  resolveMistake,
  useMistakes,
  type MistakeItem,
} from '@/lib/mistakes/mistakeStore';

interface Props {
  onResult?: (isCorrect: boolean, meta?: { generatorId?: string }) => void;
}

export default function MistakeRepairSim({ onResult }: Props) {
  const mistakes = useMistakes();
  const [selectedId, setSelectedId] = useState<string>('');
  const [mode, setMode] = useState<'exact' | 'analog'>('exact');
  const [analogTask, setAnalogTask] = useState<GeneratedTask | null>(null);
  const [input, setInput] = useState('');
  const [showHint, setShowHint] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [fixedCount, setFixedCount] = useState(0);
  const [confettiKey, setConfettiKey] = useState(0);

  const activeMistake: MistakeItem | null = useMemo(() => {
    if (mistakes.length === 0) return null;
    return mistakes.find((m) => m.id === selectedId) || mistakes[0];
  }, [mistakes, selectedId]);

  function openAnalog(item: MistakeItem) {
    playSound('click');
    const gen = ALL_GENERATORS[item.generatorId];
    if (!gen) return;
    const fresh = generateFreshTask(item.generatorId, item.difficulty, []);
    setMode('analog');
    setAnalogTask(fresh);
    setInput('');
    setShowHint(false);
    setFeedback(null);
  }

  function handleCheck(e?: React.FormEvent) {
    if (e) e.preventDefault();
    if (!activeMistake || !input.trim()) return;

    const targetTask: GeneratedTask =
      mode === 'analog' && analogTask
        ? analogTask
        : {
            signature: activeMistake.id,
            kind: 'input',
            prompt: activeMistake.prompt,
            answer: activeMistake.answer,
            hint: activeMistake.hint || '',
            steps: activeMistake.steps || [],
            skillLabel: activeMistake.topicTitle,
          };

    const ok = isTaskAnswerCorrect(input, targetTask);
    onResult?.(ok, { generatorId: activeMistake.generatorId });

    if (ok) {
      playSound('celebrate');
      setConfettiKey((k) => k + 1);
      setFixedCount((c) => c + 1);
      setFeedback({
        ok: true,
        text: '🎉 Отлично! Пробел закрыт (+10 XP). Переходим к следующей задаче!',
      });
      const resolvedId = activeMistake.id;
      setTimeout(() => {
        resolveMistake(resolvedId);
        setInput('');
        setShowHint(false);
        setMode('exact');
        setAnalogTask(null);
        setFeedback(null);
      }, 950);
    } else {
      playSound('error');
      setShowHint(true);
      setFeedback({
        ok: false,
        text: '✗ Пока неверно. Посмотри подсказку или попробуй похожий пример-аналог!',
      });
    }
  }

  if (mistakes.length === 0) {
    return (
      <div className="max-w-xl mx-auto text-center py-10 space-y-3 animate-pop">
        <ConfettiBurst burstKey={confettiKey} />
        <div className="text-5xl">✨</div>
        <h3 className="text-xl font-extrabold text-slate-900">
          Банк ошибок пуст!
        </h3>
        <p className="text-sm text-slate-500">
          {fixedCount > 0
            ? `Ты только что закрыл(а) ${fixedCount} пробел(а)! Отличная работа!`
            : 'Как только ты ошибёшься в тренажёре или на Арене, сложная задача автоматически попадёт сюда для отработки.'}
        </p>
      </div>
    );
  }

  const displayPrompt =
    mode === 'analog' && analogTask ? analogTask.prompt : activeMistake!.prompt;
  const displayHint =
    mode === 'analog' && analogTask ? analogTask.hint : activeMistake!.hint;
  const displaySteps =
    mode === 'analog' && analogTask ? analogTask.steps : activeMistake!.steps;

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <ConfettiBurst burstKey={confettiKey} />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
            🔧 Работа над ошибками ({mistakes.length})
          </h3>
          <p className="text-xs text-slate-500">
            Реши задачу без подсказки — она исчезнет из списка ошибок и принесёт +10 XP!
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            playSound('click');
            clearAllMistakes();
          }}
          className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-rose-50 hover:text-rose-700 text-xs font-bold text-slate-500 transition"
        >
          Очистить список
        </button>
      </div>

      {/* Выбор задачи из очереди */}
      <div className="flex flex-wrap gap-1.5">
        {mistakes.slice(0, 8).map((m, idx) => {
          const isActive = activeMistake?.id === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                playSound('click');
                setSelectedId(m.id);
                setMode('exact');
                setAnalogTask(null);
                setInput('');
                setShowHint(false);
                setFeedback(null);
              }}
              title={m.topicTitle}
              className={`px-3 py-1.5 rounded-xl border text-xs font-extrabold transition ${
                isActive
                  ? 'bg-amber-600 text-white border-amber-700 shadow-xs'
                  : 'bg-amber-50/70 text-amber-900 border-amber-200 hover:border-amber-400'
              }`}
            >
              #{idx + 1} ·{' '}
              {m.topicTitle.length > 22
                ? `${m.topicTitle.slice(0, 22).trimEnd()}…`
                : m.topicTitle}
              {m.missCount > 1 ? ` (×${m.missCount})` : ''}
            </button>
          );
        })}
      </div>

      {/* Активная карточка отработки */}
      {activeMistake && (
        <div className="rounded-3xl bg-gradient-to-br from-amber-50/60 via-white to-indigo-50/40 border-2 border-amber-200 p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 font-extrabold">
              📚 {activeMistake.topicTitle}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  playSound('click');
                  setMode('exact');
                  setAnalogTask(null);
                  setInput('');
                  setFeedback(null);
                }}
                className={`px-2.5 py-1 rounded-lg font-extrabold border ${
                  mode === 'exact'
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                Та же задача
              </button>
              {ALL_GENERATORS[activeMistake.generatorId] && (
                <button
                  type="button"
                  onClick={() => openAnalog(activeMistake)}
                  className={`px-2.5 py-1 rounded-lg font-extrabold border ${
                    mode === 'analog'
                      ? 'bg-indigo-600 text-white border-indigo-700'
                      : 'bg-white text-indigo-700 border-indigo-200 hover:bg-indigo-50'
                  }`}
                >
                  🎲 Похожий аналог
                </button>
              )}
            </div>
          </div>

          <div className="text-base sm:text-lg font-bold text-slate-900">
            <MathMarkdown content={displayPrompt} />
          </div>

          {mode === 'analog' && analogTask?.visual && (
            <SlideVisualBox visual={analogTask.visual} />
          )}

          <form onSubmit={handleCheck} className="flex flex-col sm:flex-row gap-2">
            <MathInput
              value={input}
              onChange={setInput}
              onSubmit={() => handleCheck()}
              placeholder="Введи исправленный ответ..."
              submitLabel="✓ Исправить"
              className="px-4 py-2.5 text-sm font-bold bg-white border-2 border-slate-300 rounded-xl focus:border-indigo-500"
            />
            <button
              type="submit"
              className="btn-tactile px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 border-emerald-800 text-white text-xs sm:text-sm font-extrabold shrink-0"
            >
              ✓ Проверить
            </button>
          </form>

          {feedback && (
            <div
              className={`p-3 rounded-2xl border text-xs sm:text-sm font-extrabold animate-pop ${
                feedback.ok
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                  : 'bg-rose-50 border-rose-200 text-rose-700'
              }`}
            >
              {feedback.text}
            </div>
          )}

          {(displayHint || (displaySteps && displaySteps.length > 0)) && (
            <div>
              <button
                type="button"
                onClick={() => setShowHint((v) => !v)}
                className="text-xs font-extrabold text-indigo-600 hover:underline"
              >
                {showHint ? 'Скрыть разбор ▴' : '💡 Показать подсказку и шаги ▾'}
              </button>
              {showHint && (
                <div className="mt-2 p-3.5 rounded-2xl bg-indigo-50/70 border border-indigo-200 text-xs space-y-1.5">
                  {displayHint && (
                    <div className="font-bold text-indigo-950">
                      <MathMarkdown content={displayHint} />
                    </div>
                  )}
                  {displaySteps && displaySteps.length > 0 && (
                    <ol className="list-decimal pl-4 space-y-1 text-slate-700">
                      {displaySteps.map((st, i) => (
                        <li key={i}>
                          <MathMarkdown content={st} inline />
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

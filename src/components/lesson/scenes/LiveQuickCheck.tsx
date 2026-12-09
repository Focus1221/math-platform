'use client';

import { useRef, useState } from 'react';
import MathInput from '@/components/ui/MathInput';
import MathMarkdown from '@/components/lesson/MathMarkdown';
import SlideVisualBox from '@/components/lesson/SlideVisualBox';
import { playSound } from '@/lib/audio/sound';
import {
  generateFreshTask,
  isTaskAnswerCorrect,
  resolveGeneratorIdForTopic,
  type GeneratedTask,
} from '@/lib/math/generators';
import type { Topic } from '@/types/db';

interface Props {
  topic: Topic;
  targetCount?: number;
  onAllCorrect: () => void;
}

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export default function LiveQuickCheck({
  topic,
  targetCount = 2,
  onAllCorrect,
}: Props) {
  const genId = resolveGeneratorIdForTopic(topic);

  const [solved, setSolved] = useState(0);
  const [task, setTask] = useState<GeneratedTask>(() =>
    generateFreshTask(genId, 'base', [], hashSeed(`live:${topic.id}`))
  );
  const [input, setInput] = useState('');
  const [picked, setPicked] = useState<string | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [status, setStatus] = useState<'idle' | 'ok' | 'wrong'>('idle');
  const [done, setDone] = useState(false);

  const recentRef = useRef<string[]>([task.signature]);

  function nextExample(nextDiff: 'base' | 'standard' = 'base') {
    const fresh = generateFreshTask(genId, nextDiff, recentRef.current);
    recentRef.current = [...recentRef.current.slice(-10), fresh.signature];
    setTask(fresh);
    setInput('');
    setPicked(null);
    setShowHint(false);
    setStatus('idle');
  }

  function evaluate(raw: string) {
    if (done || status === 'ok') return;
    const ok = isTaskAnswerCorrect(raw, task);

    if (ok) {
      const nextSolved = solved + 1;
      setSolved(nextSolved);
      setStatus('ok');

      if (nextSolved >= targetCount) {
        playSound('celebrate');
        setDone(true);
        onAllCorrect();
      } else {
        playSound('success');
      }
    } else {
      playSound('error');
      setStatus('wrong');
      setShowHint(true);
    }
  }

  if (done) {
    return (
      <div className="py-5 text-center space-y-3 animate-pop">
        <div className="text-4xl">⭐</div>
        <div className="text-base sm:text-lg font-extrabold text-emerald-700">
          Отлично! Тема схвачена!
        </div>
        <p className="text-xs font-semibold text-slate-500">
          Звезда за шаг «1. Понять» зажглась. Можно идти в тренажёр или решить ещё пример здесь.
        </p>
        <button
          type="button"
          onClick={() => {
            playSound('click');
            setDone(false);
            setSolved(0);
            nextExample('standard');
          }}
          className="px-4 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 text-xs font-extrabold transition"
        >
          🎲 Ещё свежий пример (посложнее)
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold">
        <span className="text-violet-700 uppercase tracking-wide">
          ⚡ Проверь себя · Живой пример
        </span>
        <div className="flex items-center gap-2">
          <span className="px-2.5 py-0.5 rounded-full bg-violet-100 text-violet-800 tabular-nums">
            {solved} / {targetCount}
          </span>
          <button
            type="button"
            onClick={() => {
              playSound('click');
              nextExample(solved > 0 ? 'standard' : 'base');
            }}
            className="px-2.5 py-1 rounded-xl bg-slate-100 hover:bg-indigo-50 text-slate-600 hover:text-indigo-700 text-[11px] font-bold transition"
          >
            ↻ Другие числа
          </button>
        </div>
      </div>

      <div className="rounded-2xl bg-slate-50 border-2 border-slate-200 p-4 space-y-3.5 text-center">
        <div className="text-sm sm:text-base font-bold text-slate-900">
          <MathMarkdown content={task.prompt} />
        </div>

        {task.visual && <SlideVisualBox visual={task.visual} hideAnswers />}

        {task.kind === 'choice' && task.options ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {task.options.map((opt) => {
              const isPicked = picked === opt;
              const isRight = isTaskAnswerCorrect(opt, task);
              let cls =
                'bg-white border-slate-200 hover:border-indigo-400 text-slate-800';
              if (status === 'ok' && isRight) {
                cls = 'bg-emerald-50 border-emerald-500 text-emerald-900';
              } else if (isPicked && !isRight) {
                cls = 'bg-rose-50 border-rose-500 text-rose-900 animate-shake';
              }

              return (
                <button
                  key={opt}
                  type="button"
                  disabled={status === 'ok'}
                  onClick={() => {
                    setPicked(opt);
                    evaluate(opt);
                  }}
                  className={`p-3 rounded-2xl border-2 text-xs sm:text-sm font-extrabold transition ${cls}`}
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
              if (input.trim()) evaluate(input);
            }}
            className="flex flex-col sm:flex-row gap-2 max-w-sm mx-auto"
          >
            <MathInput
              value={input}
              disabled={status === 'ok'}
              onChange={setInput}
              onSubmit={() => {
                if (input.trim()) evaluate(input);
              }}
              placeholder={task.placeholder || 'Введи ответ...'}
              className="px-3.5 py-2 text-center text-sm font-bold bg-white border-2 border-slate-200 rounded-xl focus:outline-none focus:border-indigo-500"
            />
            <button
              type="submit"
              disabled={status === 'ok'}
              className="btn-tactile px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 border-indigo-800 text-white text-xs sm:text-sm font-extrabold shrink-0"
            >
              Проверить
            </button>
          </form>
        )}

        {status === 'ok' && (
          <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-extrabold text-emerald-800 animate-pop">
           <span>
  ✓ Верно! Ответ: <MathMarkdown content={task.answer} inline />
</span>
            <button
              type="button"
              onClick={() => {
                playSound('click');
                nextExample('standard');
              }}
              className="px-3 py-1 rounded-lg bg-emerald-600 text-white text-xs font-extrabold"
            >
              Следующий пример →
            </button>
          </div>
        )}

        {status === 'wrong' && (
          <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700 animate-pop">
            Почти! Попробуй ещё раз — подсказка ниже.
          </div>
        )}

        {showHint && (
          <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 text-left animate-pop">
            <strong>💡 Подсказка:</strong> <MathMarkdown content={task.hint} inline />
          </div>
        )}
      </div>
    </div>
  );
}
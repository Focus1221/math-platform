'use client';

import { useMemo, useState, useSyncExternalStore } from 'react';
import MathMarkdown from '@/components/lesson/MathMarkdown';
import SlideVisualBox from '@/components/lesson/SlideVisualBox';
import ConfettiBurst from '@/components/ui/ConfettiBurst';
import { playSound } from '@/lib/audio/sound';
import {
  getDailyChallenge,
  verifyDailyChallengeAnswer,
} from '@/lib/gamification/dailyChallenge';
import { useLocale } from '@/lib/i18n/locale';
import { UI_DICT } from '@/lib/i18n/dictionaries';
import type { BadgeDef } from '@/lib/gamification';

interface Props {
  todayIso: string;
  isLoggedIn: boolean;
  onReward?: (awardedXp: number, newBadges: BadgeDef[]) => void;
}

const DAILY_DONE_KEY = 'mathhub_daily_solved_v1';
const dailyListeners = new Set<() => void>();

function subscribeDaily(cb: () => void): () => void {
  dailyListeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === DAILY_DONE_KEY) cb();
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', onStorage);
  }
  return () => {
    dailyListeners.delete(cb);
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', onStorage);
    }
  };
}

function readSolvedDate(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(DAILY_DONE_KEY);
  } catch {
    return null;
  }
}

function markSolvedToday(dateIso: string) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DAILY_DONE_KEY, dateIso);
    for (const fn of dailyListeners) fn();
  } catch {
    // Игнорируем ограничения приватного режима
  }
}

export default function DailyChallengeCard({
  todayIso,
  isLoggedIn,
  onReward,
}: Props) {
  const locale = useLocale();
  const dict = UI_DICT[locale];
  const challenge = useMemo(() => getDailyChallenge(todayIso), [todayIso]);
  const savedSolvedDate = useSyncExternalStore(
    subscribeDaily,
    readSolvedDate,
    () => null
  );
  const alreadySolved = savedSolvedDate === todayIso;

  const [answer, setAnswer] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [wrongMsg, setWrongMsg] = useState('');
  const [showHint, setShowHint] = useState(false);
  const [showSteps, setShowSteps] = useState(false);
  const [celebrateKey, setCelebrateKey] = useState(0);
  const [xpNote, setXpNote] = useState('');

  async function submitValue(val: string) {
    const clean = val.trim();
    if (!clean || submitting || alreadySolved) return;

    setSubmitting(true);
    setWrongMsg('');

    try {
      const localOk = verifyDailyChallengeAnswer(todayIso, clean);
      if (!localOk) {
        playSound('error');
        setWrongMsg(dict.dailyWrongMsg);
        setSubmitting(false);
        return;
      }

      // Проверяем на сервере и начисляем +30 XP (если ученик вошёл)
      if (isLoggedIn) {
        const res = await fetch('/api/student/daily-challenge', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ answer: clean }),
        });
        if (res.ok) {
          const data = (await res.json()) as {
            correct?: boolean;
            awardedXp?: number;
            newBadges?: BadgeDef[];
            alreadyClaimed?: boolean;
          };
          if (data.correct) {
            markSolvedToday(todayIso);
            setShowSteps(true);
            setCelebrateKey((k) => k + 1);
            const xp = Number(data.awardedXp || 0);
            const badges = Array.isArray(data.newBadges) ? data.newBadges : [];
            if (xp > 0) {
              setXpNote(
                locale === 'kk' ? `+${xp} XP қосылды!` : `+${xp} XP начислено!`
              );
            } else if (data.alreadyClaimed) {
              setXpNote(
                locale === 'kk'
                  ? 'Бүгінгі марапат алынды'
                  : 'Награда за сегодня уже получена'
              );
            }
            onReward?.(xp, badges);
            playSound('celebrate');
            setSubmitting(false);
            return;
          }
        }
      }

      // Гость или офлайн-фолбек
      markSolvedToday(todayIso);
      setShowSteps(true);
      setCelebrateKey((k) => k + 1);
      setXpNote(
        isLoggedIn
          ? locale === 'kk'
            ? 'Шешілді! XP желі қосылғанда сақталады'
            : 'Решено! XP синхронизируется при сети'
          : locale === 'kk'
            ? 'Дұрыс! +30 XP алу үшін аккаунтқа кір'
            : 'Верно! Войди в аккаунт, чтобы получать +30 XP'
      );
      playSound('celebrate');
    } catch {
      markSolvedToday(todayIso);
      setShowSteps(true);
      setCelebrateKey((k) => k + 1);
      playSound('celebrate');
    } finally {
      setSubmitting(false);
    }
  }

  function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    submitValue(answer);
  }

  return (
    <section className="relative rounded-3xl bg-gradient-to-br from-violet-50 via-white to-indigo-50/70 border-2 border-violet-200 p-4 sm:p-5 shadow-2xs space-y-3 overflow-hidden">
      <ConfettiBurst burstKey={celebrateKey} />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="px-2.5 py-1 rounded-full bg-violet-600 text-white text-[11px] font-extrabold">
            {challenge.badgeLabel}
          </span>
          <span className="text-xs sm:text-sm font-extrabold text-slate-900">
            {challenge.title}
          </span>
        </div>

        <span
          className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold ${
            alreadySolved
              ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
              : 'bg-amber-100 text-amber-900 border border-amber-200'
          }`}
        >
          {alreadySolved ? dict.dailySolved : `+${challenge.rewardXp} XP`}
        </span>
      </div>

      <div className="text-sm sm:text-[15px] text-slate-800 leading-relaxed">
        <MathMarkdown content={challenge.task.prompt} />
      </div>

      {challenge.task.visual && (
        <div className="max-w-sm">
          <SlideVisualBox visual={challenge.task.visual} />
        </div>
      )}

      {!alreadySolved ? (
        <div className="space-y-2.5">
          {challenge.task.kind === 'choice' && challenge.task.options ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {challenge.task.options.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  disabled={submitting}
                  onClick={() => submitValue(opt)}
                  className="btn-tactile px-3 py-2.5 rounded-2xl bg-white hover:bg-violet-50 border-violet-200 text-slate-900 text-xs sm:text-sm font-extrabold"
                >
                  <MathMarkdown content={opt} />
                </button>
              ))}
            </div>
          ) : (
            <form
              onSubmit={handleFormSubmit}
              className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
            >
              <input
                type="text"
                value={answer}
                onChange={(e) => {
                  setAnswer(e.target.value);
                  if (wrongMsg) setWrongMsg('');
                }}
                placeholder={
                  challenge.task.placeholder ||
                  (locale === 'kk' ? 'Жауапты енгіз...' : 'Введи ответ...')
                }
                className="flex-1 px-4 py-2.5 rounded-2xl bg-white border-2 border-violet-200 focus:border-violet-500 focus:outline-none text-sm font-bold text-slate-900"
              />
              <button
                type="submit"
                disabled={submitting || !answer.trim()}
                className="btn-tactile px-5 py-2.5 rounded-2xl bg-violet-600 hover:bg-violet-700 border-violet-800 text-white text-xs sm:text-sm font-extrabold disabled:opacity-50 shrink-0"
              >
                {submitting ? dict.dailyChecking : dict.dailyCheck}
              </button>
            </form>
          )}

          {wrongMsg && (
            <div className="text-xs font-bold text-rose-600 animate-shake">
              {wrongMsg}
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-0.5">
            <button
              type="button"
              onClick={() => {
                playSound('click');
                setShowHint((v) => !v);
              }}
              className="text-xs font-bold text-violet-700 hover:underline"
            >
              {showHint ? dict.dailyHideHint : dict.dailyNeedHint}
            </button>
            <span className="text-[11px] font-semibold text-slate-400">
              {dict.dailyUpdatesAt}
            </span>
          </div>

          {showHint && (
            <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-950">
              <MathMarkdown content={`**${dict.dailyHintPrefix}** ${challenge.task.hint}`} />
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-2">
          <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs sm:text-sm font-extrabold text-emerald-900">
              {dict.dailyGreatAnswer}{' '}
              <span className="font-black">{challenge.task.answer}</span>
              {xpNote ? ` · ${xpNote}` : ''}
            </div>
            <button
              type="button"
              onClick={() => setShowSteps((v) => !v)}
              className="text-xs font-extrabold text-emerald-700 hover:underline"
            >
              {showSteps ? dict.dailyHideSteps : dict.dailyShowSteps}
            </button>
          </div>

          {showSteps && challenge.task.steps.length > 0 && (
            <div className="rounded-2xl bg-white border border-slate-200 p-3 space-y-1.5 text-xs text-slate-700">
              {challenge.task.steps.map((step, i) => (
                <div key={i} className="flex gap-2">
                  <span className="font-extrabold text-violet-600 shrink-0">
                    {i + 1}.
                  </span>
                  <div className="min-w-0">
                    <MathMarkdown content={step} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

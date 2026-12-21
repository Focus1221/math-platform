'use client';

import { useCallback, useMemo, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import AppNav from '@/components/layout/AppNav';
import GamificationHeader from '@/components/gamification/GamificationHeader';
import DailyChallengeCard from '@/components/gamification/DailyChallengeCard';
import { useGamification } from '@/hooks/useGamification';
import { useMistakes } from '@/lib/mistakes/mistakeStore';
import { useLocale } from '@/lib/i18n/locale';
import { UI_DICT } from '@/lib/i18n/dictionaries';
import { cleanSectionName, formatShortRuDate } from '@/lib/format/cleanTopic';
import { getLastLessonStorageKey } from '@/lib/storage/userStorage';
import { showToast } from '@/lib/ui/feedbackStore';
import type { Course, Profile } from '@/types/db';

export interface TodayScheduleCard {
  id: string;
  classroomId: string;
  classroomName: string;
  topicId: string;
  topicOrder: number;
  topicTitle: string;
  topicSection: string;
  topicValueExample: string;
  isAssessment: boolean;
  courseSlug: string;
  courseTitle: string;
  lessonDate: string;
  hwDueDate: string | null;
  note: string;
  totalTasks: number;
  doneTasks: number;
  earnedPoints: number;
  maxPoints: number;
  isCompleted: boolean;
}

export interface RecentGradedCard {
  id: string;
  topicId: string;
  topicTitle: string;
  courseSlug: string;
  score: number;
  maxPoints: number;
  teacherComment: string;
}

export interface RecentFoCard {
  id: string;
  topicId: string;
  topicOrder: number;
  topicTitle: string;
  courseSlug: string;
  totalScore: number;
  maxTotal: number;
  isAbsent: boolean;
  comment: string;
  updatedAt: string;
}

export interface ClassCommunityData {
  classroomName: string;
  studentCount: number;
  totalSolved: number;
  goalTarget: number;
  top5: Array<{
    displayName: string;
    xp: number;
    streakDays: number;
    isMe: boolean;
  }>;
}

interface ClassroomOption {
  id: string;
  name: string;
  join_code: string;
}

interface LastLessonSnapshot {
  courseId: string;
  courseTitle: string;
  pathname: string;
  topicId: string;
  topicTitle: string;
  orderIndex: number;
  quarter: number;
  tab: 'theory' | 'interactive' | 'homework';
  updatedAt: number;
}

interface Props {
  profile: Profile | null;
  studentClassroom: ClassroomOption | null;
  teacherClassrooms: ClassroomOption[];
  schedules: TodayScheduleCard[];
  recentGraded: RecentGradedCard[];
  recentFoScores?: RecentFoCard[];
  classCommunity?: ClassCommunityData | null;
  courses: Course[];
  stats: {
    completedTopics: number;
    simSolved: number;
    bestStreak: number;
  };
  todayIso: string;
  tomorrowIso: string;
}

const TAB_LABELS: Record<LastLessonSnapshot['tab'], { ru: string; kk: string }> = {
  theory: { ru: '📘 Слайды и конспект', kk: '📘 Слайдтар мен конспект' },
  interactive: { ru: '🎮 Тренажёр', kk: '🎮 Тренажер' },
  homework: { ru: '📝 Домашнее задание', kk: '📝 Үй тапсырмасы' },
};

const QUICK_SIMS = [
  {
    id: 'fractions_visual',
    icon: '🍕',
    name: 'Пицца дробей',
    nameKk: 'Бөлшектер пиццасы',
    desc: 'Доли и сравнение',
    descKk: 'Үлестер және салыстыру',
  },
  {
    id: 'divisibility',
    icon: '⚡',
    name: 'Блиц: Делимость',
    nameKk: 'Блиц: Бөлінгіштік',
    desc: 'На 2, 3, 5, 9, 10',
    descKk: '2, 3, 5, 9, 10 сандарына',
  },
  {
    id: 'percent_grid',
    icon: '💯',
    name: 'Проценты 10×10',
    nameKk: 'Пайыздар 10×10',
    desc: 'Сетка и дроби',
    descKk: 'Тор және бөлшектер',
  },
  {
    id: 'diagrams',
    icon: '📊',
    name: 'Диаграммы',
    nameKk: 'Диаграммалар',
    desc: 'Круги и столбцы',
    descKk: 'Дөңгелек және бағандар',
  },
];

function shiftIsoDays(iso: string, deltaDays: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  return new Date(Date.UTC(y, m - 1, d + deltaDays)).toISOString().slice(0, 10);
}

function subscribeLastLesson(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener('storage', callback);
  return () => window.removeEventListener('storage', callback);
}

function readLastLessonRaw(storageKey: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(storageKey);
  } catch {
    return null;
  }
}

function parseLastLesson(raw: string | null): LastLessonSnapshot | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<LastLessonSnapshot>;
    if (
      !parsed ||
      typeof parsed.pathname !== 'string' ||
      !parsed.pathname.startsWith('/courses/') ||
      typeof parsed.topicId !== 'string' ||
      typeof parsed.topicTitle !== 'string'
    ) {
      return null;
    }
    const safeTab: LastLessonSnapshot['tab'] =
      parsed.tab === 'interactive' || parsed.tab === 'homework'
        ? parsed.tab
        : 'theory';
    return {
      courseId: parsed.courseId || '',
      courseTitle: parsed.courseTitle || 'Курс математики',
      pathname: parsed.pathname,
      topicId: parsed.topicId,
      topicTitle: parsed.topicTitle,
      orderIndex: Number(parsed.orderIndex) || 1,
      quarter: Number(parsed.quarter) || 1,
      tab: safeTab,
      updatedAt: Number(parsed.updatedAt) || 0,
    };
  } catch {
    return null;
  }
}

export default function TodayClient({
  profile,
  studentClassroom,
  teacherClassrooms,
  schedules,
  recentGraded,
  recentFoScores = [],
  classCommunity = null,
  courses,
  stats,
  todayIso,
  tomorrowIso,
}: Props) {
  const router = useRouter();
  const isTeacher = profile?.role === 'teacher';
  const locale = useLocale();
  const dict = UI_DICT[locale];
  const [selectedClassId, setSelectedClassId] = useState<string>(
    teacherClassrooms[0]?.id || ''
  );
  const [joinCode, setJoinCode] = useState('');
  const [joiningClass, setJoiningClass] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);

  const lastLessonStorageKey = getLastLessonStorageKey(profile?.id);
  const readScopedLastLesson = useCallback(
    () => readLastLessonRaw(lastLessonStorageKey),
    [lastLessonStorageKey]
  );

  const lastLessonRaw = useSyncExternalStore(
    subscribeLastLesson,
    readScopedLastLesson,
    () => null
  );
  const lastLesson = useMemo(() => parseLastLesson(lastLessonRaw), [lastLessonRaw]);

  const mistakes = useMistakes();

  const {
    stats: gamificationStats,
    rewardBanner,
    applyExternalReward,
  } = useGamification(Boolean(profile && !isTeacher));

  async function handleJoinClass(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = joinCode.trim().toUpperCase();
    if (!cleaned || joiningClass) return;

    setJoiningClass(true);
    setJoinError(null);
    try {
      const res = await fetch('/api/student/join-class', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ classCode: cleaned }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setJoinError(data.error || 'Не удалось присоединиться к классу.');
        return;
      }
      setJoinCode('');
      showToast(
        `Вы присоединились к классу ${data.classroom?.name || cleaned}!`,
        'success'
      );
      router.refresh();
    } catch {
      setJoinError('Сетевая ошибка. Попробуйте ещё раз.');
    } finally {
      setJoiningClass(false);
    }
  }

  const firstName = profile?.full_name?.trim().split(/\s+/)[0] || '';
  const defaultCourse = courses[0] || null;

  const filteredSchedules = useMemo(() => {
    if (isTeacher && selectedClassId) {
      return schedules.filter((s) => s.classroomId === selectedClassId);
    }
    return schedules;
  }, [isTeacher, selectedClassId, schedules]);

  const todayLessons = useMemo(
    () => filteredSchedules.filter((s) => s.lessonDate === todayIso),
    [filteredSchedules, todayIso]
  );

  const tomorrowLessons = useMemo(
    () => filteredSchedules.filter((s) => s.lessonDate === tomorrowIso),
    [filteredSchedules, tomorrowIso]
  );

  const upcomingLessons = useMemo(
    () =>
      filteredSchedules
        .filter((s) => s.lessonDate > tomorrowIso)
        .sort((a, b) => a.lessonDate.localeCompare(b.lessonDate))
        .slice(0, 3),
    [filteredSchedules, tomorrowIso]
  );

  const overdueCutoffIso = useMemo(
    () => shiftIsoDays(todayIso, -14),
    [todayIso]
  );

  const activeHomework = useMemo(() => {
    return filteredSchedules
      .filter((s) => {
        if (s.totalTasks <= 0) return false;
        const dueDate = s.hwDueDate ?? s.lessonDate;
        const allDone = s.doneTasks >= s.totalTasks;
        return allDone ? dueDate >= todayIso : dueDate >= overdueCutoffIso;
      })
      .sort((a, b) =>
        (a.hwDueDate ?? a.lessonDate).localeCompare(b.hwDueDate ?? b.lessonDate)
      );
  }, [filteredSchedules, todayIso, overdueCutoffIso]);

  const showCompactResume =
    Boolean(lastLesson) &&
    todayLessons.length > 0 &&
    !todayLessons.some((l) => l.topicId === lastLesson?.topicId);

  function getDueBadge(dueDate: string | null) {
    if (!dueDate) {
      return { label: 'Домашнее задание', cls: 'bg-amber-100 text-amber-800' };
    }
    if (dueDate < todayIso) {
      return {
        label: `Просрочено (${formatShortRuDate(dueDate)})`,
        cls: 'bg-rose-100 text-rose-700',
      };
    }
    if (dueDate === todayIso) {
      return { label: 'Сдать сегодня', cls: 'bg-amber-500 text-white' };
    }
    if (dueDate === tomorrowIso) {
      return { label: 'Сдать до завтра', cls: 'bg-amber-100 text-amber-900' };
    }
    return {
      label: `Сдать до ${formatShortRuDate(dueDate)}`,
      cls: 'bg-amber-100 text-amber-800',
    };
  }

  return (
    <div className="min-h-screen flex flex-col">
      <AppNav profile={profile} />

      <main className="max-w-5xl w-full mx-auto px-4 pt-6 pb-28 md:pb-10 space-y-6">
        {/* Приветствие и живая статистика */}
        <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                {profile ? `${dict.todayHello}, ${firstName}!` : dict.todayWelcome}
              </h1>
              {studentClassroom && (
                <span className="px-2.5 py-1 rounded-full bg-indigo-100 text-indigo-800 text-xs font-extrabold">
                  {studentClassroom.name}
                </span>
              )}
              {isTeacher && (
                <span className="px-2.5 py-1 rounded-full bg-slate-900 text-white text-xs font-bold">
                  👨‍🏫 Учитель
                </span>
              )}
            </div>
            <p className="text-sm text-slate-500">
              {isTeacher ? dict.todaySubTeacher : dict.todaySubStudent}
            </p>
          </div>

          {isTeacher ? (
            teacherClassrooms.length > 0 && (
              <div className="flex items-center gap-2 bg-white px-3.5 py-2 rounded-2xl border border-slate-200 shadow-xs shrink-0">
                <span className="text-xs font-bold text-slate-500">
                  {dict.todayClassLabel}
                </span>
                <select
                  value={selectedClassId}
                  onChange={(e) => setSelectedClassId(e.target.value)}
                  className="text-xs sm:text-sm font-extrabold text-indigo-700 bg-transparent focus:outline-none cursor-pointer"
                >
                  {teacherClassrooms.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.join_code})
                    </option>
                  ))}
                </select>
              </div>
            )
          ) : (
            profile && (
              <div className="flex items-center gap-2.5 shrink-0">
                <div className="bg-white px-3.5 py-2 rounded-2xl border border-slate-200 shadow-xs text-center">
                  <div className="text-lg font-extrabold text-emerald-600 tabular-nums leading-none">
                    {stats.completedTopics}
                  </div>
                  <div className="text-[10px] font-bold text-slate-500 mt-0.5">
                    {dict.todayStatTopics}
                  </div>
                </div>
                <div className="bg-white px-3.5 py-2 rounded-2xl border border-slate-200 shadow-xs text-center">
                  <div className="text-lg font-extrabold text-indigo-600 tabular-nums leading-none">
                    {stats.simSolved}
                  </div>
                  <div className="text-[10px] font-bold text-slate-500 mt-0.5">
                    {dict.todayStatSims}
                  </div>
                </div>
              </div>
            )
          )}
        </section>

        {/* Панель уровня, XP, стрика и наград */}
        {profile && !isTeacher && (
          <GamificationHeader stats={gamificationStats} rewardBanner={rewardBanner} />
        )}

        {/* Форма присоединения к классу по коду для откреплённых учеников */}
        {profile && !isTeacher && !studentClassroom && (
          <section className="rounded-3xl bg-gradient-to-r from-sky-50 via-white to-indigo-50 border-2 border-indigo-200 p-4 sm:p-5 shadow-xs space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-2xl bg-indigo-600 text-white flex items-center justify-center text-xl shrink-0 shadow-xs">
                  🏫
                </div>
                <div>
                  <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
                    {dict.todayJoinTitle}
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {dict.todayJoinSub}
                  </p>
                </div>
              </div>

              <form
                onSubmit={handleJoinClass}
                className="flex items-center gap-2 shrink-0 w-full sm:w-auto"
              >
                <input
                  type="text"
                  value={joinCode}
                  onChange={(e) => {
                    setJoinCode(e.target.value.toUpperCase());
                    if (joinError) setJoinError(null);
                  }}
                  placeholder={dict.todayJoinPlaceholder}
                  maxLength={32}
                  aria-label={dict.todayJoinTitle}
                  className="flex-1 sm:w-44 px-3.5 py-2.5 rounded-2xl border border-indigo-200 bg-white text-sm font-bold uppercase tracking-wider text-slate-900 placeholder:normal-case placeholder:tracking-normal placeholder:font-medium focus:outline-none focus:ring-2 focus:ring-indigo-400"
                />
                <button
                  type="submit"
                  disabled={joiningClass || !joinCode.trim()}
                  className="btn-tactile px-4 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 border-indigo-800 text-white text-xs sm:text-sm font-extrabold disabled:opacity-50 shrink-0"
                >
                  {joiningClass ? dict.todayJoiningBtn : dict.todayJoinBtn}
                </button>
              </form>
            </div>
            {joinError && (
              <p
                role="alert"
                className="text-xs font-bold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2"
              >
                {joinError}
              </p>
            )}
          </section>
        )}

        {/* Банк ошибок: быстрый ремонт пробелов */}
        {!isTeacher && mistakes.length > 0 && (
          <div className="rounded-3xl bg-gradient-to-r from-amber-50 via-orange-50/70 to-rose-50/60 border-2 border-amber-300 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-pop">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-2xl bg-amber-600 text-white flex items-center justify-center text-xl shrink-0 shadow-xs">
                🔧
              </div>
              <div>
                <div className="text-sm sm:text-base font-extrabold text-amber-950">
                  {dict.todayMistakesTitle}: {mistakes.length}{' '}
                  {locale === 'kk'
                    ? 'есеп'
                    : mistakes.length % 10 === 1 && mistakes.length % 100 !== 11
                      ? 'задача'
                      : mistakes.length % 10 >= 2 &&
                          mistakes.length % 10 <= 4 &&
                          (mistakes.length % 100 < 10 || mistakes.length % 100 >= 20)
                        ? 'задачи'
                        : 'задач'}
                </div>
                <p className="text-xs text-amber-900/80 mt-0.5">
                  {dict.todayMistakesSub}
                </p>
              </div>
            </div>
            <Link
              href="/simulators?sim=mistakes"
              className="btn-tactile px-5 py-2.5 rounded-2xl bg-amber-600 hover:bg-amber-700 border-amber-800 text-white text-xs sm:text-sm font-extrabold text-center shrink-0"
            >
              {dict.todayMistakesBtn}
            </Link>
          </div>
        )}

        {/* Задача дня (+30 XP) */}
        {!isTeacher && (
          <DailyChallengeCard
            todayIso={todayIso}
            isLoggedIn={Boolean(profile)}
            onReward={(xp, badges) =>
              applyExternalReward(xp, badges, locale === 'kk' ? '🌅 Күн есебі' : '🌅 Задача дня')
            }
          />
        )}

        {/* Если гость ещё не вошёл */}
        {!profile && (
          <div className="bg-gradient-to-br from-indigo-600 to-violet-600 rounded-3xl p-6 text-white shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-lg sm:text-xl font-extrabold">
                {dict.todayGuestTitle}
              </h2>
              <p className="text-xs sm:text-sm text-indigo-100">
                {dict.todayGuestSub}
              </p>
            </div>
            <Link
              href="/login"
              className="btn-tactile px-5 py-3 rounded-2xl bg-white text-indigo-700 border-indigo-200 text-sm font-extrabold text-center shrink-0"
            >
              {dict.todayGuestBtn}
            </Link>
          </div>
        )}

        {/* ГЛАВНЫЙ ФОКУС: УРОК СЕГОДНЯ */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-emerald-700 flex items-center gap-2">
              <span className="relative flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
              </span>
              {dict.todaySectionNow}
            </h2>
            <span className="text-xs font-semibold text-slate-400">
              {formatShortRuDate(todayIso)}
            </span>
          </div>

          {todayLessons.length > 0 ? (
            <div className="space-y-3">
              {todayLessons.map((lesson) => (
                <div
                  key={lesson.id}
                  className="bg-gradient-to-br from-emerald-50/90 via-white to-teal-50/40 rounded-3xl border-2 border-emerald-400 shadow-sm p-5 sm:p-6 space-y-4 animate-pop"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="px-2.5 py-1 rounded-full bg-emerald-500 text-white font-extrabold">
                        {dict.todayBadgeNow}
                      </span>
                      <span className="font-bold text-emerald-800">
                        {cleanSectionName(lesson.topicSection)}
                      </span>
                      {lesson.isAssessment && (
                        <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 font-extrabold">
                          🏆 СОР / СОЧ
                        </span>
                      )}
                    </div>
                    {lesson.isCompleted && (
                      <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
                        {dict.todayBadgeDone}
                      </span>
                    )}
                  </div>

                  <div>
                    <h3 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                      {lesson.topicTitle}
                    </h3>
                    {lesson.note && (
                      <p className="mt-1.5 text-xs sm:text-sm font-semibold text-emerald-900 bg-emerald-100/70 px-3 py-2 rounded-xl">
                        💬 {locale === 'kk' ? 'Мұғалімнен:' : 'От учителя:'} {lesson.note}
                      </p>
                    )}
                    {lesson.topicValueExample && !lesson.note && (
                      <p className="mt-1.5 text-xs sm:text-sm text-slate-600 line-clamp-2">
                        {lesson.topicValueExample}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-600">
                      <span className="px-2.5 py-1 rounded-xl bg-white border border-slate-200">
                        {dict.todayBadgeNotes}
                      </span>
                      <span className="px-2.5 py-1 rounded-xl bg-white border border-slate-200">
                        {dict.todayBadgeSim}
                      </span>
                      {lesson.totalTasks > 0 && (
                        <span className="px-2.5 py-1 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 font-bold">
                          📝 {locale === 'kk' ? 'ҮЖ:' : 'ДЗ:'} {lesson.doneTasks}/{lesson.totalTasks}
                        </span>
                      )}
                    </div>

                    <Link
                      href={`/courses/${lesson.courseSlug}?topic=${lesson.topicId}`}
                      prefetch={false}
                      className="btn-tactile px-5 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 border-emerald-800 text-white text-sm font-extrabold shadow-xs"
                    >
                      {dict.todayOpenLesson}
                    </Link>
                  </div>
                </div>
              ))}

              {/* Компактная полоска возврата, если недавно был открыт другой урок */}
              {showCompactResume && lastLesson && (
                <div className="bg-white rounded-2xl border border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="px-2.5 py-1 rounded-xl bg-indigo-50 text-indigo-700 text-xs font-extrabold shrink-0">
                      {dict.todayResume}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">
                        {lastLesson.orderIndex}. {lastLesson.topicTitle}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {lastLesson.courseTitle} · {TAB_LABELS[lastLesson.tab][locale]}
                      </div>
                    </div>
                  </div>
                  <Link
                    href={`${lastLesson.pathname}?topic=${lastLesson.topicId}&tab=${lastLesson.tab}`}
                    prefetch={false}
                    className="px-3.5 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-extrabold transition shrink-0"
                  >
                    {dict.todayBackToLesson}
                  </Link>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {/* Если есть недавно открытый урок — показываем карточку быстрого продолжения */}
              {lastLesson ? (
                <div className="bg-white rounded-3xl border-2 border-indigo-200 shadow-xs p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-pop">
                  <div className="space-y-2 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-800 font-extrabold">
                        {dict.todayResume}
                      </span>
                      <span className="font-bold text-slate-500">
                        {lastLesson.courseTitle} · {lastLesson.quarter}{' '}
                        {locale === 'kk' ? 'тоқсан' : 'четверть'}
                      </span>
                      <span className="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 font-bold">
                        {TAB_LABELS[lastLesson.tab][locale]}
                      </span>
                    </div>
                    <h3 className="text-lg sm:text-xl font-extrabold text-slate-900 leading-snug">
                      {lastLesson.orderIndex}. {lastLesson.topicTitle}
                    </h3>
                    {isTeacher && (
                      <p className="text-xs text-slate-500">
                        {dict.todayEmptyTeacherSub}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <Link
                      href={`${lastLesson.pathname}?topic=${lastLesson.topicId}&tab=${lastLesson.tab}`}
                      prefetch={false}
                      className="btn-tactile px-5 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 border-indigo-800 text-white text-xs sm:text-sm font-extrabold text-center"
                    >
                      {locale === 'kk' ? 'Жалғастыру →' : 'Продолжить →'}
                    </Link>
                    <Link
                      href="/courses"
                      className="px-4 py-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs sm:text-sm font-extrabold text-center transition"
                    >
                      {dict.todayAllTopics}
                    </Link>
                  </div>
                </div>
              ) : (
                <div className="bg-white rounded-3xl border border-slate-200 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="text-base font-extrabold text-slate-900">
                      {isTeacher
                        ? dict.todayEmptyTeacherTitle
                        : dict.todayEmptyStudentTitle}
                    </div>
                    <p className="text-xs sm:text-sm text-slate-500">
                      {isTeacher
                        ? dict.todayEmptyTeacherSub
                        : dict.todayEmptyStudentSub}
                    </p>
                  </div>
                  {defaultCourse && (
                    <Link
                      href={`/courses/${defaultCourse.slug}`}
                      prefetch={false}
                      className="btn-tactile px-5 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 border-indigo-800 text-white text-xs sm:text-sm font-extrabold text-center shrink-0"
                    >
                      {locale === 'kk'
                        ? `Ашу: ${defaultCourse.title}`
                        : `Открыть ${defaultCourse.title}`}
                    </Link>
                  )}
                </div>
              )}
            </div>
          )}
        </section>

        {/* ДОМАШНИЕ ЗАДАНИЯ И ОЦЕНКИ */}
        {(activeHomework.length > 0 || recentGraded.length > 0) && (
          <section className="space-y-3">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-amber-700 flex items-center gap-2">
              <span>📝</span> {dict.todaySectionHw}
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {activeHomework.map((hw) => {
                const allDone = hw.doneTasks >= hw.totalTasks;
                const badge = getDueBadge(hw.hwDueDate);
                return (
                  <div
                    key={`hw-${hw.id}`}
                    className={`rounded-3xl border-2 p-5 flex flex-col justify-between gap-4 transition ${
                      allDone
                        ? 'bg-white border-emerald-200'
                        : 'bg-amber-50/40 border-amber-300 shadow-xs'
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${
                            allDone ? 'bg-emerald-100 text-emerald-800' : badge.cls
                          }`}
                        >
                          {allDone ? dict.todayHwSent : badge.label}
                        </span>
                        <span className="text-xs font-bold text-slate-500 tabular-nums">
                          {hw.doneTasks} / {hw.totalTasks}{' '}
                          {locale === 'kk' ? 'тапс.' : 'зад.'}
                        </span>
                      </div>
                      <h3 className="text-base font-extrabold text-slate-900 leading-snug">
                        {hw.topicTitle}
                      </h3>
                      <p className="text-xs text-slate-500">
                        {cleanSectionName(hw.topicSection)}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-indigo-700 tabular-nums">
                        {dict.todayHwPoints} {hw.earnedPoints} / {hw.maxPoints}
                      </span>
                      <Link
                        href={`/courses/${hw.courseSlug}?topic=${hw.topicId}&tab=homework`}
                        prefetch={false}
                        className={`btn-tactile px-4 py-2 rounded-xl text-xs font-extrabold ${
                          allDone
                            ? 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-700'
                            : 'bg-amber-600 hover:bg-amber-700 border-amber-800 text-white'
                        }`}
                      >
                        {allDone ? dict.todayHwView : dict.todayHwSolve}
                      </Link>
                    </div>
                  </div>
                );
              })}

              {recentGraded.map((g) => (
                <Link
                  key={g.id}
                  href={`/courses/${g.courseSlug}?topic=${g.topicId}&tab=homework`}
                  prefetch={false}
                  className="rounded-3xl bg-white border border-emerald-200 hover:border-emerald-400 p-5 flex flex-col justify-between gap-3 transition"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-extrabold">
                        {dict.todayHwGraded}
                      </span>
                      <span className="text-sm font-extrabold text-emerald-700 tabular-nums">
                        {g.score} / {g.maxPoints} {locale === 'kk' ? 'ұп.' : 'б.'}
                      </span>
                    </div>
                    <div className="text-sm font-extrabold text-slate-900">
                      {g.topicTitle}
                    </div>
                    {g.teacherComment && (
                      <p className="text-xs text-slate-600 bg-emerald-50/70 px-3 py-2 rounded-xl">
                        «{g.teacherComment}»
                      </p>
                    )}
                  </div>
                  <div className="text-xs font-bold text-emerald-700">
                    {dict.todayHwOpen}
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* БАЛЛЫ ФО НА УРОКАХ (ДЛЯ УЧЕНИКА) */}
        {!isTeacher && recentFoScores.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-teal-700 flex items-center gap-2">
              <span>🎯</span> {dict.todaySectionFo}
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {recentFoScores.map((fo) => {
                const ratio = fo.maxTotal > 0 ? fo.totalScore / fo.maxTotal : 0;
                const tier = fo.isAbsent
                  ? { icon: '—', label: dict.todayFoAbsent, cls: 'bg-slate-100 text-slate-500 border-slate-200' }
                  : ratio >= 0.8
                    ? { icon: '🍃', label: dict.todayFoHigh, cls: 'bg-emerald-50 text-emerald-800 border-emerald-200' }
                    : ratio >= 0.5
                      ? { icon: '💛', label: dict.todayFoGood, cls: 'bg-amber-50 text-amber-800 border-amber-200' }
                      : { icon: '💧', label: dict.todayFoRepeat, cls: 'bg-sky-50 text-sky-800 border-sky-200' };
                return (
                  <Link
                    key={fo.id}
                    href={`/courses/${fo.courseSlug}?topic=${fo.topicId}`}
                    prefetch={false}
                    className="rounded-3xl bg-white border border-teal-200/80 hover:border-teal-400 p-4 flex flex-col justify-between gap-2.5 shadow-2xs transition"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`px-2.5 py-0.5 rounded-full border text-[10px] font-extrabold ${tier.cls}`}
                        >
                          {tier.icon} {tier.label}
                        </span>
                        <span className="text-sm font-black text-teal-700 tabular-nums">
                          {fo.isAbsent ? 'Н' : `${fo.totalScore} / ${fo.maxTotal}`}
                        </span>
                      </div>
                      <div className="text-xs sm:text-sm font-extrabold text-slate-900 leading-snug">
                        {fo.topicOrder ? `№${fo.topicOrder}. ` : ''}
                        {fo.topicTitle}
                      </div>
                      {fo.comment && (
                        <p className="text-[11px] text-slate-600 bg-teal-50/70 px-2.5 py-1.5 rounded-xl">
                          💬 «{fo.comment}»
                        </p>
                      )}
                    </div>
                    <div className="text-[11px] font-bold text-teal-700">
                      {dict.todayOpenTopic}
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        )}

        {/* НА ЗАВТРА И БЛИЖАЙШИЕ УРОКИ */}
        {(tomorrowLessons.length > 0 || upcomingLessons.length > 0) && (
          <section className="space-y-3">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-sky-700 flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-sky-500 inline-block" />
              {dict.todaySectionUpcoming}
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {tomorrowLessons.map((lesson) => (
                <Link
                  key={lesson.id}
                  href={`/courses/${lesson.courseSlug}?topic=${lesson.topicId}`}
                  prefetch={false}
                  className="group bg-sky-50/60 hover:bg-sky-50 rounded-3xl border-2 border-sky-200 hover:border-sky-400 p-5 flex flex-col justify-between gap-3 transition"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-sky-600 text-white text-[11px] font-extrabold">
                        {dict.todayTomorrow} · {formatShortRuDate(lesson.lessonDate)}
                      </span>
                      {lesson.isAssessment && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold">
                          🏆 СОР / СОЧ
                        </span>
                      )}
                    </div>
                    <h3 className="text-base font-extrabold text-slate-900 group-hover:text-sky-800 transition">
                      {lesson.topicTitle}
                    </h3>
                    <p className="text-xs text-slate-500">
                      {cleanSectionName(lesson.topicSection)}
                    </p>
                  </div>
                  <div className="text-xs font-bold text-sky-700">
                    {dict.todayPrepAhead}
                  </div>
                </Link>
              ))}

              {upcomingLessons.map((lesson) => (
                <Link
                  key={lesson.id}
                  href={`/courses/${lesson.courseSlug}?topic=${lesson.topicId}`}
                  prefetch={false}
                  className="group bg-white rounded-3xl border border-slate-200 hover:border-sky-300 p-5 flex flex-col justify-between gap-3 transition"
                >
                  <div className="space-y-1.5">
                    <span className="inline-block px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[11px] font-bold">
                      📅 {formatShortRuDate(lesson.lessonDate)}
                    </span>
                    <h3 className="text-base font-extrabold text-slate-900 group-hover:text-indigo-700 transition">
                      {lesson.topicTitle}
                    </h3>
                    <p className="text-xs text-slate-500">
                      {cleanSectionName(lesson.topicSection)}
                    </p>
                  </div>
                  <div className="text-xs font-bold text-indigo-600">
                    {dict.todayOpenTopic}
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* КОМАНДНАЯ ЦЕЛЬ КЛАССА И МЯГКИЙ ТОП-5 */}
        {!isTeacher && classCommunity && classCommunity.studentCount > 0 && (
          <section className="rounded-3xl bg-white border border-slate-200 p-5 shadow-2xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-indigo-700 flex items-center gap-1.5">
                  <span>🤝</span> {dict.todayCommunityTitle} · {classCommunity.classroomName}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {locale === 'kk'
                    ? `Ортақ мақсатқа бүкіл сыныппен (${classCommunity.studentCount} оқушы) тренажер шешеміз!`
                    : `Решаем тренажёры всем классом (${classCommunity.studentCount} уч.) к общей цели!`}
                </p>
              </div>
              <span className="px-3 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-800 text-xs font-black tabular-nums">
                {classCommunity.totalSolved} / {classCommunity.goalTarget}{' '}
                {locale === 'kk' ? 'есеп' : 'задач'}
              </span>
            </div>

            <div className="space-y-1.5">
              <div className="h-3 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-emerald-500 via-teal-500 to-indigo-500 transition-all duration-500"
                  style={{
                    width: `${Math.min(
                      100,
                      Math.round(
                        (classCommunity.totalSolved /
                          Math.max(1, classCommunity.goalTarget)) *
                          100
                      )
                    )}%`,
                  }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
                <span>
                  {dict.todayCommunityDone}{' '}
                  {Math.min(
                    100,
                    Math.round(
                      (classCommunity.totalSolved /
                        Math.max(1, classCommunity.goalTarget)) *
                        100
                    )
                  )}
                  % {locale === 'kk' ? 'ортақ мақсаттан' : 'командной цели'}
                </span>
                <span>
                  {dict.todayCommunityLeft}{' '}
                  {Math.max(0, classCommunity.goalTarget - classCommunity.totalSolved)}
                </span>
              </div>
            </div>

            {classCommunity.top5.length > 0 && (
              <div className="space-y-2 pt-1">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                  {dict.todayCommunityTop}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                  {classCommunity.top5.map((row, idx) => {
                    const medal =
                      idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`;
                    return (
                      <div
                        key={`${row.displayName}-${idx}`}
                        className={`px-3 py-2 rounded-2xl border flex sm:flex-col items-center justify-between sm:justify-center gap-1 text-center ${
                          row.isMe
                            ? 'bg-indigo-50 border-indigo-300 ring-1 ring-indigo-200'
                            : 'bg-slate-50/70 border-slate-200'
                        }`}
                      >
                        <div className="flex sm:flex-col items-center gap-1.5 sm:gap-0.5 min-w-0">
                          <span className="text-base font-black leading-none">{medal}</span>
                          <span className="text-xs font-extrabold text-slate-900 truncate max-w-[120px]">
                            {row.displayName}
                            {row.isMe ? ` ${dict.todayCommunityYou}` : ''}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 text-[11px] font-bold text-indigo-700 tabular-nums">
                          <span>{row.xp} XP</span>
                          {row.streakDays > 0 && (
                            <span className="text-amber-600">🔥{row.streakDays}</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        )}

        {/* БЫСТРЫЙ ВХОД В ТРЕНАЖЁРЫ */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-500">
              {dict.todaySectionPractice}
            </h2>
            <Link
              href="/simulators"
              className="text-xs font-bold text-indigo-600 hover:underline whitespace-nowrap shrink-0"
            >
              {dict.todayAllSimsLink}
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {QUICK_SIMS.map((sim) => (
              <Link
                key={sim.id}
                href={`/simulators?sim=${sim.id}`}
                className="group bg-white rounded-2xl border border-slate-200 hover:border-indigo-400 p-4 shadow-xs hover:shadow-sm transition flex flex-col gap-2"
              >
                <span className="text-2xl">{sim.icon}</span>
                <div>
                  <div className="text-xs sm:text-sm font-extrabold text-slate-900 group-hover:text-indigo-700">
                    {locale === 'kk' ? sim.nameKk : sim.name}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {locale === 'kk' ? sim.descKk : sim.desc}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
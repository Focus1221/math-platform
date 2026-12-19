'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { playSound } from '@/lib/audio/sound';
import { showToast } from '@/lib/ui/feedbackStore';
import { isSafeHttpUrl } from './MaterialPreviewModal';
import PercentGridSim from '@/components/simulators/PercentGridSim';
import DiagramsSim from '@/components/simulators/DiagramsSim';
import CoordRaySim from '@/components/simulators/CoordRaySim';
import DivisibilitySim from '@/components/simulators/DivisibilitySim';
import FractionsSim from '@/components/simulators/FractionsSim';
import ProtractorSim from '@/components/simulators/ProtractorSim';
import SetsVennSim from '@/components/simulators/SetsVennSim';
import TaskGeneratorSim from '@/components/simulators/TaskGeneratorSim';
import type { Material, Profile, Topic } from '@/types/db';

type SimId =
  | 'generator'
  | 'coord_ray'
  | 'divisibility'
  | 'fractions_visual'
  | 'angles'
  | 'sets'
  | 'percent_grid'
  | 'diagrams';

const SIMULATORS: { id: SimId; name: string; icon: string }[] = [
  { id: 'generator', name: 'Тренажёр по теме', icon: '🎲' },
  { id: 'coord_ray', name: 'Координатный луч', icon: '📏' },
  { id: 'divisibility', name: 'Блиц: Делимость', icon: '⚡' },
  { id: 'fractions_visual', name: 'Пицца дробей', icon: '🍕' },
  { id: 'angles', name: 'Транспортир', icon: '📐' },
  { id: 'sets', name: 'Эйлер–Венн', icon: '⭕' },
  { id: 'percent_grid', name: 'Проценты 10×10', icon: '💯' },
  { id: 'diagrams', name: 'Диаграммы', icon: '📊' },
];

function resolveDefaultSim(topic: Topic): SimId {
  const title = topic.title.toLowerCase();

  // Визуальные песочницы открываем по умолчанию только на точно подходящих темах
  if (topic.sim_type === 'coord_ray') return 'coord_ray';
  if (topic.sim_type === 'sets') return 'sets';
  if (topic.sim_type === 'percent_grid') return 'percent_grid';
  if (topic.sim_type === 'diagrams') return 'diagrams';

  // Транспортир — только на теме измерения углов (№50), не на многоугольниках/окружности/разрезании
  if (topic.sim_type === 'angles') {
    const isNonProtractorGeometry =
      topic.order_index === 51 ||
      topic.order_index === 52 ||
      topic.order_index === 56 ||
      title.includes('многоугольник') ||
      title.includes('окружност') ||
      title.includes('круг') ||
      title.includes('сектор') ||
      title.includes('разрезан') ||
      title.includes('складыван');
    return isNonProtractorGeometry ? 'generator' : 'angles';
  }

  // Поддержка исторического sim_type = 'percents' в БД:
  // тема 47 («Процент») -> percent_grid, тема 53 («Диаграммы») -> diagrams
  if (topic.sim_type === 'percents') {
    if (topic.order_index === 53 || title.includes('диаграмм')) {
      return 'diagrams';
    }
    if (
      topic.order_index === 47 ||
      (title.includes('процент') &&
        !title.includes('задач') &&
        !title.includes('нахожден'))
    ) {
      return 'percent_grid';
    }
    return 'generator';
  }

  // Блиц делимости 2/3/5/9/10 — именно на теме признаков делимости (№11)
  if (topic.sim_type === 'divisibility' && title.includes('признак')) {
    return 'divisibility';
  }

  // Пицца дробей и сравнение — на введении (№15) и сравнении дробей (№21)
  if (
    topic.sim_type === 'fractions_visual' &&
    (title.includes('чтение') || title.includes('сравнен'))
  ) {
    return 'fractions_visual';
  }

  // Для всех остальных тем открываем точный бесконечный генератор текущей темы
  return 'generator';
}

interface Props {
  topic: Topic;
  materials: Material[];
  canEdit: boolean;
  profile: Profile | null;
  isTopicCompleted: boolean;
  onMaterialsChanged: (next: Material[]) => void;
  onProblemSolved?: (totalSolved: number) => boolean | void;
}

export default function InteractiveTab({
  topic,
  materials,
  canEdit,
  profile,
  isTopicCompleted,
  onMaterialsChanged,
  onProblemSolved,
}: Props) {
  const supabase = useMemo(() => createClient(), []);
  const profileId = profile?.id;

  const [prevTopicId, setPrevTopicId] = useState(topic.id);
  const [activeSim, setActiveSim] = useState<SimId>(() =>
    resolveDefaultSim(topic)
  );
  const [correctCount, setCorrectCount] = useState(0);
  const [streak, setStreak] = useState(0);

  const [embedTitle, setEmbedTitle] = useState('');
  const [embedInput, setEmbedInput] = useState('');

  // Мгновенный сброс при смене темы без каскадного setState в useEffect
  if (prevTopicId !== topic.id) {
    setPrevTopicId(topic.id);
    setActiveSim(resolveDefaultSim(topic));
    setCorrectCount(0);
    setStreak(0);
  }

  const streakRef = useRef(0);
  const completedRef = useRef(isTopicCompleted);
  const activeTopicIdRef = useRef(topic.id);
  const answeredInTopicRef = useRef(false);
  const progressSeqRef = useRef(0);

  useEffect(() => {
    completedRef.current = isTopicCompleted;
  }, [isTopicCompleted]);

  // Подгружаем стартовые счётчики ученика из БД (не перезаписывая, если ученик уже успел ответить)
  useEffect(() => {
    activeTopicIdRef.current = topic.id;
    answeredInTopicRef.current = false;
    streakRef.current = 0;
    progressSeqRef.current += 1;

    if (!profileId) return;

    let cancelled = false;
    supabase
      .from('topic_progress')
      .select('sim_correct_count, sim_streak')
      .eq('student_id', profileId)
      .eq('topic_id', topic.id)
      .maybeSingle()
      .then(({ data }) => {
        if (cancelled || answeredInTopicRef.current) return;
        const nextC = Number(data?.sim_correct_count || 0);
        const nextS = Number(data?.sim_streak || 0);
        streakRef.current = nextS;
        setCorrectCount(nextC);
        setStreak(nextS);
      });

    return () => {
      cancelled = true;
    };
  }, [supabase, topic.id, profileId]);

  async function handleSimResult(isCorrect: boolean) {
    const targetTopicId = topic.id;
    answeredInTopicRef.current = true;
    const requestSeq = ++progressSeqRef.current;

    const optimisticStreak = isCorrect ? streakRef.current + 1 : 0;
    streakRef.current = optimisticStreak;
    setCorrectCount((prev) => (isCorrect ? prev + 1 : prev));
    setStreak(optimisticStreak);

    if (isCorrect) {
      playSound(
        optimisticStreak > 0 && optimisticStreak % 5 === 0
          ? 'celebrate'
          : 'success'
      );
    } else {
      playSound('error');
    }

    if (!profileId) return;

    try {
      // 1. Атомарно инкрементируем счётчики на сервере через Postgres RPC
      const res = await fetch('/api/simulators/progress', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topicId: targetTopicId,
          isCorrect,
        }),
      });

      if (!res.ok) return;
      const data = (await res.json()) as {
        nextCorrect?: number;
        nextStreak?: number;
      };

      if (activeTopicIdRef.current !== targetTopicId) return;

      const authoritativeCorrect = Number(data.nextCorrect ?? 0);
      const authoritativeStreak = Number(data.nextStreak ?? 0);

      if (requestSeq === progressSeqRef.current) {
        streakRef.current = authoritativeStreak;
        setCorrectCount(authoritativeCorrect);
        setStreak(authoritativeStreak);
      }

      if (!isCorrect) return;

      // 2. Теперь запускаем серверную геймификацию (она уже видит актуальный sim_correct_count)
      const autoCompletedNow = Boolean(onProblemSolved?.(authoritativeCorrect));
      if (autoCompletedNow && !completedRef.current) {
        completedRef.current = true;
        await supabase
          .from('topic_progress')
          .update({
            completed: true,
            updated_at: new Date().toISOString(),
          })
          .eq('student_id', profileId)
          .eq('topic_id', targetTopicId);
      }
    } catch (err) {
      console.error('InteractiveTab progress save error:', err);
    }
  }

  async function handleAddEmbed(e: React.FormEvent) {
    e.preventDefault();
    if (!embedTitle.trim() || !embedInput.trim()) return;
    const match = embedInput.match(/src\s*=\s*["']([^"']+)["']/i);
    const src = (match ? match[1] : embedInput).trim();
    if (!isSafeHttpUrl(src)) {
      showToast(
        'Укажите корректную ссылку https://... или код <iframe src="...">',
        'warning'
      );
      return;
    }

    const { data, error } = await supabase
      .from('materials')
      .insert({
        topic_id: topic.id,
        kind: 'iframe_game',
        title: embedTitle.trim(),
        url: src,
      })
      .select()
      .single();

    if (!error && data) {
      onMaterialsChanged([...materials, data as Material]);
      setEmbedTitle('');
      setEmbedInput('');
      showToast('Игра встроена в урок', 'success');
    } else if (error) {
      showToast('Ошибка добавления игры: ' + error.message, 'error');
    }
  }

  async function handleDeleteEmbed(id: string) {
    const { error } = await supabase.from('materials').delete().eq('id', id);
    if (error) {
      showToast('Не удалось удалить игру: ' + error.message, 'error');
      return;
    }
    onMaterialsChanged(materials.filter((m) => m.id !== id));
    showToast('Игра удалена', 'info');
  }

  const embeds = materials.filter(
    (m) => m.kind === 'iframe_game' && m.url && isSafeHttpUrl(m.url)
  );

  return (
    <div className="space-y-5">
      {/* Встроенные симуляторы */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-xs p-4 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base sm:text-lg font-bold text-slate-900">
              Интерактивная лаборатория
            </h3>
            <p className="text-xs text-slate-500">
              Задачи генерируются каждый раз новые под текущую тему, а рядом доступны визуальные песочницы.
            </p>
          </div>
          <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-xl text-xs font-semibold tabular-nums">
            <span className="text-emerald-800">
              🏆 Решено: <strong>{correctCount}</strong>
            </span>
            <span className="text-emerald-300">|</span>
            <span className="text-amber-700">
              🔥 Серия: <strong>{streak}</strong>
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {SIMULATORS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                playSound('click');
                setActiveSim(s.id);
              }}
              className={`px-3 py-2 rounded-xl text-xs font-semibold border transition flex items-center gap-1.5 ${
                activeSim === s.id
                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-indigo-300'
              }`}
            >
              <span>{s.icon}</span> {s.name}
            </button>
          ))}
        </div>

        <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 sm:p-6">
          {activeSim === 'generator' && (
            <TaskGeneratorSim
              topic={topic}
              initialSimType={topic.sim_type}
              onResult={handleSimResult}
            />
          )}
          {activeSim === 'percent_grid' && <PercentGridSim onResult={handleSimResult} />}
          {activeSim === 'diagrams' && <DiagramsSim onResult={handleSimResult} />}
          {activeSim === 'coord_ray' && <CoordRaySim onResult={handleSimResult} />}
          {activeSim === 'divisibility' && <DivisibilitySim onResult={handleSimResult} />}
          {activeSim === 'fractions_visual' && <FractionsSim onResult={handleSimResult} />}
          {activeSim === 'angles' && <ProtractorSim onResult={handleSimResult} />}
          {activeSim === 'sets' && <SetsVennSim onResult={handleSimResult} />}
        </div>
      </div>

      {/* Внешние игры */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-xs p-5 sm:p-6 space-y-4">
        <div>
          <h3 className="text-base font-bold text-slate-900">
            🕹️ Внешние игры (Wordwall, GeoGebra, LearningApps, Desmos)
          </h3>
          <p className="text-xs text-slate-500">
            Учитель может встроить готовую интерактивную игру по ссылке или iframe-коду.
          </p>
        </div>

        {embeds.length === 0 ? (
          <div className="p-6 text-center rounded-2xl bg-slate-50 border border-dashed border-slate-200 text-xs text-slate-500">
            Внешние игры к этой теме пока не добавлены.
          </div>
        ) : (
          <div className="space-y-4">
            {embeds.map((em) => (
              <div
                key={em.id}
                className="rounded-2xl border border-slate-200 overflow-hidden bg-white"
              >
                <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2 text-xs font-bold">
                  <span>{em.title}</span>
                  <div className="flex items-center gap-3">
                    <a
                      href={em.url || '#'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-indigo-600 hover:underline"
                    >
                      На весь экран ↗
                    </a>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => handleDeleteEmbed(em.id)}
                        className="text-rose-600 hover:underline"
                      >
                        Удалить
                      </button>
                    )}
                  </div>
                </div>
                <div className="aspect-video bg-slate-100">
                  <iframe
                    src={em.url || ''}
                    title={em.title}
                    sandbox="allow-scripts allow-same-origin allow-presentation allow-popups allow-forms"
                    referrerPolicy="no-referrer"
                    className="w-full h-full border-0"
                    allowFullScreen
                    loading="lazy"
                  />
                </div>
              </div>
            ))}
          </div>
        )}

        {canEdit && (
          <form
            onSubmit={handleAddEmbed}
            className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-2.5"
          >
            <input
              type="text"
              required
              value={embedTitle}
              onChange={(e) => setEmbedTitle(e.target.value)}
              placeholder="Название игры (напр. Wordwall)"
              className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
            />
            <input
              type="text"
              required
              value={embedInput}
              onChange={(e) => setEmbedInput(e.target.value)}
              placeholder="URL или код <iframe src='...'>"
              className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
            />
            <button
              type="submit"
              className="py-2 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition"
            >
              + Встроить игру
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
'use client';

import { useEffect, useRef, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { playSound } from '@/lib/audio/sound';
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
  if (topic.sim_type === 'angles') return 'angles';
  if (topic.sim_type === 'sets') return 'sets';
  if (topic.sim_type === 'percent_grid') return 'percent_grid';
  if (topic.sim_type === 'diagrams') return 'diagrams';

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
  const supabase = createClient();

  const [activeSim, setActiveSim] = useState<SimId>(() =>
    resolveDefaultSim(topic)
  );
  const [correctCount, setCorrectCount] = useState(0);
  const [streak, setStreak] = useState(0);

  const [embedTitle, setEmbedTitle] = useState('');
  const [embedInput, setEmbedInput] = useState('');

  const correctCountRef = useRef(0);
  const streakRef = useRef(0);
  const completedRef = useRef(isTopicCompleted);
  const activeTopicIdRef = useRef(topic.id);

  useEffect(() => {
    completedRef.current = isTopicCompleted;
  }, [isTopicCompleted]);

  useEffect(() => {
    activeTopicIdRef.current = topic.id;
  }, [topic.id]);

  // При смене темы подбираем профильный тренажёр и подгружаем счётчик ученика из БД
  useEffect(() => {
    setActiveSim(resolveDefaultSim(topic));
    correctCountRef.current = 0;
    streakRef.current = 0;

    if (!profile) {
      setCorrectCount(0);
      setStreak(0);
      return;
    }

    let cancelled = false;
    supabase
      .from('topic_progress')
      .select('sim_correct_count, sim_streak')
      .eq('student_id', profile.id)
      .eq('topic_id', topic.id)
      .maybeSingle()
      .then(({ data }) => {
        if (cancelled) return;
        const nextC = Number(data?.sim_correct_count || 0);
        const nextS = Number(data?.sim_streak || 0);
        correctCountRef.current = nextC;
        streakRef.current = nextS;
        setCorrectCount(nextC);
        setStreak(nextS);
      });

    return () => {
      cancelled = true;
    };
  }, [topic.id, topic.title, topic.sim_type, profile?.id]);

  async function handleSimResult(isCorrect: boolean) {
    const targetTopicId = topic.id;
    const nextCorrect = isCorrect
      ? correctCountRef.current + 1
      : correctCountRef.current;
    const nextStreak = isCorrect ? streakRef.current + 1 : 0;

    correctCountRef.current = nextCorrect;
    streakRef.current = nextStreak;
    setCorrectCount(nextCorrect);
    setStreak(nextStreak);

    if (isCorrect) {
      playSound(nextStreak > 0 && nextStreak % 5 === 0 ? 'celebrate' : 'success');
    } else {
      playSound('error');
    }

    if (!profile) return;

    // 1. Сначала фиксируем прогресс тренажёра в БД, чтобы серверная геймификация видела актуальный sim_correct_count
    const { error: upsertErr } = await supabase.from('topic_progress').upsert(
      {
        student_id: profile.id,
        topic_id: targetTopicId,
        completed: completedRef.current,
        sim_correct_count: nextCorrect,
        sim_streak: nextStreak,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'student_id,topic_id' }
    );

    if (upsertErr || !isCorrect || activeTopicIdRef.current !== targetTopicId) {
      return;
    }

    // 2. Теперь запускаем геймификацию и, если выполнены все звёзды, сохраняем completed = true
    const autoCompletedNow = Boolean(onProblemSolved?.(nextCorrect));
    if (autoCompletedNow && !completedRef.current) {
      completedRef.current = true;
      await supabase.from('topic_progress').upsert(
        {
          student_id: profile.id,
          topic_id: targetTopicId,
          completed: true,
          sim_correct_count: correctCountRef.current,
          sim_streak: streakRef.current,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'student_id,topic_id' }
      );
    }
  }

  async function handleAddEmbed(e: React.FormEvent) {
    e.preventDefault();
    if (!embedTitle.trim() || !embedInput.trim()) return;
    const match = embedInput.match(/src\s*=\s*["']([^"']+)["']/i);
    const src = (match ? match[1] : embedInput).trim();
    if (!isSafeHttpUrl(src)) {
      alert('Укажите корректную ссылку https://... или код <iframe src="...">');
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
    }
  }

  async function handleDeleteEmbed(id: string) {
    await supabase.from('materials').delete().eq('id', id);
    onMaterialsChanged(materials.filter((m) => m.id !== id));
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
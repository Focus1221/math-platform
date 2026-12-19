'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { showToast } from '@/lib/ui/feedbackStore';
import type { ArenaPlayer } from '@/lib/arena/types';

interface ClassroomItem {
  id: string;
  name: string;
  grade_number: number;
}

interface DescriptorItem {
  id: string;
  short: string;
  label: string;
  max: number;
}

interface TopicItem {
  id: string;
  order_index: number;
  quarter: number;
  title: string;
  descriptors: DescriptorItem[];
}

interface Props {
  players: ArenaPlayer[];
  onClose: () => void;
}

export default function ArenaFoTransferModal({ players, onClose }: Props) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [classrooms, setClassrooms] = useState<ClassroomItem[]>([]);
  const [topics, setTopics] = useState<TopicItem[]>([]);
  const [classroomId, setClassroomId] = useState('');
  const [topicId, setTopicId] = useState('');
  const [descriptorId, setDescriptorId] = useState('');
  const [minSolved, setMinSolved] = useState(3);
  const [minAccuracy, setMinAccuracy] = useState(60);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    fetch('/api/teacher/arena-fo')
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        const cls: ClassroomItem[] = data.classrooms || [];
        const tps: TopicItem[] = data.topics || [];
        setClassrooms(cls);
        setTopics(tps);
        if (cls[0]) setClassroomId(cls[0].id);
        if (tps[0]) {
          setTopicId(tps[0].id);
          if (tps[0].descriptors[0]) setDescriptorId(tps[0].descriptors[0].id);
        }
      })
      .catch(() => {
        if (!cancelled) setError('Не удалось загрузить классы и рубрики КСП.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const activeTopic = topics.find((t) => t.id === topicId) || null;

  async function handleSave() {
    if (!classroomId || !topicId || !descriptorId) return;
    setSaving(true);
    setError('');
    try {
      const res = await fetch('/api/teacher/arena-fo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          classroomId,
          topicId,
          descriptorId,
          minSolved,
          minAccuracy,
          players: players.map((p) => ({
            id: p.id,
            name: p.name,
            solved: p.solved,
            wrong: p.wrong || 0,
            teamId: p.teamId,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Не удалось перенести результаты в ФО');
        return;
      }
      showToast(
        `Перенесено в ведомость ФО для ${data.updatedCount} уч.!`,
        'success'
      );
      onClose();
    } catch {
      setError('Сетевая ошибка при переносе в ФО');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-white rounded-3xl border border-slate-200 shadow-2xl p-5 sm:p-6 space-y-4 animate-pop"
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
              🎯 Перенести итоги Арены в ФО по КСП
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Баллы за выбранный дескриптор аккуратно объединятся с текущей ведомостью урока.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-rose-50 hover:text-rose-700 text-slate-600 font-bold"
          >
            ✕
          </button>
        </div>

        {loading ? (
          <div className="py-8 text-center text-xs font-bold text-slate-400">
            Загружаем ваши классы и рубрики КСП...
          </div>
        ) : classrooms.length === 0 || topics.length === 0 ? (
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-2">
            <div className="font-extrabold">
              {classrooms.length === 0
                ? 'Сначала создайте класс в Журнале.'
                : 'Пока ни у одной темы не настроена рубрика КСП.'}
            </div>
            <Link
              href="/teacher/fo"
              className="inline-block px-3 py-1.5 rounded-xl bg-amber-600 text-white font-bold"
            >
              Открыть «Оценивание по КСП» →
            </Link>
          </div>
        ) : (
          <div className="space-y-3 text-xs">
            <div className="space-y-1">
              <label className="font-bold text-slate-700">1. Класс</label>
              <select
                value={classroomId}
                onChange={(e) => setClassroomId(e.target.value)}
                className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold"
              >
                {classrooms.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="font-bold text-slate-700">2. Тема с рубрикой КСП</label>
              <select
                value={topicId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setTopicId(nextId);
                  const found = topics.find((t) => t.id === nextId);
                  setDescriptorId(found?.descriptors[0]?.id || '');
                }}
                className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold"
              >
                {topics.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.quarter} четв. · №{t.order_index}. {t.title}
                  </option>
                ))}
              </select>
            </div>

            {activeTopic && (
              <div className="space-y-1">
                <label className="font-bold text-slate-700">3. Дескриптор для зачёта</label>
                <select
                  value={descriptorId}
                  onChange={(e) => setDescriptorId(e.target.value)}
                  className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                >
                  {activeTopic.descriptors.map((d) => (
                    <option key={d.id} value={d.id}>
                      [{d.short}] {d.label} (макс. {d.max} б.)
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="space-y-1">
                <label className="font-bold text-slate-700">
                  Порог решённых задач
                </label>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={minSolved}
                  onChange={(e) => setMinSolved(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                />
              </div>
              <div className="space-y-1">
                <label className="font-bold text-slate-700">
                  Мин. точность (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={5}
                  value={minAccuracy}
                  onChange={(e) =>
                    setMinAccuracy(Math.max(0, Math.min(100, Number(e.target.value) || 0)))
                  }
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                />
              </div>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-bold">
                {error}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold"
              >
                Отмена
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleSave}
                className="btn-tactile px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 border-emerald-800 disabled:opacity-60 text-white font-extrabold"
              >
                {saving ? 'Сохраняем...' : '✓ Записать в ФО'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

'use client';

import { useRef, useState } from 'react';
import MathMarkdown from './MathMarkdown';
import { compressImageFile } from '@/lib/media/compressImage';
import { playSound } from '@/lib/audio/sound';
import type { Profile, Topic } from '@/types/db';

type TutorMode = 'socratic' | 'error' | 'analog' | 'visual';

interface ChatMessage {
  id: string;
  role: 'student' | 'tutor';
  modeLabel: string;
  text: string;
  time: string;
}

interface Props {
  topic: Topic;
  profile: Profile | null;
  initialProblem?: string;
  initialAttempt?: string;
  onGoToTheory: () => void;
  onClose?: () => void;
}

const MODES: { mode: TutorMode; icon: string; label: string; sub: string }[] = [
  { mode: 'socratic', icon: '❓', label: 'Наводящий вопрос', sub: 'Подтолкнёт к идее' },
  { mode: 'error', icon: '🔎', label: 'Найди мою ошибку', sub: 'Проверит алгоритм' },
  { mode: 'analog', icon: '🔄', label: 'Похожая задача', sub: 'Покажет аналог' },
  { mode: 'visual', icon: '🎨', label: 'Объясни нагляднее', sub: 'Образный пример' },
];

async function fileToBase64(file: File): Promise<{ base64: string; mime: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const comma = dataUrl.indexOf(',');
      if (comma < 0) {
        reject(new Error('Не удалось прочитать фото'));
        return;
      }
      const header = dataUrl.slice(0, comma);
      const mimeMatch = header.match(/data:([^;]+);base64/);
      resolve({
        base64: dataUrl.slice(comma + 1),
        mime: mimeMatch?.[1] || file.type || 'image/jpeg',
      });
    };
    reader.onerror = () => reject(new Error('Ошибка чтения файла'));
    reader.readAsDataURL(file);
  });
}

export default function AiTutorTab({
  topic,
  profile,
  initialProblem = '',
  initialAttempt = '',
  onGoToTheory,
  onClose,
}: Props) {
  const syncKey = `${topic.id}:${initialProblem}:${initialAttempt}`;
  const [prevSyncKey, setPrevSyncKey] = useState(syncKey);
  const [problem, setProblem] = useState(initialProblem);
  const [attempt, setAttempt] = useState(initialAttempt);
  const [followUp, setFollowUp] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorText, setErrorText] = useState('');

  // Фото черновика из тетради (Gemini Vision)
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoPayload, setPhotoPayload] = useState<{
    base64: string;
    mime: string;
    name: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (prevSyncKey !== syncKey) {
    setPrevSyncKey(syncKey);
    setProblem(initialProblem);
    setAttempt(initialAttempt);
    setFollowUp('');
    setMessages([]);
    setErrorText('');
    setPhotoPreview(null);
    setPhotoPayload(null);
  }

  // Блокировка на СОР и СОЧ
  if (topic.is_assessment) {
    return (
      <div className="bg-white rounded-3xl border-2 border-amber-200 shadow-xs p-8 sm:p-10 text-center max-w-2xl mx-auto space-y-4">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center text-3xl">
          🔒
        </div>
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-bold">
          ⚖️ Режим академической честности («Адал азамат»)
        </div>
        <h3 className="text-lg sm:text-xl font-extrabold text-slate-900">
          ИИ-помощник отключён на СОР и СОЧ
        </h3>
        <p className="text-sm text-slate-600 leading-relaxed">
          Во время суммативного оценивания (СОР и СОЧ) ИИ-тьютор недоступен. Выполняй работу самостоятельно, чтобы увидеть свой реальный уровень.
        </p>
        <div className="pt-2">
          <button
            type="button"
            onClick={onGoToTheory}
            className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-indigo-600 text-white text-xs sm:text-sm font-bold transition"
          >
            Вернуться к конспекту
          </button>
        </div>
      </div>
    );
  }

  const ready =
    problem.trim().length >= 3 &&
    (attempt.trim().length >= 3 || Boolean(photoPayload)) &&
    !loading;

  async function handlePhotoSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const rawFile = e.target.files?.[0];
    if (!rawFile) return;
    setErrorText('');
    try {
      const compressed = await compressImageFile(rawFile, 1400, 0.8);
      const { base64, mime } = await fileToBase64(compressed);
      setPhotoPayload({ base64, mime, name: rawFile.name });
      setPhotoPreview(`data:${mime};base64,${base64}`);
      playSound('click');
    } catch {
      setErrorText('Не удалось обработать фото черновика. Попробуй JPG или PNG.');
    }
  }

  function clearPhoto() {
    setPhotoPayload(null);
    setPhotoPreview(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  async function sendToTutor(opts: { mode: TutorMode; followUpText?: string }) {
    if (!profile) {
      setErrorText('Сначала войди в аккаунт, чтобы задать вопрос ИИ-тьютору.');
      return;
    }

    const now = new Date().toLocaleTimeString('ru-RU', {
      hour: '2-digit',
      minute: '2-digit',
    });

    const trimmedFollowUp = opts.followUpText?.trim() || '';
    const historyToSend = messages.slice(-6).map((m) => ({
      role: m.role,
      text: m.text,
    }));

    if (trimmedFollowUp) {
      setMessages((prev) => [
        ...prev,
        {
          id: `st-${Date.now()}`,
          role: 'student',
          modeLabel: 'Мой шаг',
          text: trimmedFollowUp,
          time: now,
        },
      ]);
      setFollowUp('');
    }

    setLoading(true);
    setErrorText('');
    try {
      const res = await fetch('/api/tutor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topicId: topic.id,
          problem,
          attempt,
          mode: opts.mode,
          followUp: trimmedFollowUp || undefined,
          history: historyToSend,
          photoBase64: photoPayload?.base64,
          photoMimeType: photoPayload?.mime,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setErrorText(data.error || 'Ошибка запроса к ИИ-тьютору.');
        return;
      }

      playSound('success');
      setMessages((prev) => [
        ...prev,
        {
          id: `tu-${Date.now()}`,
          role: 'tutor',
          modeLabel: data.modeLabel,
          text: data.reply,
          time: new Date().toLocaleTimeString('ru-RU', {
            hour: '2-digit',
            minute: '2-digit',
          }),
        },
      ]);
    } catch {
      setErrorText('Сетевая ошибка. Проверь интернет-соединение.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="bg-white rounded-3xl border border-slate-200 shadow-xs p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-slate-100">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white flex items-center justify-center text-xl shrink-0 shadow-xs">
            🦉
          </div>
          <div className="min-w-0">
            <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
              ИИ-Тьютор «Сократ»
            </h3>
            <p className="text-xs text-slate-500">
              Сначала твоя попытка (текстом или фото тетради) → затем диалог без готового ответа.
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 shrink-0">
          {topic.value_example && (
            <button
              type="button"
              onClick={() => setProblem(topic.value_example)}
              className="px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-bold transition shrink-0"
            >
              ✨ Вставить задачу по теме
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Закрыть тьютора"
              className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold flex items-center justify-center shrink-0 transition"
              title="Закрыть"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
            <span className="w-5 h-5 rounded-full bg-indigo-600 text-white inline-flex items-center justify-center text-[10px]">
              1
            </span>
            Условие задачи
          </label>
          <textarea
            rows={4}
            value={problem}
            onChange={(e) => setProblem(e.target.value)}
            placeholder="Запиши условие задачи из учебника или тетради..."
            className="w-full p-3.5 text-sm bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:border-indigo-500"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
              <span className="w-5 h-5 rounded-full bg-emerald-600 text-white inline-flex items-center justify-center text-[10px]">
                2
              </span>
              Моя попытка <span className="text-rose-500">*</span>
            </label>
            <label className="cursor-pointer inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-[11px] font-extrabold transition">
              <span>📷</span>
              <span>{photoPayload ? 'Заменить фото' : 'Фото тетради'}</span>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handlePhotoSelected}
                className="hidden"
              />
            </label>
          </div>

          <textarea
            rows={photoPreview ? 2 : 4}
            value={attempt}
            onChange={(e) => setAttempt(e.target.value)}
            placeholder="Напиши, как ты пробовал(а) решить задачу, или прикрепи фото черновика..."
            className="w-full p-3.5 text-sm bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:border-emerald-500"
          />

          {photoPreview && (
            <div className="flex items-center justify-between gap-2 p-2 rounded-2xl bg-emerald-50/70 border border-emerald-200">
              <div className="flex items-center gap-2 min-w-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photoPreview}
                  alt="Фото черновика"
                  className="w-12 h-12 rounded-xl object-cover border border-emerald-300 shrink-0"
                />
                <div className="min-w-0 text-xs">
                  <div className="font-extrabold text-emerald-900 truncate">
                    📷 Черновик прикреплён
                  </div>
                  <div className="text-[10px] text-emerald-700">
                    Сократ разберёт твоё рукописное решение
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={clearPhoto}
                className="px-2 py-1 rounded-lg bg-white text-rose-600 text-xs font-bold border border-rose-200 shrink-0"
              >
                ✕
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold text-slate-600 uppercase tracking-wider">
            Выбери режим помощи:
          </span>
          {!ready && !loading ? (
            <span className="text-xs font-semibold text-amber-600">
              🔒 Заполни условие и попытку (или прикрепи фото тетради)
            </span>
          ) : (
            <span className="text-xs font-semibold text-emerald-600">
              🔓 Сократ готов помочь
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {MODES.map((m) => (
            <button
              key={m.mode}
              type="button"
              disabled={!ready}
              onClick={() => sendToTutor({ mode: m.mode })}
              className={`p-3.5 rounded-2xl border text-left transition flex items-start gap-2.5 ${
                ready
                  ? 'bg-white border-indigo-200 hover:border-indigo-500 hover:bg-indigo-50/60 shadow-xs cursor-pointer'
                  : 'bg-slate-100 border-slate-200 text-slate-400 opacity-60 cursor-not-allowed'
              }`}
            >
              <span className="text-xl leading-none">{m.icon}</span>
              <div>
                <div className={`text-xs font-bold ${ready ? 'text-slate-900' : 'text-slate-500'}`}>
                  {m.label}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">{m.sub}</div>
              </div>
            </button>
          ))}
        </div>
      </div>

      {errorText && (
        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
          {errorText}
        </div>
      )}

      {loading && (
        <div className="p-4 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center gap-3 text-indigo-800 text-sm font-semibold">
          <span className="inline-block w-5 h-5 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" />
          <span>Сократ изучает твоё решение и готовит подсказку...</span>
        </div>
      )}

      {/* Диалог с Сократом */}
      {messages.length > 0 && (
        <div className="space-y-3 pt-2 border-t border-slate-100">
          <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`p-4 rounded-2xl border space-y-1.5 animate-pop ${
                  msg.role === 'student'
                    ? 'bg-emerald-50/70 border-emerald-200 ml-6'
                    : 'bg-indigo-50/50 border-indigo-200 mr-4'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[11px] font-extrabold">
                  <span
                    className={
                      msg.role === 'student' ? 'text-emerald-800' : 'text-indigo-700'
                    }
                  >
                    {msg.role === 'student' ? '🎓 Ты' : `🦉 Сократ · ${msg.modeLabel}`}
                  </span>
                  <span className="text-slate-400 font-semibold">{msg.time}</span>
                </div>
                <div className="text-sm text-slate-800">
                  <MathMarkdown content={msg.text} />
                </div>
              </div>
            ))}
          </div>

          {/* Продолжение диалога (многошаговое рассуждение) */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!followUp.trim() || loading) return;
              void sendToTutor({ mode: 'socratic', followUpText: followUp });
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={followUp}
              onChange={(e) => setFollowUp(e.target.value)}
              disabled={loading}
              placeholder="Ответь Сократу: напиши свой следующий шаг..."
              className="flex-1 px-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:border-indigo-500"
            />
            <button
              type="submit"
              disabled={loading || !followUp.trim()}
              className="btn-tactile px-5 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 border-indigo-800 disabled:opacity-50 text-white text-xs sm:text-sm font-extrabold shrink-0"
            >
              Ответить →
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
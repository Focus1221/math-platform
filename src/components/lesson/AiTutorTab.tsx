'use client';

import { useRef, useState } from 'react';
import MathMarkdown from './MathMarkdown';
import { compressImageFile } from '@/lib/media/compressImage';
import type { Profile, Topic } from '@/types/db';

type TutorMode = 'socratic' | 'error' | 'analog' | 'visual';

interface ChatMessage {
  id: string;
  modeLabel: string;
  text: string;
  time: string;
}

interface Props {
  topic: Topic;
  profile: Profile | null;
  onGoToTheory: () => void;
  onClose?: () => void;
}

const MODES: { mode: TutorMode; icon: string; label: string; sub: string }[] = [
  { mode: 'socratic', icon: '❓', label: 'Наводящий вопрос', sub: 'Подтолкнёт к идее' },
  { mode: 'error', icon: '🔎', label: 'Найди мою ошибку', sub: 'Проверит алгоритм' },
  { mode: 'analog', icon: '🔄', label: 'Похожая задача', sub: 'Покажет аналог' },
  { mode: 'visual', icon: '🎨', label: 'Объясни нагляднее', sub: 'Образный пример' },
];

const QUICK_MATH_SYMBOLS: { label: string; insert: string }[] = [
  { label: 'a/b', insert: '/' },
  { label: '·', insert: ' · ' },
  { label: '÷', insert: ' : ' },
  { label: '²', insert: '²' },
  { label: '³', insert: '³' },
  { label: '=', insert: ' = ' },
  { label: '≠', insert: ' ≠ ' },
  { label: '≤', insert: ' ≤ ' },
  { label: '≥', insert: ' ≥ ' },
  { label: '°', insert: '°' },
  { label: '%', insert: '%' },
  { label: '( )', insert: '()' },
];

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Не удалось прочитать файл'));
    reader.readAsDataURL(file);
  });
}

export default function AiTutorTab({
  topic,
  profile,
  onGoToTheory,
  onClose,
}: Props) {
  const [problem, setProblem] = useState('');
  const [attempt, setAttempt] = useState('');
  const [activeField, setActiveField] = useState<'problem' | 'attempt'>('attempt');
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);
  const [photoName, setPhotoName] = useState('');
  const [photoLoading, setPhotoLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorText, setErrorText] = useState('');

  const problemRef = useRef<HTMLTextAreaElement | null>(null);
  const attemptRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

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
    !loading &&
    !photoLoading &&
    ((problem.trim().length >= 3 && attempt.trim().length >= 3) ||
      Boolean(photoDataUrl));

  function insertSymbol(snippet: string) {
    const isProblem = activeField === 'problem';
    const el = isProblem ? problemRef.current : attemptRef.current;
    const current = isProblem ? problem : attempt;
    const setter = isProblem ? setProblem : setAttempt;

    if (!el) {
      setter(current + snippet);
      return;
    }

    const start = el.selectionStart ?? current.length;
    const end = el.selectionEnd ?? current.length;
    const next = current.slice(0, start) + snippet + current.slice(end);
    setter(next);

    const cursorOffset = snippet === '()' ? 1 : snippet.length;
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + cursorOffset, start + cursorOffset);
    });
  }

  async function handlePhotoSelected(file: File | null) {
    if (!file) return;
    setPhotoLoading(true);
    setErrorText('');
    try {
      const prepared = await compressImageFile(file);
      if (prepared.size > 3.2 * 1024 * 1024) {
        setErrorText('Фото всё ещё слишком большое (макс. 3 МБ).');
        return;
      }
      const dataUrl = await fileToDataUrl(prepared);
      if (!/^data:image\/(jpeg|png|webp);base64,/.test(dataUrl)) {
        setErrorText('Поддерживаются только фото JPG, PNG или WebP.');
        return;
      }
      setPhotoDataUrl(dataUrl);
      setPhotoName(file.name);
    } catch {
      setErrorText('Не удалось обработать фото. Попробуй другое изображение.');
    } finally {
      setPhotoLoading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  async function askTutor(mode: TutorMode) {
    if (!profile) {
      setErrorText('Сначала войди в аккаунт, чтобы задать вопрос ИИ-тьютору.');
      return;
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
          mode,
          imageDataUrl: photoDataUrl || undefined,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setErrorText(data.error || 'Ошибка запроса к ИИ-тьютору.');
        return;
      }

      const now = new Date().toLocaleTimeString('ru-RU', {
        hour: '2-digit',
        minute: '2-digit',
      });
      setMessages((prev) => [
        {
          id: String(Date.now()),
          modeLabel: data.modeLabel,
          text: data.reply,
          time: now,
        },
        ...prev,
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
              Сначала твоя попытка (текстом или фото тетради) → затем помощь без готового ответа.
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

      {/* Быстрая вставка математических символов + фото тетради */}
      <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-2xl bg-slate-50 border border-slate-200/80">
        <div className="flex flex-wrap items-center gap-1">
          <span className="text-[10px] font-extrabold uppercase text-slate-400 mr-1">
            Символы:
          </span>
          {QUICK_MATH_SYMBOLS.map((sym) => (
            <button
              key={sym.label}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => insertSymbol(sym.insert)}
              className="px-2 py-1 rounded-lg bg-white hover:bg-indigo-50 border border-slate-200 hover:border-indigo-300 text-xs font-extrabold text-slate-700 transition"
            >
              {sym.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => void handlePhotoSelected(e.target.files?.[0] || null)}
          />
          <button
            type="button"
            disabled={photoLoading}
            onClick={() => fileInputRef.current?.click()}
            className="px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-extrabold transition disabled:opacity-50"
          >
            {photoLoading
              ? '⏳ Сжимаем фото...'
              : photoDataUrl
                ? '📷 Заменить фото'
                : '📷 Фото тетради'}
          </button>
        </div>
      </div>

      {photoDataUrl && (
        <div className="p-3 rounded-2xl bg-emerald-50/60 border border-emerald-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={photoDataUrl}
              alt="Фото тетради"
              className="w-14 h-14 object-cover rounded-xl border border-emerald-300 shrink-0"
            />
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-emerald-900 truncate">
                📎 Прикреплено: {photoName || 'Фото тетради'}
              </div>
              <div className="text-[11px] text-emerald-700">
                Сократ прочитает условие и твой ход решения прямо с фото.
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setPhotoDataUrl(null);
              setPhotoName('');
            }}
            className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-rose-50 text-rose-600 border border-emerald-200 text-xs font-bold shrink-0"
          >
            Убрать
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
            <span className="w-5 h-5 rounded-full bg-indigo-600 text-white inline-flex items-center justify-center text-[10px]">
              1
            </span>
            Условие задачи
          </label>
          <textarea
            ref={problemRef}
            rows={4}
            value={problem}
            onFocus={() => setActiveField('problem')}
            onChange={(e) => setProblem(e.target.value)}
            placeholder="Запиши условие задачи из учебника или прикрепи фото выше..."
            className="w-full p-3.5 text-sm bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:border-indigo-500"
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
            <span className="w-5 h-5 rounded-full bg-emerald-600 text-white inline-flex items-center justify-center text-[10px]">
              2
            </span>
            Моя самостоятельная попытка{' '}
            {!photoDataUrl && <span className="text-rose-500">*</span>}
          </label>
          <textarea
            ref={attemptRef}
            rows={4}
            value={attempt}
            onFocus={() => setActiveField('attempt')}
            onChange={(e) => setAttempt(e.target.value)}
            placeholder="Напиши, как ты пробовал(а) решить задачу (или сфотографируй черновик)!"
            className="w-full p-3.5 text-sm bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:border-emerald-500"
          />
        </div>
      </div>

      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold text-slate-600 uppercase tracking-wider">
            Выбери одну функцию помощника:
          </span>
          {!ready && !loading ? (
            <span className="text-xs font-semibold text-amber-600">
              🔒 Заполни условие и свою попытку (или прикрепи фото тетради)
            </span>
          ) : (
            <span className="text-xs font-semibold text-emerald-600">
              🔓 Помощник готов к работе
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {MODES.map((m) => (
            <button
              key={m.mode}
              type="button"
              disabled={!ready}
              onClick={() => askTutor(m.mode)}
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
          Тьютор «Сократ» изучает твою попытку и готовит подсказку...
        </div>
      )}

      {messages.length > 0 && (
        <div className="space-y-3 pt-2 border-t border-slate-100">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase">Диалог с тьютором</span>
            <button
              type="button"
              onClick={() => setMessages([])}
              className="text-xs font-semibold text-slate-400 hover:text-rose-600"
            >
              Очистить
            </button>
          </div>

          {messages.map((m) => (
            <div
              key={m.id}
              className="p-4 rounded-2xl bg-gradient-to-br from-indigo-50/70 to-white border border-indigo-100 space-y-2"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-indigo-700">🦉 Сократ · {m.modeLabel}</span>
                <span className="text-slate-400">{m.time}</span>
              </div>
              <MathMarkdown content={m.text} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
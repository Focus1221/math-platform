'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import {
  dismissToast,
  getFeedbackServerSnapshot,
  getFeedbackSnapshot,
  resolveActiveDialog,
  subscribeFeedback,
  type ActiveFeedbackDialog,
  type ToastKind,
} from '@/lib/ui/feedbackStore';

const TOAST_STYLES: Record<
  ToastKind,
  { icon: string; cls: string }
> = {
  success: {
    icon: '✓',
    cls: 'bg-emerald-600 text-white border-emerald-700',
  },
  error: {
    icon: '⚠️',
    cls: 'bg-rose-600 text-white border-rose-700',
  },
  warning: {
    icon: '⚡',
    cls: 'bg-amber-500 text-white border-amber-600',
  },
  info: {
    icon: 'ℹ️',
    cls: 'bg-slate-900 text-white border-slate-700',
  },
};

function ConfirmDialogBody({
  dialog,
}: {
  dialog: Extract<ActiveFeedbackDialog, { kind: 'confirm' }>;
}) {
  const isDanger = dialog.tone === 'danger';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="feedback-dialog-title"
      aria-describedby="feedback-dialog-desc"
      onClick={(e) => e.stopPropagation()}
      className="theme-popover w-full max-w-md bg-white rounded-3xl border border-slate-200 shadow-2xl p-5 sm:p-6 space-y-4 animate-pop"
    >
      <div className="space-y-1.5">
        <h3
          id="feedback-dialog-title"
          className="text-base sm:text-lg font-extrabold text-slate-900"
        >
          {dialog.title}
        </h3>
        <p
          id="feedback-dialog-desc"
          className="text-xs sm:text-sm text-slate-600 leading-relaxed whitespace-pre-line"
        >
          {dialog.message}
        </p>
      </div>

      <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
        <button
          type="button"
          onClick={() => resolveActiveDialog(false)}
          className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs sm:text-sm font-bold text-slate-700 transition"
        >
          {dialog.cancelLabel || 'Отмена'}
        </button>
        <button
          type="button"
          autoFocus
          onClick={() => resolveActiveDialog(true)}
          className={`btn-tactile px-5 py-2 rounded-xl text-xs sm:text-sm font-extrabold text-white transition ${
            isDanger
              ? 'bg-rose-600 hover:bg-rose-700 border-rose-800'
              : 'bg-indigo-600 hover:bg-indigo-700 border-indigo-800'
          }`}
        >
          {dialog.confirmLabel || 'Подтвердить'}
        </button>
      </div>
    </div>
  );
}

function PromptDialogBody({
  dialog,
}: {
  dialog: Extract<ActiveFeedbackDialog, { kind: 'prompt' }>;
}) {
  const [value, setValue] = useState(dialog.defaultValue || '');

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    resolveActiveDialog(value);
  }

  return (
    <form
      role="dialog"
      aria-modal="true"
      aria-labelledby="feedback-dialog-title"
      aria-describedby={dialog.message ? 'feedback-dialog-desc' : undefined}
      onClick={(e) => e.stopPropagation()}
      onSubmit={handleSubmit}
      className="theme-popover w-full max-w-md bg-white rounded-3xl border border-slate-200 shadow-2xl p-5 sm:p-6 space-y-4 animate-pop"
    >
      <div className="space-y-1.5">
        <h3
          id="feedback-dialog-title"
          className="text-base sm:text-lg font-extrabold text-slate-900"
        >
          {dialog.title}
        </h3>
        {dialog.message && (
          <p
            id="feedback-dialog-desc"
            className="text-xs sm:text-sm text-slate-600 leading-relaxed"
          >
            {dialog.message}
          </p>
        )}
      </div>

      <input
        type="text"
        autoFocus
        maxLength={dialog.maxLength ?? 80}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={dialog.placeholder}
        className="w-full px-3.5 py-2.5 text-sm font-semibold bg-slate-50 border-2 border-slate-200 rounded-2xl focus:outline-none focus:border-indigo-500"
      />

      <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
        <button
          type="button"
          onClick={() => resolveActiveDialog(null)}
          className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs sm:text-sm font-bold text-slate-700 transition"
        >
          {dialog.cancelLabel || 'Отмена'}
        </button>
        <button
          type="submit"
          className="btn-tactile px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 border-indigo-800 text-white text-xs sm:text-sm font-extrabold transition"
        >
          {dialog.confirmLabel || 'Сохранить'}
        </button>
      </div>
    </form>
  );
}

export default function FeedbackHost() {
  const { toasts, dialog } = useSyncExternalStore(
    subscribeFeedback,
    getFeedbackSnapshot,
    getFeedbackServerSnapshot
  );

  useEffect(() => {
    if (!dialog) return;

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault();
        resolveActiveDialog(dialog?.kind === 'prompt' ? null : false);
      }
    }

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dialog]);

  if (toasts.length === 0 && !dialog) return null;

  return (
    <>
      {/* Всплывающие уведомления (тосты) */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed top-4 left-1/2 -translate-x-1/2 z-[95] w-[calc(100vw-24px)] max-w-md flex flex-col gap-2 pointer-events-none print:hidden"
        >
          {toasts.map((item) => {
            const style = TOAST_STYLES[item.kind];
            return (
              <div
                key={item.id}
                role={item.kind === 'error' ? 'alert' : 'status'}
                className={`pointer-events-auto flex items-start justify-between gap-3 px-4 py-3 rounded-2xl border shadow-xl text-xs sm:text-sm font-bold animate-pop ${style.cls}`}
              >
                <div className="flex items-start gap-2 min-w-0">
                  <span className="shrink-0 leading-snug">{style.icon}</span>
                  <span className="leading-snug break-words">{item.message}</span>
                </div>
                <button
                  type="button"
                  onClick={() => dismissToast(item.id)}
                  aria-label="Закрыть уведомление"
                  className="shrink-0 w-6 h-6 rounded-lg bg-white/15 hover:bg-white/25 flex items-center justify-center text-xs font-extrabold transition"
                >
                  ✕
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Доступный диалог подтверждения / ввода */}
      {dialog && (
        <div
          onClick={() =>
            resolveActiveDialog(dialog.kind === 'prompt' ? null : false)
          }
          className="fixed inset-0 z-[90] bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-4 print:hidden"
        >
          {dialog.kind === 'confirm' ? (
            <ConfirmDialogBody key={dialog.id} dialog={dialog} />
          ) : (
            <PromptDialogBody key={dialog.id} dialog={dialog} />
          )}
        </div>
      )}
    </>
  );
}
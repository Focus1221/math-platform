'use client';

export type ToastKind = 'info' | 'success' | 'error' | 'warning';

export interface ToastItem {
  id: string;
  message: string;
  kind: ToastKind;
}

export interface ConfirmDialogOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'primary' | 'danger';
}

export interface PromptDialogOptions {
  title: string;
  message?: string;
  defaultValue?: string;
  placeholder?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  maxLength?: number;
}

export type ActiveFeedbackDialog =
  | ({
      id: string;
      kind: 'confirm';
    } & ConfirmDialogOptions)
  | ({
      id: string;
      kind: 'prompt';
    } & PromptDialogOptions);

export interface FeedbackSnapshot {
  toasts: ToastItem[];
  dialog: ActiveFeedbackDialog | null;
}

interface QueuedDialog {
  dialog: ActiveFeedbackDialog;
  resolve: (value: boolean | string | null) => void;
}

const SERVER_SNAPSHOT: FeedbackSnapshot = {
  toasts: [],
  dialog: null,
};

const listeners = new Set<() => void>();
const toastTimers = new Map<string, ReturnType<typeof setTimeout>>();

let toasts: ToastItem[] = [];
let dialogQueue: QueuedDialog[] = [];
let snapshot: FeedbackSnapshot = SERVER_SNAPSHOT;
let nextSeq = 1;

function emit() {
  snapshot = {
    toasts,
    dialog: dialogQueue[0]?.dialog ?? null,
  };
  for (const listener of listeners) {
    listener();
  }
}

export function subscribeFeedback(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getFeedbackSnapshot(): FeedbackSnapshot {
  return snapshot;
}

export function getFeedbackServerSnapshot(): FeedbackSnapshot {
  return SERVER_SNAPSHOT;
}

export function dismissToast(id: string): void {
  const timer = toastTimers.get(id);
  if (timer) {
    clearTimeout(timer);
    toastTimers.delete(id);
  }
  const next = toasts.filter((t) => t.id !== id);
  if (next.length !== toasts.length) {
    toasts = next;
    emit();
  }
}

export function showToast(
  message: string,
  kind: ToastKind = 'info',
  durationMs?: number
): void {
  const text = String(message || '').trim();
  if (!text) return;

  const id = `toast-${Date.now()}-${nextSeq++}`;
  toasts = [...toasts.slice(-3), { id, message: text, kind }];
  emit();

  const ttl = durationMs ?? (kind === 'error' ? 5200 : 3400);
  if (typeof window !== 'undefined' && ttl > 0) {
    const timer = setTimeout(() => {
      dismissToast(id);
    }, ttl);
    toastTimers.set(id, timer);
  }
}

export function confirmDialog(
  options: ConfirmDialogOptions
): Promise<boolean> {
  return new Promise((resolve) => {
    const id = `dialog-${Date.now()}-${nextSeq++}`;
    dialogQueue = [
      ...dialogQueue,
      {
        dialog: { id, kind: 'confirm', ...options },
        resolve: (val) => resolve(Boolean(val)),
      },
    ];
    emit();
  });
}

export function promptDialog(
  options: PromptDialogOptions
): Promise<string | null> {
  return new Promise((resolve) => {
    const id = `dialog-${Date.now()}-${nextSeq++}`;
    dialogQueue = [
      ...dialogQueue,
      {
        dialog: { id, kind: 'prompt', ...options },
        resolve: (val) => resolve(typeof val === 'string' ? val : null),
      },
    ];
    emit();
  });
}

export function resolveActiveDialog(value: boolean | string | null): void {
  const current = dialogQueue[0];
  if (!current) return;
  dialogQueue = dialogQueue.slice(1);
  emit();
  current.resolve(value);
}
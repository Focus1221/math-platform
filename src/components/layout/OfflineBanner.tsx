'use client';

import { useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useLocale } from '@/lib/i18n/locale';
import { UI_DICT } from '@/lib/i18n/dictionaries';

function subscribeOnline(cb: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener('online', cb);
  window.addEventListener('offline', cb);
  return () => {
    window.removeEventListener('online', cb);
    window.removeEventListener('offline', cb);
  };
}

function getOnlineSnapshot(): boolean {
  if (typeof navigator === 'undefined') return true;
  return navigator.onLine;
}

export default function OfflineBanner() {
  const isOnline = useSyncExternalStore(
    subscribeOnline,
    getOnlineSnapshot,
    () => true
  );
  const locale = useLocale();
  const dict = UI_DICT[locale];

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="sticky top-0 z-50 bg-amber-500 text-white px-4 py-2 text-xs font-extrabold flex flex-wrap items-center justify-center gap-3 shadow-sm print:hidden"
    >
      <span>📡 {dict.offlineBanner}</span>
      <Link
        href="/simulators"
        className="px-2.5 py-0.5 rounded-lg bg-white/20 hover:bg-white/30 underline-offset-2 hover:underline transition"
      >
        🎮 {dict.navSimulators} →
      </Link>
    </div>
  );
}

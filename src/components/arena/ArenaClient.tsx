'use client';

import { useState } from 'react';
import AppNav from '@/components/layout/AppNav';
import ArenaHostView from './ArenaHostView';
import ArenaPlayerView from './ArenaPlayerView';
import { playSound } from '@/lib/audio/sound';
import { PLAYER_AVATARS } from '@/lib/arena/types';
import { getUnlockedShopAvatars, useShopState } from '@/lib/gamification/shop';
import { useLocale } from '@/lib/i18n/locale';
import { UI_DICT } from '@/lib/i18n/dictionaries';
import type { Profile } from '@/types/db';

interface Props {
  profile: Profile | null;
  initialCode?: string;
}

const GUEST_ID_KEY = 'mathhub_arena_guest_id';

function resolvePlayerId(profile: Profile | null): string {
  if (profile?.id) return profile.id;
  if (typeof window !== 'undefined') {
    try {
      const saved = window.sessionStorage.getItem(GUEST_ID_KEY);
      if (saved) return saved;
      const fresh = `guest-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      window.sessionStorage.setItem(GUEST_ID_KEY, fresh);
      return fresh;
    } catch {
      // Игнорируем ограничения приватного режима
    }
  }
  return `guest-${Date.now()}`;
}

export default function ArenaClient({ profile, initialCode = '' }: Props) {
  const isTeacher = profile?.role === 'teacher';
  const locale = useLocale();
  const dict = UI_DICT[locale];
  const shopState = useShopState();
  const shopAvatars = getUnlockedShopAvatars(shopState);

  const [view, setView] = useState<'menu' | 'host' | 'player'>('menu');
  const [codeInput, setCodeInput] = useState(initialCode);
  const [nameInput, setNameInput] = useState(profile?.full_name || '');
  const [chosenAvatar, setChosenAvatar] = useState<string | null>(null);
  const avatar = chosenAvatar || shopState.equippedAvatar || PLAYER_AVATARS[0];
  const [playerId, setPlayerId] = useState('');
  const [joinError, setJoinError] = useState('');

  function handleJoinSubmit(e: React.FormEvent) {
    e.preventDefault();
    setJoinError('');

    const cleanCode = codeInput.replace(/\D/g, '').slice(0, 4);
    const cleanName = nameInput.trim();

    if (cleanCode.length !== 4) {
      setJoinError('Введи 4-значный код комнаты с экрана учителя.');
      playSound('error');
      return;
    }
    if (cleanName.length < 2) {
      setJoinError('Напиши своё имя (минимум 2 буквы).');
      playSound('error');
      return;
    }

    playSound('click');
    setPlayerId(resolvePlayerId(profile));
    setCodeInput(cleanCode);
    setView('player');
  }

  return (
    <div className="min-h-screen flex flex-col">
      {view === 'menu' && <AppNav profile={profile} />}

      <main
        className={`flex-1 w-full mx-auto px-4 ${
          view === 'menu'
            ? 'max-w-5xl pt-6 pb-28 md:pb-12 space-y-6'
            : 'max-w-6xl pt-4 sm:pt-6 pb-10'
        }`}
      >
        {view === 'menu' && (
          <>
            {/* Заголовок */}
            <section className="rounded-3xl bg-gradient-to-br from-indigo-600 via-violet-600 to-rose-600 text-white p-6 sm:p-7 shadow-md flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-extrabold">
                  <span>{dict.arenaHeroBadge}</span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
                  {dict.arenaHeroTitle}
                </h1>
                <p className="text-xs sm:text-sm text-white/90 max-w-xl">
                  Побеждайте Босса темы всей командой или устройте живой баттл на скорость и серию критов прямо на уроке!
                </p>
              </div>

              {isTeacher && (
                <button
                  type="button"
                  onClick={() => {
                    playSound('click');
                    setView('host');
                  }}
                  className="btn-tactile px-6 py-3.5 rounded-2xl bg-white text-indigo-700 border-indigo-200 text-sm sm:text-base font-extrabold shadow-sm shrink-0"
                >
                  👨‍🏫 Запустить Арену (Проектор) →
                </button>
              )}
            </section>

            {/* Карточка входа ученика */}
            <form
              onSubmit={handleJoinSubmit}
              className="max-w-md mx-auto bg-white rounded-3xl border-2 border-slate-200 shadow-xs p-5 sm:p-6 space-y-4"
            >
              <div className="text-center space-y-1">
                <h2 className="text-lg font-extrabold text-slate-900">
                  Войти в комнату по коду
                </h2>
                <p className="text-xs text-slate-500">
                  Посмотри 4 цифры на проекторе учителя
                </p>
              </div>

              {joinError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700 animate-shake">
                  {joinError}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Код Арены (4 цифры)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  required
                  value={codeInput}
                  onChange={(e) =>
                    setCodeInput(e.target.value.replace(/\D/g, '').slice(0, 4))
                  }
                  placeholder="4821"
                  className="w-full px-4 py-3 text-center font-mono text-3xl font-black tracking-[0.35em] bg-slate-50 border-2 border-slate-200 rounded-2xl focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Твоё имя на экране
                </label>
                <input
                  type="text"
                  required
                  maxLength={24}
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="Например: Алия"
                  className="w-full px-4 py-2.5 text-sm font-bold bg-slate-50 border-2 border-slate-200 rounded-2xl focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">
                  Выбери аватар
                  {shopAvatars.length > 0 && (
                    <span className="ml-1.5 text-[10px] font-extrabold text-amber-700 bg-amber-100 px-1.5 py-0.5 rounded-full">
                      +{shopAvatars.length} из магазина
                    </span>
                  )}
                </label>
                <div className="grid grid-cols-6 gap-1.5">
                  {PLAYER_AVATARS.map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => {
                        playSound('click');
                        setChosenAvatar(em);
                      }}
                      className={`h-11 rounded-xl border-2 text-2xl flex items-center justify-center transition ${
                        avatar === em
                          ? 'bg-indigo-50 border-indigo-500 scale-105'
                          : 'bg-slate-50 border-slate-200 hover:border-indigo-300'
                      }`}
                    >
                      {em}
                    </button>
                  ))}
                  {shopAvatars.map((em) => (
                    <button
                      key={`shop-${em}`}
                      type="button"
                      title="Эксклюзивный аватар из магазина XP"
                      onClick={() => {
                        playSound('click');
                        setChosenAvatar(em);
                      }}
                      className={`h-11 rounded-xl border-2 text-2xl flex items-center justify-center transition ${
                        avatar === em
                          ? 'bg-amber-100 border-amber-500 scale-105 shadow-xs'
                          : 'bg-amber-50/60 border-amber-200 hover:border-amber-400'
                      }`}
                    >
                      {em}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                className="btn-tactile w-full py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 border-indigo-800 text-white text-sm sm:text-base font-extrabold shadow-xs"
              >
                ⚔️ Войти на Арену!
              </button>
            </form>
          </>
        )}

        {view === 'host' && <ArenaHostView onExit={() => setView('menu')} />}

        {view === 'player' && (
          <ArenaPlayerView
            roomCode={codeInput}
            playerId={playerId}
            playerName={nameInput.trim()}
            playerAvatar={avatar}
            onLeave={() => setView('menu')}
          />
        )}
      </main>
    </div>
  );
}
'use client';

import { useEffect, useState } from 'react';
import {
  BADGES,
  getAlmatyDateStr,
  getLevelInfo,
  pluralizeDays,
  type StudentGamificationStats,
} from '@/lib/gamification';
import {
  SHOP_ITEMS,
  activateStreakFreeze,
  buyShopItem,
  equipShopItem,
  getAvailableCoins,
  hydrateShopFromServer,
  useShopState,
} from '@/lib/gamification/shop';
import { playSound } from '@/lib/audio/sound';
import { useLocale } from '@/lib/i18n/locale';
import { UI_DICT } from '@/lib/i18n/dictionaries';

interface Props {
  stats: StudentGamificationStats | null;
  rewardBanner?: string | null;
}

export default function GamificationHeader({ stats, rewardBanner }: Props) {
  const locale = useLocale();
  const dict = UI_DICT[locale];
  const [openModal, setOpenModal] = useState(false);
  const [modalTab, setModalTab] = useState<'badges' | 'shop'>('badges');
  const [shopNotice, setShopNotice] = useState('');
  const [freezing, setFreezing] = useState(false);

  const shop = useShopState();

  useEffect(() => {
    if (!openModal) return;
    function handleEsc(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpenModal(false);
    }
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [openModal]);

  useEffect(() => {
    if (!stats) return;
    let cancelled = false;
    fetch('/api/student/shop', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && data?.state) {
          hydrateShopFromServer(data.state);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [stats]);

  if (!stats) return null;

  const level = getLevelInfo(stats.xp);
  const unlockedSet = new Set(stats.badges || []);
  const availableCoins = getAvailableCoins(stats.xp, shop.spentCoins);
  const todayIso = getAlmatyDateStr();
  const frozenToday = shop.lastFreezeDate === todayIso;
  const formatStreakDays = (days: number) =>
    locale === 'kk' ? `${days} күн` : pluralizeDays(days);

  async function handleBuy(itemId: string) {
    if (!stats) return;
    setShopNotice('');
    const res = await buyShopItem(itemId, stats.xp);
    if (!res.ok) {
      playSound('error');
      setShopNotice(res.error || (locale === 'kk' ? 'Сатып алу мүмкін болмады' : 'Не удалось купить'));
      return;
    }
    playSound('celebrate');
    setShopNotice(
      locale === 'kk'
        ? '🎉 Марапат ашылып, профиліңе қосылды!'
        : '🎉 Награда открыта и добавлена в твой профиль!'
    );
  }

  async function handleFreeze() {
    if (freezing) return;
    setFreezing(true);
    setShopNotice('');
    const res = await activateStreakFreeze(todayIso);
    playSound(res.ok ? 'celebrate' : 'error');
    setShopNotice(res.message);
    setFreezing(false);
  }

  const avatarItems = SHOP_ITEMS.filter((i) => i.kind === 'avatar');
  const titleItems = SHOP_ITEMS.filter((i) => i.kind === 'title');
  const freezeItem = SHOP_ITEMS.find((i) => i.kind === 'freeze');

  return (
    <>
      <div className="rounded-2xl bg-white border border-slate-200 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
        {/* Аватар/Уровень и полоска XP */}
        <div className="flex items-center gap-3 min-w-[200px] flex-1">
          <div className="relative w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white font-extrabold text-sm flex items-center justify-center shrink-0 shadow-xs">
            {shop.equippedAvatar ? (
              <span className="text-xl leading-none">{shop.equippedAvatar}</span>
            ) : (
              <span>Lv.{level.level}</span>
            )}
            {shop.equippedAvatar && (
              <span className="absolute -bottom-1 -right-1 px-1 rounded-md bg-slate-900 text-white text-[9px] font-black leading-tight">
                {level.level}
              </span>
            )}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2 text-xs font-extrabold">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-slate-800 truncate">{level.title}</span>
                {shop.equippedTitle && (
                  <span className="hidden sm:inline-block px-2 py-0.5 rounded-full bg-violet-100 text-violet-800 text-[10px] font-extrabold truncate">
                    {shop.equippedTitle}
                  </span>
                )}
              </div>
              <span className="text-indigo-600 tabular-nums shrink-0">
                {stats.xp} XP
                {level.nextLevel ? ` / ${level.nextLevel.minXp}` : ' MAX'}
              </span>
            </div>
            <div className="mt-1 h-2 w-full rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-violet-500 to-fuchsia-500 transition-all duration-500"
                style={{ width: `${level.progressPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Стрик, монеты и кнопки наград/магазина */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div
            className={`px-3 py-1.5 rounded-xl border text-xs font-extrabold flex items-center gap-1.5 ${
              frozenToday
                ? 'bg-sky-50 border-sky-200 text-sky-800'
                : stats.streak_days > 0
                  ? 'bg-amber-50 border-amber-200 text-amber-800'
                  : 'bg-slate-50 border-slate-200 text-slate-500'
            }`}
            title={
              locale === 'kk'
                ? `Серия рекорды: ${formatStreakDays(stats.best_streak)}${
                    shop.freezeCharges > 0 ? ` · Қорғаныс: ${shop.freezeCharges}` : ''
                  }`
                : `Рекорд серии: ${pluralizeDays(stats.best_streak)}${
                    shop.freezeCharges > 0 ? ` · Заморозок: ${shop.freezeCharges}` : ''
                  }`
            }
          >
            <span>{frozenToday ? '❄️' : '🔥'}</span>
            <span>
              {stats.streak_days > 0
                ? formatStreakDays(stats.streak_days)
                : dict.gamStartStreak}
            </span>
            {shop.freezeCharges > 0 && (
              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-sky-100 text-sky-800">
                ❄️×{shop.freezeCharges}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              playSound('click');
              setModalTab('shop');
              setShopNotice('');
              setOpenModal(true);
            }}
            className="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-xs font-extrabold transition flex items-center gap-1.5"
            title={
              locale === 'kk'
                ? '10 XP = 1 монета. Сатып алу XP пен деңгейді азайтпайды!'
                : '10 XP = 1 монета. Покупки не уменьшают твой XP и уровень!'
            }
          >
            <span>🪙</span>
            <span className="tabular-nums">{availableCoins}</span>
            <span className="hidden sm:inline">{dict.gamShop}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playSound('click');
              setModalTab('badges');
              setShopNotice('');
              setOpenModal(true);
            }}
            className="px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-800 text-xs font-extrabold transition flex items-center gap-1.5"
          >
            <span>🏅</span>
            <span>
              {unlockedSet.size}/{BADGES.length}
            </span>
          </button>
        </div>
      </div>

      {/* Всплывающий баннер при получении +XP или нового бейджа */}
      {rewardBanner && (
        <div className="rounded-2xl bg-gradient-to-r from-amber-600 via-orange-600 to-rose-600 text-white px-4 py-2.5 text-xs sm:text-sm font-extrabold text-center shadow-sm animate-pop">
          {rewardBanner}
        </div>
      )}

      {/* Модалка Достижений и Магазина наград */}
      {openModal && (
        <div
          onClick={() => setOpenModal(false)}
          className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-3"
        >
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[88vh] bg-white rounded-3xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden animate-pop"
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  {modalTab === 'badges' ? dict.gamBadgesTitle : dict.gamShopTitle}
                </h3>
                <p className="text-xs text-slate-500">
                  {modalTab === 'badges'
                    ? locale === 'kk'
                      ? `Ашылғаны: ${unlockedSet.size} / ${BADGES.length} · Серия рекорды: ${formatStreakDays(stats.best_streak)}`
                      : `Открыто ${unlockedSet.size} из ${BADGES.length} · Рекорд серии: ${pluralizeDays(stats.best_streak)}`
                    : locale === 'kk'
                      ? `Қолжетімді: ${availableCoins} 🪙 (10 XP = 1 монета · деңгей мен XP сақталады)`
                      : `Доступно ${availableCoins} 🪙 (10 XP = 1 монета · уровень и XP не тратятся)`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpenModal(false)}
                aria-label={locale === 'kk' ? 'Жабу' : 'Закрыть'}
                className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-rose-50 hover:text-rose-700 text-slate-600 font-extrabold shrink-0"
              >
                ✕
              </button>
            </div>

            {/* Переключатель вкладок */}
            <div className="px-5 pt-3 flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  playSound('click');
                  setModalTab('badges');
                }}
                className={`px-4 py-2 rounded-xl text-xs font-extrabold transition ${
                  modalTab === 'badges'
                    ? 'bg-indigo-600 text-white shadow-2xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {dict.gamBadgesTab} ({unlockedSet.size}/{BADGES.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  playSound('click');
                  setModalTab('shop');
                }}
                className={`px-4 py-2 rounded-xl text-xs font-extrabold transition ${
                  modalTab === 'shop'
                    ? 'bg-amber-700 text-white shadow-2xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {dict.gamShopTab} ({availableCoins} 🪙)
              </button>
            </div>

            {modalTab === 'badges' ? (
              <div className="p-4 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {BADGES.map((badge) => {
                  const unlocked = unlockedSet.has(badge.id);
                  return (
                    <div
                      key={badge.id}
                      className={`p-3.5 rounded-2xl border-2 flex items-start gap-3 transition ${
                        unlocked
                          ? 'bg-amber-50/70 border-amber-300'
                          : 'bg-slate-50 border-slate-200 opacity-60 grayscale'
                      }`}
                    >
                      <div className="text-2xl leading-none mt-0.5">{badge.icon}</div>
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-slate-900">
                          {badge.title}
                        </div>
                        <div className="text-[11px] text-slate-600 leading-snug mt-0.5">
                          {badge.description}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="p-4 overflow-y-auto space-y-5">
                {shopNotice && (
                  <div className="px-3.5 py-2.5 rounded-2xl bg-indigo-50 border border-indigo-200 text-xs font-extrabold text-indigo-900">
                    {shopNotice}
                  </div>
                )}

                {/* Защита стрика */}
                {freezeItem && (
                  <div className="rounded-2xl bg-sky-50/80 border-2 border-sky-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <span className="text-3xl leading-none">{freezeItem.icon}</span>
                      <div>
                        <div className="text-sm font-extrabold text-sky-950 flex flex-wrap items-center gap-2">
                          <span>{freezeItem.name}</span>
                          <span className="px-2 py-0.5 rounded-full bg-white text-sky-800 text-[11px] font-black border border-sky-200">
                            {dict.gamFreezeStock} {shop.freezeCharges}/2
                          </span>
                        </div>
                        <p className="text-xs text-sky-900/80 mt-0.5">
                          {freezeItem.description}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {shop.freezeCharges > 0 && !frozenToday && (
                        <button
                          type="button"
                          disabled={freezing}
                          onClick={handleFreeze}
                          className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-extrabold transition disabled:opacity-50"
                        >
                          {freezing ? dict.gamFreezingBtn : dict.gamFreezeBtn}
                        </button>
                      )}
                      {frozenToday && (
                        <span className="px-3 py-2 rounded-xl bg-emerald-100 text-emerald-800 text-xs font-extrabold">
                          {dict.gamFreezeActive}
                        </span>
                      )}
                      <button
                        type="button"
                        disabled={
                          shop.freezeCharges >= 2 ||
                          availableCoins < freezeItem.priceCoins
                        }
                        onClick={() => handleBuy(freezeItem.id)}
                        className="px-3.5 py-2 rounded-xl bg-amber-700 hover:bg-amber-800 text-white text-xs font-extrabold transition disabled:opacity-45"
                      >
                        {dict.gamBuyFor} {freezeItem.priceCoins} 🪙
                      </button>
                    </div>
                  </div>
                )}

                {/* Эксклюзивные аватары */}
                <div className="space-y-2">
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                    {dict.gamAvatarsHeading}
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {avatarItems.map((item) => {
                      const owned = shop.ownedIds.includes(item.id);
                      const equipped = shop.equippedAvatar === item.value;
                      return (
                        <div
                          key={item.id}
                          className={`p-3 rounded-2xl border-2 flex items-center justify-between gap-2.5 ${
                            equipped
                              ? 'bg-indigo-50 border-indigo-400'
                              : owned
                                ? 'bg-emerald-50/40 border-emerald-200'
                                : 'bg-white border-slate-200'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="text-3xl leading-none shrink-0">
                              {item.icon}
                            </span>
                            <div className="min-w-0">
                              <div className="text-xs font-extrabold text-slate-900 truncate">
                                {item.name}
                              </div>
                              <div className="text-[11px] text-slate-500 leading-tight">
                                {item.description}
                              </div>
                            </div>
                          </div>
                          {owned ? (
                            <button
                              type="button"
                              onClick={() => {
                                playSound('click');
                                equipShopItem(equipped ? null : item.id, 'avatar');
                              }}
                              className={`px-3 py-1.5 rounded-xl text-[11px] font-extrabold shrink-0 transition ${
                                equipped
                                  ? 'bg-indigo-600 text-white'
                                  : 'bg-slate-100 hover:bg-indigo-100 text-slate-800'
                              }`}
                            >
                              {equipped ? dict.gamEquipped : dict.gamEquip}
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={availableCoins < item.priceCoins}
                              onClick={() => handleBuy(item.id)}
                              className="px-3 py-1.5 rounded-xl bg-amber-700 hover:bg-amber-800 text-white text-[11px] font-extrabold shrink-0 disabled:opacity-45"
                            >
                              {item.priceCoins} 🪙
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Титулы профиля */}
                <div className="space-y-2">
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                    {dict.gamTitlesHeading}
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {titleItems.map((item) => {
                      const owned = shop.ownedIds.includes(item.id);
                      const equipped = shop.equippedTitle === item.value;
                      return (
                        <div
                          key={item.id}
                          className={`p-3 rounded-2xl border-2 flex items-center justify-between gap-2.5 ${
                            equipped
                              ? 'bg-violet-50 border-violet-400'
                              : owned
                                ? 'bg-emerald-50/40 border-emerald-200'
                                : 'bg-white border-slate-200'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-extrabold text-slate-900 truncate">
                              {item.value}
                            </div>
                            <div className="text-[11px] text-slate-500 leading-tight mt-0.5">
                              {item.description}
                            </div>
                          </div>
                          {owned ? (
                            <button
                              type="button"
                              onClick={() => {
                                playSound('click');
                                equipShopItem(equipped ? null : item.id, 'title');
                              }}
                              className={`px-3 py-1.5 rounded-xl text-[11px] font-extrabold shrink-0 transition ${
                                equipped
                                  ? 'bg-violet-600 text-white'
                                  : 'bg-slate-100 hover:bg-violet-100 text-slate-800'
                              }`}
                            >
                              {equipped ? dict.gamActive : dict.gamSelect}
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={availableCoins < item.priceCoins}
                              onClick={() => handleBuy(item.id)}
                              className="px-3 py-1.5 rounded-xl bg-amber-700 hover:bg-amber-800 text-white text-[11px] font-extrabold shrink-0 disabled:opacity-45"
                            >
                              {item.priceCoins} 🪙
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
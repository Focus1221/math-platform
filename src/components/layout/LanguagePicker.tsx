'use client';

import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { playSound } from '@/lib/audio/sound';
import { setLocale, useLocale, type Locale } from '@/lib/i18n/locale';
import { MATH_GLOSSARY, UI_DICT, type GlossaryEntry } from '@/lib/i18n/dictionaries';

const CATEGORIES: Array<'all' | GlossaryEntry['category']> = [
  'all',
  'Числа / Сандар',
  'Алгебра',
  'Геометрия',
  'Оценивание / Бағалау',
];

export default function LanguagePicker() {
  const locale = useLocale();
  const dict = UI_DICT[locale];

  const [glossaryOpen, setGlossaryOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState<'all' | GlossaryEntry['category']>('all');

  useEffect(() => {
    if (!glossaryOpen) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setGlossaryOpen(false);
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [glossaryOpen]);

  const filteredTerms = useMemo(() => {
    const q = query.trim().toLowerCase();
    return MATH_GLOSSARY.filter((item) => {
      if (cat !== 'all' && item.category !== cat) return false;
      if (!q) return true;
      return (
        item.ru.toLowerCase().includes(q) ||
        item.kk.toLowerCase().includes(q) ||
        item.example.toLowerCase().includes(q)
      );
    });
  }, [query, cat]);

  function handleSwitch(next: Locale) {
    if (next === locale) return;
    playSound('click');
    setLocale(next);
  }

  return (
    <>
      <div className="inline-flex items-center gap-1 shrink-0">
        {/* Компактная кнопка переключения языка на узких экранах */}
        <button
          type="button"
          onClick={() => handleSwitch(locale === 'ru' ? 'kk' : 'ru')}
          title={
            locale === 'ru'
              ? 'Переключить язык на ҚАЗ'
              : 'Тілді РУС тіліне ауыстыру'
          }
          aria-label={
            locale === 'ru'
              ? 'Язык: РУС. Нажмите для переключения на ҚАЗ'
              : 'Тіл: ҚАЗ. РУС тіліне ауыстыру'
          }
          className="sm:hidden h-8 px-2 rounded-xl bg-slate-100 hover:bg-indigo-50 border border-slate-200 text-[10px] font-black text-indigo-700 whitespace-nowrap shrink-0 transition"
        >
          {locale === 'ru' ? 'РУС' : 'ҚАЗ'}
        </button>

        {/* Полный переключатель РУС / ҚАЗ на экранах sm+ */}
        <div
          className="hidden sm:inline-flex p-0.5 rounded-xl bg-slate-100 border border-slate-200 text-[10px] font-black shrink-0"
          role="group"
          aria-label={locale === 'kk' ? 'Тілді таңдау' : 'Выбор языка'}
        >
          <button
            type="button"
            onClick={() => handleSwitch('ru')}
            className={`px-2 py-1 rounded-lg whitespace-nowrap transition ${
              locale === 'ru'
                ? 'bg-white text-indigo-700 shadow-2xs'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            РУС
          </button>
          <button
            type="button"
            onClick={() => handleSwitch('kk')}
            className={`px-2 py-1 rounded-lg whitespace-nowrap transition ${
              locale === 'kk'
                ? 'bg-white text-indigo-700 shadow-2xs'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            ҚАЗ
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            playSound('click');
            setGlossaryOpen(true);
          }}
          title={dict.glossaryTitle}
          aria-label={dict.glossaryTitle}
          className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl border border-slate-200 bg-slate-50 hover:bg-indigo-50 hover:border-indigo-300 text-slate-700 flex items-center justify-center text-sm shrink-0 transition"
        >
          📖
        </button>
      </div>

      {glossaryOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onClick={() => setGlossaryOpen(false)}
            className="fixed inset-0 z-[70] bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-3"
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label={dict.glossaryTitle}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-2xl max-h-[86vh] bg-white rounded-3xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden animate-pop"
            >
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="text-base font-extrabold text-slate-900">
                    📖 {dict.glossaryTitle}
                  </h3>
                  <p className="text-xs text-slate-500">{dict.glossarySub}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setGlossaryOpen(false)}
                  aria-label={locale === 'kk' ? 'Жабу' : 'Закрыть'}
                  className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-rose-50 hover:text-rose-700 text-slate-600 font-extrabold shrink-0"
                >
                  ✕
                </button>
              </div>

              <div className="px-5 pt-3 pb-2 space-y-2.5 border-b border-slate-100">
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={dict.glossarySearchPlaceholder}
                  className="w-full px-3.5 py-2 text-xs sm:text-sm font-semibold bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-indigo-500"
                />
                <div className="flex flex-wrap gap-1.5">
                  {CATEGORIES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setCat(c)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition ${
                        cat === c
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {c === 'all' ? (locale === 'kk' ? 'Барлығы' : 'Все') : c}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-4 overflow-y-auto space-y-2">
                {filteredTerms.length === 0 ? (
                  <div className="text-center py-8 text-xs font-bold text-slate-400">
                    {locale === 'kk' ? 'Термин табылмады' : 'Ничего не найдено'}
                  </div>
                ) : (
                  filteredTerms.map((term) => (
                    <div
                      key={term.ru}
                      className="p-3 rounded-2xl border border-slate-200 bg-slate-50/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm font-extrabold">
                          <span className="text-slate-900">{term.ru}</span>
                          <span className="text-slate-400">⇄</span>
                          <span className="text-indigo-700">{term.kk}</span>
                        </div>
                        <div className="text-[11px] font-semibold text-slate-500">
                          {term.example}
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[10px] font-bold text-slate-500 self-start sm:self-center shrink-0">
                        {term.category}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}

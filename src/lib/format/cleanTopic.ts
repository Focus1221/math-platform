export function cleanSectionName(section: string): string {
  const cleaned = section
    .replace(/^\d+\.\d+[А-ЯЁA-Zа-яёa-z]?\s+/u, '')
    .replace(/\s*\(\d+\s*ч\.?(?:ас(?:а|ов)?)?\)\s*$/iu, '')
    .trim();
  return cleaned || section;
}

export function getLocalDateISO(offsetDays = 0): string {
  const d = new Date(Date.now() + offsetDays * 24 * 60 * 60 * 1000);
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Almaty',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
}

export function formatShortRuDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
}

export function getScheduleBadge(
  lessonDate: string | null | undefined
): 'today' | 'tomorrow' | 'upcoming' | 'past' | null {
  if (!lessonDate) return null;
  const today = getLocalDateISO(0);
  const tomorrow = getLocalDateISO(1);
  if (lessonDate === today) return 'today';
  if (lessonDate === tomorrow) return 'tomorrow';
  if (lessonDate > tomorrow) return 'upcoming';
  return 'past';
}
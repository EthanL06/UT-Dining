import { formatCentralDateKey, toCentralTime } from '@ut-dining/core';

export type StripDay = {
  key: string;
  weekday: string;
  letter: string;
  day: string;
  today: boolean;
  past: boolean;
};

const DAY_MS = 86_400_000;

export function upcomingDays(count: number, now: Date = new Date(), before = 0): StripDay[] {
  const todayKey = toCentralTime(now).date;
  const noon = Date.parse(`${todayKey}T18:00:00Z`);
  return Array.from({ length: count }, (_, index) => {
    const offset = index - before;
    const key = toCentralTime(new Date(noon + offset * DAY_MS)).date;
    return {
      key,
      weekday: formatCentralDateKey(key, { weekday: 'short' }),
      letter: formatCentralDateKey(key, { weekday: 'narrow' }),
      day: formatCentralDateKey(key, { day: 'numeric' }),
      today: offset === 0,
      past: offset < 0,
    };
  });
}

export function formatPostDate(dateKey: string) {
  return formatCentralDateKey(dateKey, { month: 'short', day: 'numeric', year: 'numeric' });
}

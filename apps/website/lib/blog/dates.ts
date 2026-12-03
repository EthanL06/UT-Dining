import { formatCentralDateKey, toCentralTime } from '@ut-dining/core';

export type StripDay = { key: string; weekday: string; day: string; today: boolean };

const DAY_MS = 86_400_000;

export function upcomingDays(count: number, now: Date = new Date()): StripDay[] {
  const todayKey = toCentralTime(now).date;
  const noon = Date.parse(`${todayKey}T18:00:00Z`);
  return Array.from({ length: count }, (_, index) => {
    const key = toCentralTime(new Date(noon + index * DAY_MS)).date;
    return {
      key,
      weekday: formatCentralDateKey(key, { weekday: 'short' }),
      day: formatCentralDateKey(key, { day: 'numeric' }),
      today: index === 0,
    };
  });
}

export function formatPostDate(dateKey: string) {
  return formatCentralDateKey(dateKey, { month: 'short', day: 'numeric', year: 'numeric' });
}

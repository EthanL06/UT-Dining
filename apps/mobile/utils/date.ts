import { daysBetweenDateKeys, formatCentralDateKey, toCentralTime } from '@ut-dining/core';

export function formatDateForDisplay(dateKey: string, today = getTodayInCentralTime()): string {
  const offset = daysBetweenDateKeys(today, dateKey);
  if (offset === 0) return 'Today';
  if (offset === -1) return 'Yesterday';
  if (offset === 1) return 'Tomorrow';
  return formatCentralDateKey(dateKey, { month: 'short', day: 'numeric' });
}

export function getTodayInCentralTime(): string {
  return toCentralTime().date;
}

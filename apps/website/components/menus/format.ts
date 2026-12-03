import { type FoodNutrition, formatCentralDateKey, nutrientAmount } from '@ut-dining/core';

const amount = (value: string | null | undefined) => {
  const parsed = nutrientAmount(value);
  return parsed === null ? null : Math.round(parsed);
};

export function macroLine(nutrition: FoodNutrition | null): string {
  if (!nutrition) return 'No nutrition label';
  const parts = [
    [amount(nutrition.calories), ' kcal'],
    [amount(nutrition.protein), 'g protein'],
    [amount(nutrition.total_carbohydrates), 'g carbs'],
    [amount(nutrition.total_fat), 'g fat'],
  ] as const;
  const shown = parts.filter(([value]) => value !== null).map(([value, unit]) => `${value}${unit}`);
  return shown.length > 0 ? shown.join(' · ') : 'No nutrition label';
}

export function dayLabel(date: string, today: string): string {
  if (date === today) return 'Today';
  return formatCentralDateKey(date, { weekday: 'short', month: 'short', day: 'numeric' });
}

export function downloadText(text: string, filename: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export type DownloadFormat = 'csv' | 'json';

export const FORMAT_OPTIONS: { value: DownloadFormat; label: string }[] = [
  { value: 'csv', label: 'CSV' },
  { value: 'json', label: 'JSON' },
];

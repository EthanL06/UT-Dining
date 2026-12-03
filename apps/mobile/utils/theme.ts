import { BRAND_COLORS } from '@ut-dining/core';
import { useSettingsStore } from '~/store/useSettingsStore';

const LIGHT = {
  background: '#F2F2F7',
  card: '#FFFFFF',
  sheet: '#F2F2F7',
  sheetCard: '#FFFFFF',
  label: '#000000',
  secondaryLabel: 'rgba(60, 60, 67, 0.6)',
  tertiaryLabel: 'rgba(60, 60, 67, 0.3)',
  separator: 'rgba(60, 60, 67, 0.18)',
  fill: 'rgba(120, 120, 128, 0.14)',
  tint: BRAND_COLORS.burntOrange,
  tintSoft: 'rgba(191, 87, 0, 0.12)',
  onTint: '#FFFFFF',
  shadow: '#000000',
  toast: '#FFFFFF',
  toastLabel: '#000000',
  toastBorder: 'rgba(60, 60, 67, 0.18)',
  warning: '#945400',
  warningSoft: '#FFF1D6',
  success: '#1D7433',
  danger: '#C4001A',
  dangerSoft: '#FDE8E7',
};

const DARK: typeof LIGHT = {
  background: '#000000',
  card: '#1C1C1E',
  sheet: '#1C1C1E',
  sheetCard: '#2C2C2E',
  label: '#FFFFFF',
  secondaryLabel: 'rgba(235, 235, 245, 0.6)',
  tertiaryLabel: 'rgba(235, 235, 245, 0.3)',
  separator: 'rgba(84, 84, 88, 0.6)',
  fill: 'rgba(120, 120, 128, 0.26)',
  tint: BRAND_COLORS.burntOrangeOnDark,
  tintSoft: 'rgba(232, 120, 42, 0.18)',
  onTint: '#FFFFFF',
  shadow: '#000000',
  toast: '#3A3A3C',
  toastLabel: '#FFFFFF',
  toastBorder: 'rgba(84, 84, 88, 0.6)',
  warning: '#F5BE6A',
  warningSoft: 'rgba(245, 177, 74, 0.2)',
  success: '#6BD58A',
  danger: '#FF8A80',
  dangerSoft: 'rgba(255, 69, 58, 0.24)',
};

export type Theme = typeof LIGHT;

export function getTheme(isDarkMode: boolean): Theme {
  return isDarkMode ? DARK : LIGHT;
}

export function useTheme(): Theme {
  const isDarkMode = useSettingsStore((state) => state.isDarkMode);
  return getTheme(isDarkMode);
}

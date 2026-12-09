import { BRAND_COLORS } from './brand.ts';

export type ShareLook = 'orange' | 'light' | 'dark';

export const SHARE_LOOK_IDS: ShareLook[] = ['orange', 'light', 'dark'];

export const DEFAULT_SHARE_LOOK: ShareLook = 'orange';

export type ShareLookColors = {
  background: string;
  text: string;
  rule: string;
  open: string;
};

export const SHARE_LOOK_COLORS: Record<ShareLook, ShareLookColors> = {
  orange: {
    background: BRAND_COLORS.burntOrange,
    text: '#FFFFFF',
    rule: 'rgba(255, 255, 255, 0.3)',
    open: '#FFFFFF',
  },
  light: {
    background: '#FFFFFF',
    text: '#000000',
    rule: 'rgba(60, 60, 67, 0.18)',
    open: '#248A3D',
  },
  dark: {
    background: '#1C1C1E',
    text: '#FFFFFF',
    rule: 'rgba(255, 255, 255, 0.2)',
    open: '#30D158',
  },
};

export const isShareLook = (value: unknown): value is ShareLook =>
  typeof value === 'string' && (SHARE_LOOK_IDS as string[]).includes(value);

export const parseShareLook = (value: string | null | undefined): ShareLook =>
  isShareLook(value) ? value : DEFAULT_SHARE_LOOK;

export const shareUrlWithLook = (url: string, look: ShareLook): string => {
  if (look === DEFAULT_SHARE_LOOK) return url;
  const [base = '', hash] = url.split('#');
  const joined = `${base}${base.includes('?') ? '&' : '?'}look=${look}`;
  return hash === undefined ? joined : `${joined}#${hash}`;
};

export const shareImageSlug = (pathSlug: string[], look: ShareLook): string[] =>
  look === DEFAULT_SHARE_LOOK ? pathSlug : [look, ...pathSlug];

export const splitShareImageSlug = (slug: string[]): { look: ShareLook; path: string[] } => {
  const [first, ...rest] = slug;
  return isShareLook(first) && first !== DEFAULT_SHARE_LOOK
    ? { look: first, path: rest }
    : { look: DEFAULT_SHARE_LOOK, path: slug };
};

export const roundShareNumber = (value: string | null | undefined): string | null => {
  const match = value?.match(/^\s*([\d.]+)\s*([a-z]*)/i);
  if (!match?.[1]) return null;
  const rounded = Math.round(Number.parseFloat(match[1]));
  return Number.isFinite(rounded) ? `${rounded}${match[2] ?? ''}` : null;
};

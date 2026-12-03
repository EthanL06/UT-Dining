import {
  centralDateTimeToInstant,
  daysBetweenDateKeys,
  formatCentral,
  toCentralTime,
} from '@ut-dining/core';
import type { SyncStatus } from './homeView';

export const STALE_AFTER_MS = 6 * 60 * 60 * 1000;

export type MenuFreshnessOverride = 'live' | 'offline' | 'failed' | 'yesterday';

const OVERRIDES: readonly MenuFreshnessOverride[] = ['live', 'offline', 'failed', 'yesterday'];

export const isFreshnessOverride = (value: unknown): value is MenuFreshnessOverride =>
  OVERRIDES.some((override) => override === value);

export type MenuFreshness =
  | { kind: 'fresh' }
  | { kind: 'offline'; lastSyncedAt: number }
  | { kind: 'failed'; lastSyncedAt: number }
  | { kind: 'old'; lastSyncedAt: number };

export interface FreshnessInput {
  sync: SyncStatus;
  lastSyncedAt: number | null;
  now: number;
}

export const qaYesterdaySyncTime = (now: number): number =>
  centralDateTimeToInstant(toCentralTime(new Date(now)).date, 0).getTime() - 2 * 60_000;

export const applyFreshnessOverride = (
  override: MenuFreshnessOverride,
  input: FreshnessInput,
): FreshnessInput => {
  switch (override) {
    case 'live':
      return input;
    case 'offline':
    case 'failed':
      return { ...input, sync: override };
    case 'yesterday':
      return { ...input, sync: 'idle', lastSyncedAt: qaYesterdaySyncTime(input.now) };
  }
};

const centralDate = (instant: number) => toCentralTime(new Date(instant)).date;

export const menuFreshness = ({ sync, lastSyncedAt, now }: FreshnessInput): MenuFreshness => {
  if (lastSyncedAt === null) return { kind: 'fresh' };
  switch (sync) {
    case 'offline':
      return { kind: 'offline', lastSyncedAt };
    case 'failed':
      return { kind: 'failed', lastSyncedAt };
    case 'syncing':
      return { kind: 'fresh' };
    case 'idle':
      if (centralDate(lastSyncedAt) !== centralDate(now) || now - lastSyncedAt >= STALE_AFTER_MS) {
        return { kind: 'old', lastSyncedAt };
      }
      return { kind: 'fresh' };
  }
};

export const menuAgeLabel = (lastSyncedAt: number, now: number): string => {
  const time = formatCentral(lastSyncedAt, { hour: '2-digit', minute: '2-digit' });
  const days = daysBetweenDateKeys(centralDate(lastSyncedAt), centralDate(now));
  if (days <= 0) return time;
  if (days === 1) return `yesterday at ${time}`;
  return `${formatCentral(lastSyncedAt, { month: 'short', day: 'numeric' })} at ${time}`;
};

export type FreshnessToast = {
  kind: Exclude<MenuFreshness['kind'], 'fresh'>;
  title: string;
  detail: string;
};

export const freshnessToast = (freshness: MenuFreshness, now: number): FreshnessToast | null => {
  switch (freshness.kind) {
    case 'fresh':
      return null;
    case 'offline':
      return {
        kind: 'offline',
        title: "You're offline",
        detail: `Menus from ${menuAgeLabel(freshness.lastSyncedAt, now)}`,
      };
    case 'failed':
      return {
        kind: 'failed',
        title: "Couldn't update menus",
        detail: `Menus from ${menuAgeLabel(freshness.lastSyncedAt, now)}`,
      };
    case 'old':
      return {
        kind: 'old',
        title: 'Menus may be out of date',
        detail: `Last updated ${menuAgeLabel(freshness.lastSyncedAt, now)}`,
      };
  }
};

export const homeFreshnessNote = (freshness: MenuFreshness, now: number): string | null => {
  switch (freshness.kind) {
    case 'fresh':
      return null;
    case 'offline':
      return `Offline, menus from ${menuAgeLabel(freshness.lastSyncedAt, now)}`;
    case 'failed':
      return `Couldn't update, menus from ${menuAgeLabel(freshness.lastSyncedAt, now)}`;
    case 'old':
      return `Menus from ${menuAgeLabel(freshness.lastSyncedAt, now)}`;
  }
};

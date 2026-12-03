import { describe, expect, it } from 'vitest';
import {
  applyFreshnessOverride,
  freshnessToast,
  homeFreshnessNote,
  isFreshnessOverride,
  menuAgeLabel,
  menuFreshness,
  qaYesterdaySyncTime,
} from './menuFreshness';

const at = (iso: string) => Date.parse(iso);
const morning = at('2026-12-03T15:42:00Z');
const noon = at('2026-12-03T18:00:00Z');

describe('menuFreshness', () => {
  it('stays quiet before the first sync, which Home handles', () => {
    expect(menuFreshness({ sync: 'offline', lastSyncedAt: null, now: noon })).toEqual({
      kind: 'fresh',
    });
  });

  it('reports offline and failed syncs with the last update time', () => {
    expect(menuFreshness({ sync: 'offline', lastSyncedAt: morning, now: noon })).toEqual({
      kind: 'offline',
      lastSyncedAt: morning,
    });
    expect(menuFreshness({ sync: 'failed', lastSyncedAt: morning, now: noon })).toEqual({
      kind: 'failed',
      lastSyncedAt: morning,
    });
  });

  it('is fresh while a sync runs and for a recent sync today', () => {
    expect(menuFreshness({ sync: 'syncing', lastSyncedAt: morning, now: noon }).kind).toBe('fresh');
    expect(menuFreshness({ sync: 'idle', lastSyncedAt: morning, now: noon }).kind).toBe('fresh');
  });

  it('flags a sync from before midnight in Central time, even two minutes ago', () => {
    const lastSyncedAt = at('2026-12-03T05:58:00Z');
    expect(menuFreshness({ sync: 'idle', lastSyncedAt, now: at('2026-12-03T06:00:00Z') })).toEqual({
      kind: 'old',
      lastSyncedAt,
    });
  });

  it('flags a sync from more than 6 hours ago on the same day', () => {
    const lastSyncedAt = at('2026-12-03T12:00:00Z');
    expect(
      menuFreshness({ sync: 'idle', lastSyncedAt, now: at('2026-12-03T18:00:00Z') }).kind,
    ).toBe('old');
    expect(
      menuFreshness({ sync: 'idle', lastSyncedAt, now: at('2026-12-03T17:59:00Z') }).kind,
    ).toBe('fresh');
  });
});

describe('menuAgeLabel', () => {
  it('shows the time for today, yesterday, then the date', () => {
    expect(menuAgeLabel(morning, noon)).toBe('09:42 AM');
    expect(menuAgeLabel(at('2026-12-03T05:58:00Z'), noon)).toBe('yesterday at 11:58 PM');
    expect(menuAgeLabel(at('2026-12-01T15:42:00Z'), noon)).toBe('Dec 1 at 09:42 AM');
  });
});

describe('freshnessToast', () => {
  it('has no toast when menus are fresh', () => {
    expect(freshnessToast({ kind: 'fresh' }, noon)).toBeNull();
  });

  it('writes the copy for each problem', () => {
    expect(freshnessToast({ kind: 'offline', lastSyncedAt: morning }, noon)).toEqual({
      kind: 'offline',
      title: "You're offline",
      detail: 'Menus from 09:42 AM',
    });
    expect(freshnessToast({ kind: 'failed', lastSyncedAt: morning }, noon)?.title).toBe(
      "Couldn't update menus",
    );
    expect(freshnessToast({ kind: 'old', lastSyncedAt: at('2026-12-03T05:58:00Z') }, noon)).toEqual(
      {
        kind: 'old',
        title: 'Menus may be out of date',
        detail: 'Last updated yesterday at 11:58 PM',
      },
    );
  });
});

describe('homeFreshnessNote', () => {
  it('matches the toast in one short line', () => {
    expect(homeFreshnessNote({ kind: 'fresh' }, noon)).toBeNull();
    expect(homeFreshnessNote({ kind: 'offline', lastSyncedAt: morning }, noon)).toBe(
      'Offline, menus from 09:42 AM',
    );
    expect(homeFreshnessNote({ kind: 'failed', lastSyncedAt: morning }, noon)).toBe(
      "Couldn't update, menus from 09:42 AM",
    );
    expect(homeFreshnessNote({ kind: 'old', lastSyncedAt: morning }, noon)).toBe(
      'Menus from 09:42 AM',
    );
  });
});

describe('QA overrides', () => {
  const input = { sync: 'idle' as const, lastSyncedAt: morning, now: noon };

  it('leaves the real state alone when live', () => {
    expect(applyFreshnessOverride('live', input)).toBe(input);
  });

  it('pretends to be offline or failing', () => {
    expect(menuFreshness(applyFreshnessOverride('offline', input)).kind).toBe('offline');
    expect(menuFreshness(applyFreshnessOverride('failed', input)).kind).toBe('failed');
  });

  it('pretends the last update was at 11:58 PM yesterday', () => {
    expect(qaYesterdaySyncTime(noon)).toBe(at('2026-12-03T05:58:00Z'));
    const freshness = menuFreshness(applyFreshnessOverride('yesterday', input));
    expect(freshnessToast(freshness, noon)?.detail).toBe('Last updated yesterday at 11:58 PM');
  });

  it('recognizes override names', () => {
    expect(isFreshnessOverride('yesterday')).toBe(true);
    expect(isFreshnessOverride('nope')).toBe(false);
  });
});

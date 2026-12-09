import { describe, expect, it } from 'vitest';
import { crowdChipView, crowdSheetView, homeCrowdLevel } from './crowdView';

const busy = { location_id: 'j2', recent: 30, usual: 30, peak: 60, reports: [] };
const rows = { status: 'success' as const, data: [busy] };

describe('crowdChipView', () => {
  it('hides when the feature is off, the place is closed or unknown', () => {
    expect(crowdChipView({ enabled: false, isOpen: true, locationId: 'j2', rows })).toEqual({
      kind: 'hidden',
    });
    expect(crowdChipView({ enabled: true, isOpen: false, locationId: 'j2', rows })).toEqual({
      kind: 'hidden',
    });
    expect(crowdChipView({ enabled: true, isOpen: true, locationId: null, rows })).toEqual({
      kind: 'hidden',
    });
  });

  it('keeps its space while loading instead of showing the ask', () => {
    expect(
      crowdChipView({ enabled: true, isOpen: true, locationId: 'j2', rows: { status: 'pending' } }),
    ).toEqual({ kind: 'pending' });
  });

  it('asks how busy it is when nothing is known', () => {
    expect(crowdChipView({ enabled: true, isOpen: true, locationId: 'kins', rows })).toEqual({
      kind: 'ask',
    });
    expect(
      crowdChipView({ enabled: true, isOpen: true, locationId: 'j2', rows: { status: 'error' } }),
    ).toEqual({ kind: 'ask' });
  });

  it('shows the level now', () => {
    expect(crowdChipView({ enabled: true, isOpen: true, locationId: 'j2', rows })).toEqual({
      kind: 'level',
      level: 2,
      label: 'Busy now',
    });
  });
});

describe('homeCrowdLevel', () => {
  it('only shows a level for open places with something known', () => {
    expect(homeCrowdLevel(true, true, busy)).toBe(2);
    expect(homeCrowdLevel(true, false, busy)).toBeNull();
    expect(homeCrowdLevel(false, true, busy)).toBeNull();
    expect(homeCrowdLevel(true, true, null)).toBeNull();
  });
});

describe('crowdSheetView', () => {
  const curve = { status: 'success' as const, data: [{ weekday: 2, slot: 48, sessions: 20 }] };

  it('is loading until both answers arrive', () => {
    expect(
      crowdSheetView({ isOpen: true, locationId: 'j2', rows: { status: 'pending' }, curve }),
    ).toEqual({ kind: 'loading' });
    expect(
      crowdSheetView({ isOpen: true, locationId: 'j2', rows, curve: { status: 'pending' } }),
    ).toEqual({ kind: 'loading' });
  });

  it('shows popular times and the level now when open', () => {
    const view = crowdSheetView({ isOpen: true, locationId: 'j2', rows, curve });
    expect(view).toMatchObject({
      kind: 'ready',
      now: { kind: 'activity', level: 2 },
      times: { kind: 'ready' },
      canReport: true,
    });
  });

  it('has no live level or reporting when closed, and no chart when the chart failed', () => {
    expect(
      crowdSheetView({ isOpen: false, locationId: 'j2', rows, curve: { status: 'error' } }),
    ).toEqual({
      kind: 'ready',
      now: { kind: 'unknown' },
      times: { kind: 'empty' },
      canReport: false,
    });
  });
});

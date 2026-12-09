import { DEFAULT_CROWD_SETTINGS } from '@ut-dining/core';
import { describe, expect, it } from 'vitest';
import { crowdChipView, crowdSheetView, homeCrowdLevel } from './crowdView';

const busy = { location_id: 'j2', recent: 30, usual: 30, peak: 60, reports: [] };
const crowd = {
  status: 'success' as const,
  data: { rows: [busy], settings: DEFAULT_CROWD_SETTINGS },
};

describe('crowdChipView', () => {
  it('hides when the feature is off, the place is closed or unknown', () => {
    expect(crowdChipView({ enabled: false, isOpen: true, locationId: 'j2', crowd })).toEqual({
      kind: 'hidden',
    });
    expect(crowdChipView({ enabled: true, isOpen: false, locationId: 'j2', crowd })).toEqual({
      kind: 'hidden',
    });
    expect(crowdChipView({ enabled: true, isOpen: true, locationId: null, crowd })).toEqual({
      kind: 'hidden',
    });
  });

  it('keeps its space while loading instead of showing the ask', () => {
    expect(
      crowdChipView({
        enabled: true,
        isOpen: true,
        locationId: 'j2',
        crowd: { status: 'pending' },
      }),
    ).toEqual({ kind: 'pending' });
  });

  it('asks how busy it is when nothing is known', () => {
    expect(crowdChipView({ enabled: true, isOpen: true, locationId: 'kins', crowd })).toEqual({
      kind: 'ask',
    });
    expect(
      crowdChipView({ enabled: true, isOpen: true, locationId: 'j2', crowd: { status: 'error' } }),
    ).toEqual({ kind: 'ask' });
  });

  it('shows the level now', () => {
    expect(crowdChipView({ enabled: true, isOpen: true, locationId: 'j2', crowd })).toEqual({
      kind: 'level',
      level: 2,
      label: 'Busy',
    });
  });
});

describe('homeCrowdLevel', () => {
  it('only shows a level for open places with something known', () => {
    expect(homeCrowdLevel(true, true, busy, DEFAULT_CROWD_SETTINGS)).toBe(2);
    expect(homeCrowdLevel(true, false, busy, DEFAULT_CROWD_SETTINGS)).toBeNull();
    expect(homeCrowdLevel(false, true, busy, DEFAULT_CROWD_SETTINGS)).toBeNull();
    expect(homeCrowdLevel(true, true, null, DEFAULT_CROWD_SETTINGS)).toBeNull();
  });
});

describe('crowdSheetView', () => {
  const curve = { status: 'success' as const, data: [{ weekday: 2, slot: 48, sessions: 20 }] };

  it('is loading until both answers arrive', () => {
    expect(
      crowdSheetView({ isOpen: true, locationId: 'j2', crowd: { status: 'pending' }, curve }),
    ).toEqual({ kind: 'loading' });
    expect(
      crowdSheetView({ isOpen: true, locationId: 'j2', crowd, curve: { status: 'pending' } }),
    ).toEqual({ kind: 'loading' });
  });

  it('shows popular times and the level now when open', () => {
    const view = crowdSheetView({ isOpen: true, locationId: 'j2', crowd, curve });
    expect(view).toMatchObject({
      kind: 'ready',
      now: { kind: 'activity', level: 2 },
      times: { kind: 'ready' },
      canReport: true,
    });
  });

  it('has no live level or reporting when closed, and no chart when the chart failed', () => {
    expect(
      crowdSheetView({ isOpen: false, locationId: 'j2', crowd, curve: { status: 'error' } }),
    ).toEqual({
      kind: 'ready',
      now: { kind: 'unknown' },
      times: { kind: 'empty' },
      canReport: false,
    });
  });
});

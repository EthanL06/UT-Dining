import { describe, expect, it } from 'vitest';
import {
  AWAY_BEFORE_ARRIVAL_MS,
  BASELINE_MS,
  buildZones,
  decideNearbyAlert,
  EMPTY_HISTORY,
  muteZone,
  type NearbyHall,
  nearbyAlertsView,
  nearbyPickerView,
  parseNearbyRoute,
  recordEnter,
  recordExit,
  recordSent,
  spansOvernight,
  startBaseline,
} from './nearbyAlerts';

const weekdays = (timeRanges: { open: number; close: number }[]) => ({
  monday: { isClosed: false, timeRanges },
  tuesday: { isClosed: false, timeRanges },
  saturday: { isClosed: true, timeRanges: [] },
});

const j2: NearbyHall = {
  name: 'J2 Dining',
  displayName: 'J2',
  latitude: 30.282682363225522,
  longitude: -97.73679372627767,
  hours: weekdays([
    { open: 700, close: 1000 },
    { open: 1100, close: 1400 },
    { open: 1630, close: 2000 },
  ]),
  mealTimes: [
    { name: 'Breakfast', start_time: 700, end_time: 1000 },
    { name: 'Lunch', start_time: 1100, end_time: 1400 },
    { name: 'Dinner', start_time: 1630, end_time: 2000 },
  ],
  menuDates: ['2026-11-30', '2026-12-01'],
  forceClose: false,
};

const jcl: NearbyHall = {
  name: 'JCL Dining',
  displayName: 'JCL',
  latitude: 30.28277572526695,
  longitude: -97.7370539650819,
  hours: weekdays([{ open: 1030, close: 2100 }]),
  mealTimes: [
    { name: 'Lunch', start_time: 1030, end_time: 1500 },
    { name: 'Dinner', start_time: 1500, end_time: 2100 },
  ],
  menuDates: ['2026-11-30'],
  forceClose: false,
};

const kins: NearbyHall = {
  ...jcl,
  name: 'Kins Dining',
  displayName: 'Kins',
  latitude: 30.290362065716167,
  longitude: -97.73941260816498,
  mealTimes: [],
};

const centralNoonMonday = new Date('2026-11-30T18:00:00Z');
const centralTenFortyFiveMonday = new Date('2026-11-30T16:45:00Z');
const centralThreePmMonday = new Date('2026-11-30T21:00:00Z');
const centralSaturdayNoon = new Date('2026-12-05T18:00:00Z');

describe('buildZones', () => {
  it('puts halls in the same building in one zone', () => {
    const zones = buildZones([j2, jcl, kins]);
    expect(zones.map((zone) => zone.id)).toEqual(['J2 Dining+JCL Dining', 'Kins Dining']);
    expect(zones[0].radius).toBeGreaterThanOrEqual(100);
    expect(zones[1].halls).toEqual([kins]);
  });

  it('keeps under the iOS limit of 20 regions', () => {
    const many = Array.from({ length: 30 }, (_, index) => ({
      ...kins,
      name: `Hall ${index}`,
      latitude: 30 + index * 0.01,
    }));
    expect(buildZones(many)).toHaveLength(20);
  });
});

describe('decideNearbyAlert', () => {
  const [jester, kinsZone] = buildZones([j2, jcl, kins]);

  it('names both halls when both are open', () => {
    expect(decideNearbyAlert(jester, centralNoonMonday, {})).toEqual({
      kind: 'notify',
      key: 'J2 Dining+JCL Dining:2026-11-30',
      title: "You're near J2 and JCL",
      body: 'Both are serving lunch. Tap to compare the menus.',
      redirect: '/nearby?halls=J2%20Dining%7CJCL%20Dining',
    });
  });

  it('links straight to the one hall that is open', () => {
    expect(decideNearbyAlert(jester, centralTenFortyFiveMonday, {})).toEqual({
      kind: 'notify',
      key: 'J2 Dining+JCL Dining:2026-11-30',
      title: "You're near JCL",
      body: 'Lunch is being served until 3 PM. Tap to see the menu.',
      redirect: '/location/JCL%20Dining',
    });
  });

  it('never says a meal runs past closing time', () => {
    const lateDinner = buildZones([
      { ...kins, mealTimes: [{ name: 'Lunch', start_time: 1030, end_time: 2200 }] },
    ])[0];
    expect(decideNearbyAlert(lateDinner, centralNoonMonday, {})).toMatchObject({
      body: 'Lunch is being served until 9 PM. Tap to see the menu.',
    });
  });

  it('falls back to closing time without meal times', () => {
    const result = decideNearbyAlert(kinsZone, centralNoonMonday, {});
    expect(result).toMatchObject({ body: "It's open until 9 PM. Tap to see the menu." });
  });

  it('stays quiet when everything is closed', () => {
    expect(decideNearbyAlert(jester, centralSaturdayNoon, {})).toEqual({
      kind: 'skip',
      reason: 'closed',
    });
  });

  it('treats a hall without a menu today as closed', () => {
    const [zone] = buildZones([{ ...j2, menuDates: [] }]);
    expect(decideNearbyAlert(zone, centralNoonMonday, {}).kind).toBe('skip');
  });

  it('treats a force-closed hall as closed', () => {
    const [zone] = buildZones([{ ...j2, forceClose: true }]);
    expect(decideNearbyAlert(zone, centralNoonMonday, {}).kind).toBe('skip');
  });

  it('sends at most once per zone per day', () => {
    const first = decideNearbyAlert(jester, centralNoonMonday, {});
    if (first.kind !== 'notify') throw new Error('expected a notification');
    const sent = recordSent({}, first.key, centralNoonMonday.getTime());
    expect(decideNearbyAlert(jester, centralNoonMonday, sent)).toEqual({
      kind: 'skip',
      reason: 'already_sent',
    });
    expect(decideNearbyAlert(jester, centralThreePmMonday, sent).kind).toBe('skip');
    expect(decideNearbyAlert(jester, new Date('2026-12-01T18:00:00Z'), sent).kind).toBe('notify');
  });
});

describe('recordSent', () => {
  it('drops entries older than two days', () => {
    const day = 24 * 60 * 60 * 1000;
    expect(recordSent({ old: 0, recent: 2 * day }, 'new', 3 * day)).toEqual({
      recent: 2 * day,
      new: 3 * day,
    });
  });
});

describe('parseNearbyRoute', () => {
  it('reads the halls back out of the link', () => {
    expect(parseNearbyRoute('J2 Dining|JCL Dining')).toEqual(['J2 Dining', 'JCL Dining']);
    expect(parseNearbyRoute(undefined)).toEqual([]);
  });
});

describe('nearbyAlertsView', () => {
  it('is off until turned on', () => {
    expect(nearbyAlertsView(false, 'granted', 'granted')).toEqual({ kind: 'off' });
  });

  it('waits for permission checks before showing a problem', () => {
    expect(nearbyAlertsView(true, 'checking', 'granted')).toEqual({ kind: 'checking' });
  });

  it('asks for Always location, then notifications', () => {
    expect(nearbyAlertsView(true, 'denied', 'denied')).toEqual({ kind: 'needs_location' });
    expect(nearbyAlertsView(true, 'granted', 'undetermined')).toEqual({
      kind: 'needs_notifications',
    });
    expect(nearbyAlertsView(true, 'granted', 'granted')).toEqual({ kind: 'on' });
  });
});

describe('nearbyPickerView', () => {
  const locations = [{ name: 'JCL Dining' }, { name: 'J2 Dining' }, { name: 'Kins Dining' }];

  it('loads before the cache is read', () => {
    expect(nearbyPickerView(undefined, ['J2 Dining'])).toEqual({ kind: 'loading' });
  });

  it('keeps the order from the notification', () => {
    expect(nearbyPickerView(locations, ['J2 Dining', 'JCL Dining'])).toEqual({
      kind: 'ready',
      halls: [{ name: 'J2 Dining' }, { name: 'JCL Dining' }],
    });
  });

  it('is missing when none of the halls exist anymore', () => {
    expect(nearbyPickerView(locations, ['Old Hall'])).toEqual({ kind: 'missing' });
    expect(nearbyPickerView([], ['J2 Dining'])).toEqual({ kind: 'missing' });
  });
});

describe('arrivals', () => {
  const zone = 'J2 Dining+JCL Dining';
  const hour = 60 * 60 * 1000;
  const mondayNoon = Date.parse('2026-11-30T18:00:00Z');

  it('treats the first entry as an arrival', () => {
    expect(recordEnter(EMPTY_HISTORY, zone, mondayNoon).gate).toEqual({ kind: 'arrival' });
  });

  it('ignores stepping out and back in within two hours', () => {
    const away = recordExit(recordEnter(EMPTY_HISTORY, zone, mondayNoon).history, zone, mondayNoon);
    expect(recordEnter(away, zone, mondayNoon + hour).gate).toEqual({
      kind: 'skip',
      reason: 'recently_here',
    });
    expect(recordEnter(away, zone, mondayNoon + AWAY_BEFORE_ARRIVAL_MS).gate).toEqual({
      kind: 'arrival',
    });
  });

  it('never notifies for the hall someone sleeps next to', () => {
    const sundayEvening = Date.parse('2026-11-30T02:00:00Z');
    const mondayMorning = Date.parse('2026-11-30T15:00:00Z');
    const home = recordExit(
      recordEnter(EMPTY_HISTORY, zone, sundayEvening).history,
      zone,
      mondayMorning,
    );
    expect(recordEnter(home, zone, mondayMorning + 6 * hour).gate).toEqual({
      kind: 'skip',
      reason: 'home',
    });
    expect(recordEnter(home, zone, mondayMorning + 15 * 24 * hour).gate).toEqual({
      kind: 'arrival',
    });
  });

  it('does not count a daytime visit as home', () => {
    const visit = recordExit(
      recordEnter(EMPTY_HISTORY, zone, mondayNoon).history,
      zone,
      mondayNoon + hour,
    );
    expect(recordEnter(visit, zone, mondayNoon + 5 * hour).gate).toEqual({ kind: 'arrival' });
  });

  it('treats the state iOS reports when monitoring starts as a baseline, not a visit', () => {
    const started = startBaseline(EMPTY_HISTORY, [zone, 'Kins Dining'], mondayNoon);
    const outside = recordExit(started, zone, mondayNoon + 1000);
    expect(outside.zones[zone]?.lastExitAt).toBeNull();
    expect(recordEnter(outside, zone, mondayNoon + 40 * 1000).gate).toEqual({ kind: 'arrival' });

    const inside = recordEnter(started, 'Kins Dining', mondayNoon + 1000);
    expect(inside.gate).toEqual({ kind: 'skip', reason: 'baseline' });
    expect(inside.history.zones['Kins Dining']?.insideSince).toBe(mondayNoon + 1000);
  });

  it('stops treating events as a baseline after a few seconds', () => {
    const started = startBaseline(EMPTY_HISTORY, [zone], mondayNoon);
    expect(recordEnter(started, zone, mondayNoon + BASELINE_MS).gate).toEqual({ kind: 'arrival' });
  });

  it('ignores the repeated state iOS reports on every launch', () => {
    const inside = recordEnter(EMPTY_HISTORY, zone, mondayNoon).history;
    const relaunched = recordEnter(inside, zone, mondayNoon + hour);
    expect(relaunched.gate).toEqual({ kind: 'skip', reason: 'already_inside' });
    expect(relaunched.history.zones[zone]?.insideSince).toBe(mondayNoon);
    expect(recordExit(EMPTY_HISTORY, zone, mondayNoon)).toEqual(EMPTY_HISTORY);
  });

  it('stays quiet for a muted hall', () => {
    expect(recordEnter(muteZone(EMPTY_HISTORY, zone), zone, mondayNoon).gate).toEqual({
      kind: 'skip',
      reason: 'muted',
    });
  });
});

describe('spansOvernight', () => {
  it('counts a stay through the early morning in Central time', () => {
    expect(
      spansOvernight(Date.parse('2026-11-30T07:00:00Z'), Date.parse('2026-11-30T10:00:00Z')),
    ).toBe(true);
    expect(
      spansOvernight(Date.parse('2026-11-30T15:00:00Z'), Date.parse('2026-11-30T23:00:00Z')),
    ).toBe(false);
  });
});

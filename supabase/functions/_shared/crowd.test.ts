import { assertEquals } from 'jsr:@std/assert@1';
import { BACKFILL_MS, CHUNK_MS, crowdQuery, syncWindows, toActivityRows } from './crowd.ts';

const NOW = Date.parse('2026-12-08T21:40:00-06:00');
const NEXT_BUCKET = Date.parse('2026-12-09T03:45:00Z');

Deno.test('syncWindows backfills 28 days in 3-day chunks when nothing is stored', () => {
  const windows = syncWindows(null, NOW);
  assertEquals(windows.at(-1)?.end, NEXT_BUCKET);
  assertEquals(windows[0].start, Date.parse('2026-11-11T03:30:00Z'));
  assertEquals(windows.length, Math.ceil((NEXT_BUCKET - windows[0].start) / CHUNK_MS));
  for (const window of windows) assertEquals(window.end - window.start <= CHUNK_MS, true);
});

Deno.test('syncWindows reaches back an hour before the newest stored bucket', () => {
  assertEquals(syncWindows('2026-12-09T03:15:00+00:00', NOW), [
    { start: Date.parse('2026-12-09T02:15:00Z'), end: NEXT_BUCKET },
  ]);
});

Deno.test('syncWindows never reaches back further than the backfill', () => {
  const windows = syncWindows('2026-10-01T00:00:00Z', NOW);
  assertEquals(windows[0].start, NEXT_BUCKET - BACKFILL_MS);
});

Deno.test('crowdQuery counts sessions per place and 15-minute bucket in the window', () => {
  const query = crowdQuery({ start: Date.parse('2026-12-09T02:15:00Z'), end: NEXT_BUCKET });
  assertEquals(query.values, { start: '2026-12-09 02:15:00', end: '2026-12-09 03:45:00' });
  assertEquals(query.query.includes('interval 15 minute'), true);
  assertEquals(query.query.includes('properties.location is null'), true);
});

Deno.test('toActivityRows maps place names to ids and skips unknown rows', () => {
  const places = [
    { id: 'j2', name: 'J2 Dining' },
    { id: 'kins', name: 'Kins Dining' },
    { id: 'none', name: null },
  ];
  const body = {
    results: [
      ['J2 Dining', '2026-12-09T03:00:00Z', 12],
      ['Kins Dining', '2026-12-09T03:00:00Z', '4'],
      ['Nowhere', '2026-12-09T03:00:00Z', 9],
      ['J2 Dining', 'not a time', 3],
    ],
  };
  assertEquals(toActivityRows(body, places), [
    { location_id: 'j2', bucket: '2026-12-09T03:00:00Z', sessions: 12 },
    { location_id: 'kins', bucket: '2026-12-09T03:00:00Z', sessions: 4 },
  ]);
  assertEquals(toActivityRows({ detail: 'nope' }, places), null);
});

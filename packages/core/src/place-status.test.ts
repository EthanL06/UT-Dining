import { describe, expect, it } from 'vitest';

import type { ServiceHours } from './hours.ts';
import { formatClock, placeStatus, placeStatusText } from './place-status.ts';

const day = { isClosed: false, timeRanges: [{ open: 700, close: 2100 }] };
const closed = { isClosed: true, timeRanges: [] };
const hours: ServiceHours = {
  sunday: closed,
  monday: day,
  tuesday: day,
  wednesday: day,
  thursday: day,
  friday: day,
  saturday: closed,
};
const place = { regular_service_hours: hours, force_close: false };

describe('formatClock', () => {
  it('keeps leading zeros', () => {
    expect(formatClock(900)).toBe('09:00 AM');
    expect(formatClock(2100)).toBe('09:00 PM');
    expect(formatClock(0)).toBe('12:00 AM');
    expect(formatClock(2359)).toBe('11:59 PM');
  });
});

describe('placeStatus', () => {
  it('is open until the end of the current range', () => {
    const status = placeStatus(place, { date: '2026-12-02', day: 'tuesday', time: 1200 });
    expect(status).toEqual({ kind: 'open', until: 2100 });
    expect(placeStatusText(status)).toEqual({ label: 'Open', detail: 'until 09:00 PM' });
  });

  it('closes after midnight when the hours run into the next day', () => {
    const lateNight = {
      isClosed: false,
      timeRanges: [
        { open: 0, close: 400 },
        { open: 1000, close: 2359 },
      ],
    };
    const overnight = {
      force_close: false,
      regular_service_hours: { friday: lateNight, saturday: lateNight },
    };
    const evening = placeStatus(overnight, { date: '2026-12-04', day: 'friday', time: 2051 });
    expect(evening).toEqual({ kind: 'open', until: 400 });
    expect(placeStatusText(evening)).toEqual({ label: 'Open', detail: 'until 04:00 AM' });
    expect(placeStatus(overnight, { date: '2026-12-05', day: 'saturday', time: 200 })).toEqual({
      kind: 'open',
      until: 400,
    });
  });

  it('closes at midnight when the next day does not carry over', () => {
    const lateNight = { isClosed: false, timeRanges: [{ open: 1000, close: 2359 }] };
    const status = placeStatus(
      { force_close: false, regular_service_hours: { friday: lateNight } },
      { date: '2026-12-04', day: 'friday', time: 2051 },
    );
    expect(status).toEqual({ kind: 'open', until: 2359 });
  });

  it('opens later today or tomorrow', () => {
    expect(placeStatus(place, { date: '2026-12-02', day: 'tuesday', time: 600 })).toEqual({
      kind: 'opens-today',
      at: 700,
    });
    const late = placeStatus(place, { date: '2026-12-02', day: 'tuesday', time: 2200 });
    expect(placeStatusText(late)).toEqual({
      label: 'Closed',
      detail: 'opens tomorrow at 07:00 AM',
    });
  });

  it('is closed today when nothing opens until after tomorrow', () => {
    expect(placeStatus(place, { date: '2026-12-05', day: 'saturday', time: 1200 })).toEqual({
      kind: 'closed-today',
    });
  });

  it('is temporarily closed when forced closed', () => {
    expect(
      placeStatus(
        { ...place, force_close: true },
        { date: '2026-12-02', day: 'tuesday', time: 1200 },
      ),
    ).toEqual({ kind: 'temporarily-closed' });
  });
});

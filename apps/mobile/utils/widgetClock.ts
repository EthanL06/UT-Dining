import { addDaysToDateKey, toCentralTime, WEEKDAYS } from '@ut-dining/core';

export const MINUTE_MS = 60_000;
export const DAY_MINUTES = 1440;
export const DAY_MS = DAY_MINUTES * MINUTE_MS;

export const WIDGET_PLACE_LIMIT = 8;
export const WIDGET_DISH_LIMIT = 6;
export const WIDGET_FAVORITE_LIMIT = 6;
export const WIDGET_CLOSING_SOON_MINUTES = 30;
export const WIDGET_STEP_MS = 5 * MINUTE_MS;
export const WIDGET_REFRESH_MS = 30 * MINUTE_MS;
export const WIDGET_HORIZON_MS = 12 * 60 * MINUTE_MS;

export interface OffsetSegment {
  start: number;
  end: number;
  offsetMs: number;
}

export interface ClockWindow {
  segments: OffsetSegment[];
  baseDayNum: number;
  dates: string[];
  weekdays: number[];
  windowDayCount: number;
}

export interface CentralTick {
  dateIdx: number;
  tomorrowIdx: number;
  date: string;
  dayIndex: number;
  minutes: number;
}

export const placeLink = (scheme: string, place: { name: string; hasMenus: boolean }) =>
  `${scheme}://${place.hasMenus ? 'location' : 'location_generic'}/${encodeURIComponent(place.name)}`;

const centralOffsetAt = (ms: number) => {
  const { date, day, time } = toCentralTime(new Date(ms));
  const year = Number(date.slice(0, 4));
  const month = Number(date.slice(5, 7));
  const dayOfMonth = Number(date.slice(8, 10));
  const localEpoch = Date.UTC(year, month - 1, dayOfMonth, Math.floor(time / 100), time % 100);
  const flooredUtc = Math.floor(ms / MINUTE_MS) * MINUTE_MS;
  return { offsetMs: localEpoch - flooredUtc, date, dayIndex: WEEKDAYS.indexOf(day) };
};

export const createClockWindow = (start: number, end: number): ClockWindow => {
  const spanEnd = end + DAY_MS;
  const first = centralOffsetAt(start);
  const last = centralOffsetAt(spanEnd);
  let segments: OffsetSegment[];
  if (first.offsetMs === last.offsetMs) {
    segments = [{ start, end: spanEnd, offsetMs: first.offsetMs }];
  } else {
    let lo = Math.floor(start / MINUTE_MS);
    let hi = Math.floor(spanEnd / MINUTE_MS);
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (centralOffsetAt(mid * MINUTE_MS).offsetMs === first.offsetMs) lo = mid + 1;
      else hi = mid;
    }
    const split = lo * MINUTE_MS;
    segments = [
      { start, end: split - 1, offsetMs: first.offsetMs },
      { start: split, end: spanEnd, offsetMs: last.offsetMs },
    ];
  }

  const baseDayNum = Math.floor((start + first.offsetMs) / DAY_MS);
  const endSeg = segments.length === 1 || end <= segments[0].end ? segments[0] : segments[1];
  const windowEndDayNum = Math.floor((end + endSeg.offsetMs) / DAY_MS);
  const spanEndDayNum = Math.floor((spanEnd + last.offsetMs) / DAY_MS);
  const totalDays = spanEndDayNum - baseDayNum + 1;
  const dates: string[] = new Array(totalDays);
  const weekdays: number[] = new Array(totalDays);
  dates[0] = first.date;
  weekdays[0] = first.dayIndex;
  for (let i = 1; i < totalDays; i++) {
    dates[i] = addDaysToDateKey(first.date, i);
    weekdays[i] = (first.dayIndex + i) % 7;
  }
  return {
    segments,
    baseDayNum,
    dates,
    weekdays,
    windowDayCount: windowEndDayNum - baseDayNum + 1,
  };
};

export const readCentralTick = (window: ClockWindow, ms: number): CentralTick => {
  const segments = window.segments;
  const seg = segments.length === 1 || ms <= segments[0].end ? segments[0] : segments[1];
  const localMin = Math.floor((ms + seg.offsetMs) / MINUTE_MS);
  const dayNum = Math.floor(localMin / DAY_MINUTES);
  const dateIdx = dayNum - window.baseDayNum;

  const tomorrowMs = ms + DAY_MS;
  const tSeg = segments.length === 1 || tomorrowMs <= segments[0].end ? segments[0] : segments[1];
  const tomorrowIdx = Math.floor((tomorrowMs + tSeg.offsetMs) / DAY_MS) - window.baseDayNum;

  return {
    dateIdx,
    tomorrowIdx,
    date: window.dates[dateIdx],
    dayIndex: window.weekdays[dateIdx],
    minutes: localMin - dayNum * DAY_MINUTES,
  };
};

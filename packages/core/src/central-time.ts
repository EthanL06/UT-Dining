import { type Hhmm, WEEKDAYS, type Weekday } from './hours.ts';

export const CENTRAL_TIME_ZONE = 'America/Chicago';

export interface ZonedNow {
  date: string;
  day: Weekday;
  time: Hhmm;
}

const MINUTE_MS = 60_000;
const DAY_MS = 86_400_000;
const WINDOW_HALF_MS = 14 * DAY_MS;
const MAX_OFFSET_SEGMENTS = 16;
const MAX_DATE_KEY_RESULTS = 512;

const formatter = new Intl.DateTimeFormat('en-US', {
  timeZone: CENTRAL_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  weekday: 'long',
});

const pad2 = (n: number) => (n < 10 ? `0${n}` : `${n}`);

const pad4 = (n: number) =>
  n >= 1000 ? `${n}` : n >= 100 ? `0${n}` : n >= 10 ? `00${n}` : `000${n}`;

const toCentralViaIntl = (instant: Date): ZonedNow => {
  let year = '';
  let month = '';
  let day = '';
  let hour = 0;
  let minute = 0;
  let weekday = '';
  for (const part of formatter.formatToParts(instant)) {
    switch (part.type) {
      case 'year':
        year = part.value;
        break;
      case 'month':
        month = part.value;
        break;
      case 'day':
        day = part.value;
        break;
      case 'hour':
        hour = Number(part.value);
        break;
      case 'minute':
        minute = Number(part.value);
        break;
      case 'weekday':
        weekday = part.value.toLowerCase();
        break;
    }
  }
  return {
    date: `${year}-${month}-${day}`,
    day: weekday as Weekday,
    time: hour * 100 + minute,
  };
};

interface OffsetSegment {
  startMs: number;
  endMs: number;
  offsetMs: number;
}

const offsetSegments: OffsetSegment[] = [];

const intlOffsetMs = (ms: number): number => {
  const { date, time } = toCentralViaIntl(new Date(ms));
  const year = Number(date.slice(0, 4));
  const month = Number(date.slice(5, 7));
  const day = Number(date.slice(8, 10));
  const localEpoch = Date.UTC(year, month - 1, day, Math.floor(time / 100), time % 100);
  const flooredUtc = Math.floor(ms / MINUTE_MS) * MINUTE_MS;
  return localEpoch - flooredUtc;
};

const pushSegment = (segment: OffsetSegment) => {
  if (offsetSegments.length >= MAX_OFFSET_SEGMENTS) {
    offsetSegments.shift();
  }
  offsetSegments.push(segment);
};

const findTransitionMs = (startMs: number, endMs: number, startOffset: number): number => {
  let lo = Math.floor(startMs / MINUTE_MS);
  let hi = Math.floor(endMs / MINUTE_MS);
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (intlOffsetMs(mid * MINUTE_MS) === startOffset) {
      lo = mid + 1;
    } else {
      hi = mid;
    }
  }
  return lo * MINUTE_MS;
};

const resolveOffsetMs = (ms: number): number => {
  for (let i = offsetSegments.length - 1; i >= 0; i -= 1) {
    const seg = offsetSegments[i];
    if (ms >= seg.startMs && ms < seg.endMs) return seg.offsetMs;
  }

  const startMs = ms - WINDOW_HALF_MS;
  const endMs = ms + WINDOW_HALF_MS;
  const offsetHere = intlOffsetMs(ms);
  const offsetBefore = intlOffsetMs(startMs);
  const offsetAfter = intlOffsetMs(endMs);

  if (offsetBefore === offsetHere && offsetAfter === offsetHere) {
    pushSegment({ startMs, endMs, offsetMs: offsetHere });
    return offsetHere;
  }

  const leftStart =
    offsetBefore === offsetHere ? startMs : findTransitionMs(startMs, ms, offsetBefore);
  const rightEnd = offsetAfter === offsetHere ? endMs : findTransitionMs(ms, endMs, offsetHere);

  if (offsetBefore !== offsetHere) {
    pushSegment({ startMs, endMs: leftStart, offsetMs: offsetBefore });
  }
  pushSegment({ startMs: leftStart, endMs: rightEnd, offsetMs: offsetHere });
  if (offsetAfter !== offsetHere) {
    pushSegment({ startMs: rightEnd, endMs, offsetMs: offsetAfter });
  }
  return offsetHere;
};

let cachedDayNum = Number.NaN;
let cachedDateStr = '';
let cachedWeekday: Weekday = 'thursday';

const civilFromDays = (daysSinceEpoch: number) => {
  const z = daysSinceEpoch + 719468;
  const era = Math.floor((z >= 0 ? z : z - 146096) / 146097);
  const doe = z - era * 146097;
  const yoe = Math.floor(
    (doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365,
  );
  const y = yoe + era * 400;
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const d = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const m = mp + (mp < 10 ? 3 : -9);
  const year = y + (m <= 2 ? 1 : 0);
  return `${pad4(year)}-${pad2(m)}-${pad2(d)}`;
};

export const toCentralTime = (instant: Date = new Date()): ZonedNow => {
  const ms = instant.getTime();
  if (!Number.isFinite(ms)) return toCentralViaIntl(instant);
  const offsetMs = resolveOffsetMs(ms);
  const localMin = Math.floor((ms + offsetMs) / MINUTE_MS);
  const dayNum = Math.floor(localMin / 1440);
  const minuteOfDay = localMin - dayNum * 1440;
  if (dayNum !== cachedDayNum) {
    cachedDayNum = dayNum;
    cachedDateStr = civilFromDays(dayNum);
    cachedWeekday = WEEKDAYS[(((dayNum + 4) % 7) + 7) % 7];
  }
  return {
    date: cachedDateStr,
    day: cachedWeekday,
    time: Math.floor(minuteOfDay / 60) * 100 + (minuteOfDay % 60),
  };
};

const optionKeyCache = new WeakMap<Intl.DateTimeFormatOptions, string>();
const keyForOptions = (options: Intl.DateTimeFormatOptions): string => {
  let key = optionKeyCache.get(options);
  if (key === undefined) {
    key = JSON.stringify(options);
    optionKeyCache.set(options, key);
  }
  return key;
};

const centralFormatters = new Map<string, Intl.DateTimeFormat>();

const getCentralFormatter = (options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat => {
  const cacheKey = keyForOptions(options);
  let cached = centralFormatters.get(cacheKey);
  if (!cached) {
    cached = new Intl.DateTimeFormat('en-US', { ...options, timeZone: CENTRAL_TIME_ZONE });
    centralFormatters.set(cacheKey, cached);
  }
  return cached;
};

const DEFAULT_FORMAT_OPTIONS: Intl.DateTimeFormatOptions = {
  dateStyle: 'medium',
  timeStyle: 'short',
};

export const formatCentral = (
  instant: Date | string | number,
  options: Intl.DateTimeFormatOptions = DEFAULT_FORMAT_OPTIONS,
): string => {
  const date = new Date(instant);
  return Number.isNaN(date.getTime()) ? 'Invalid Date' : getCentralFormatter(options).format(date);
};

const dateKeyResultCache = new Map<string, string>();

export const formatCentralDateKey = (
  dateKey: string,
  options: Intl.DateTimeFormatOptions,
): string => {
  const optKey = keyForOptions(options);
  const resultKey = `${dateKey}|${optKey}`;
  const hit = dateKeyResultCache.get(resultKey);
  if (hit !== undefined) return hit;

  let cached = centralFormatters.get(optKey);
  if (!cached) {
    cached = new Intl.DateTimeFormat('en-US', { ...options, timeZone: CENTRAL_TIME_ZONE });
    centralFormatters.set(optKey, cached);
  }
  const formatted = cached.format(new Date(`${dateKey}T12:00:00Z`));
  if (dateKeyResultCache.size >= MAX_DATE_KEY_RESULTS) {
    dateKeyResultCache.clear();
  }
  dateKeyResultCache.set(resultKey, formatted);
  return formatted;
};

const daysFromCivil = (dateKey: string): number => {
  const y = Number(dateKey.slice(0, 4));
  const m = Number(dateKey.slice(5, 7));
  const d = Number(dateKey.slice(8, 10));
  const yr = m <= 2 ? y - 1 : y;
  const era = Math.floor((yr >= 0 ? yr : yr - 399) / 400);
  const yoe = yr - era * 400;
  const doy = Math.floor((153 * (m + (m > 2 ? -3 : 9)) + 2) / 5) + d - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe - 719468;
};

export const daysBetweenDateKeys = (from: string, to: string): number =>
  daysFromCivil(to) - daysFromCivil(from);

export const addDaysToDateKey = (dateKey: string, days: number): string =>
  civilFromDays(daysFromCivil(dateKey) + days);

const wallClockAsUtc = (date: string, time: Hhmm): number =>
  daysFromCivil(date) * DAY_MS + Math.floor(time / 100) * 3_600_000 + (time % 100) * MINUTE_MS;

export const centralDateTimeToInstant = (date: string, time: Hhmm): Date => {
  const wanted = wallClockAsUtc(date, time);
  const guess = wanted - resolveOffsetMs(wanted + 6 * 3_600_000);
  const first = toCentralTime(new Date(guess));
  const diff = wanted - wallClockAsUtc(first.date, first.time);
  return new Date(diff === 0 ? guess : guess + diff);
};

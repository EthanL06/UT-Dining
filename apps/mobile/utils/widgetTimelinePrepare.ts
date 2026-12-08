import { formatHhmm, isTimeRange, toMinutes, WEEKDAYS } from '@ut-dining/core';
import {
  type ClockWindow,
  DAY_MS,
  MINUTE_MS,
  placeLink,
  WIDGET_CLOSING_SOON_MINUTES,
  WIDGET_DISH_LIMIT,
  WIDGET_STEP_MS,
} from './widgetClock';
import type { WidgetInput, WidgetPlaceInput } from './widgetTimeline';

export interface PreparedRange {
  open: number;
  close: number;
  openMin: number;
  closeMin: number;
  span: number;
  openText: string | null;
  closeText: string | null;
}

export interface PreparedDay {
  ranges: PreparedRange[];
  opens: PreparedRange[];
  serves: boolean;
  tomorrowOpen: boolean | null;
}

export interface PreparedMeal {
  name: string;
  lower: string;
  startMin: number;
  endMin: number;
  span: number;
  startText: string;
  untilText: string;
  atText: string;
  tomorrowAtText: string;
}

export interface PreparedPlace {
  index: number;
  raw: WidgetPlaceInput;
  name: string;
  label: string;
  link: string | null;
  forceClose: boolean;
  isHall: boolean;
  days: PreparedDay[];
  meals: PreparedMeal[];
  dishesByDate: (string[] | undefined)[][];
}

export interface PreparedFavorite {
  dish: string;
  hall: string;
  place: PreparedPlace;
  hasMeal: boolean;
  startMin: number;
  endMin: number;
  startText: string;
}

export interface PreparedTimeline {
  scheme: string;
  places: PreparedPlace[];
  halls: PreparedPlace[];
  favoritesByDateIdx: PreparedFavorite[][];
  homeLink: string;
  favoritesLink: string;
}

const parseDayRanges = (hours: WidgetPlaceInput['hours'], dayIndex: number): PreparedRange[] => {
  const schedule = hours?.[WEEKDAYS[dayIndex]];
  if (!schedule || schedule.isClosed || !Array.isArray(schedule.timeRanges)) return [];
  const raw = schedule.timeRanges;
  const out: PreparedRange[] = [];
  for (const r of raw) {
    if (!isTimeRange(r)) continue;
    const openMin = toMinutes(r.open);
    const closeMin = toMinutes(r.close);
    out.push({
      open: r.open,
      close: r.close,
      openMin,
      closeMin,
      span: Math.max(1, closeMin - openMin),
      openText: null,
      closeText: null,
    });
  }
  return out;
};

export const prepareTimeline = (input: WidgetInput, window: ClockWindow): PreparedTimeline => {
  const dayCount = window.windowDayCount;
  const totalDates = window.dates.length;
  const places: PreparedPlace[] = new Array(input.places.length);
  const halls: PreparedPlace[] = [];
  const placeByName = new Map<string, PreparedPlace>();

  for (let i = 0; i < input.places.length; i++) {
    const raw = input.places[i];
    const isHall = raw.isDiningHall && raw.hasMenus;
    const days: PreparedDay[] = new Array(dayCount);
    for (let d = 0; d < dayCount; d++) {
      const ranges = parseDayRanges(raw.hours, window.weekdays[d]);
      days[d] = {
        ranges,
        opens: ranges.length > 1 ? [...ranges].sort((a, b) => a.openMin - b.openMin) : ranges,
        serves: !raw.hasMenus || raw.menuDates.includes(window.dates[d]),
        tomorrowOpen: null,
      };
    }

    const meals: PreparedMeal[] =
      raw.mealTimes.length > 0
        ? [...raw.mealTimes]
            .sort((a, b) => toMinutes(a.start_time) - toMinutes(b.start_time))
            .map((meal) => {
              const startMin = toMinutes(meal.start_time);
              const endMin = toMinutes(meal.end_time);
              const startText = formatHhmm(meal.start_time);
              return {
                name: meal.name,
                lower: meal.name.trim().toLowerCase(),
                startMin,
                endMin,
                span: Math.max(1, endMin - startMin),
                startText,
                untilText: `Until ${formatHhmm(meal.end_time)}`,
                atText: `At ${startText}`,
                tomorrowAtText: `Tomorrow at ${startText}`,
              };
            })
        : [];

    const dishesByDate: (string[] | undefined)[][] = isHall
      ? Array.from({ length: totalDates }, () => new Array(meals.length))
      : [];

    const prepared: PreparedPlace = {
      index: i,
      raw,
      name: raw.name,
      label: raw.label,
      link: isHall ? placeLink(input.scheme, raw) : null,
      forceClose: raw.forceClose,
      isHall,
      days,
      meals,
      dishesByDate,
    };
    places[i] = prepared;
    if (isHall) halls.push(prepared);
    if (!placeByName.has(raw.name)) placeByName.set(raw.name, prepared);
  }

  for (const menu of input.menus) {
    const dIdx = window.dates.indexOf(menu.date);
    if (dIdx === -1) continue;
    const place = placeByName.get(menu.location);
    if (!place?.isHall) continue;
    const lower = menu.meal.trim().toLowerCase();
    for (let m = 0; m < place.meals.length; m++) {
      if (place.meals[m].lower === lower) {
        if (place.dishesByDate[dIdx][m] === undefined) {
          place.dishesByDate[dIdx][m] = menu.dishes.slice(0, WIDGET_DISH_LIMIT);
        }
        break;
      }
    }
  }

  const favoritesByDateIdx: PreparedFavorite[][] = Array.from({ length: dayCount }, () => []);
  for (const fav of input.favorites) {
    const dIdx = window.dates.indexOf(fav.date);
    if (dIdx === -1 || dIdx >= dayCount) continue;
    const place = placeByName.get(fav.location);
    if (!place) continue;
    let matched: PreparedMeal | undefined;
    if (place.meals.length > 0) {
      const lower = fav.meal.trim().toLowerCase();
      for (const rawMeal of place.raw.mealTimes) {
        if (rawMeal.name.trim().toLowerCase() === lower) {
          matched = place.meals.find((pm) => pm.name === rawMeal.name);
          break;
        }
      }
    }
    favoritesByDateIdx[dIdx].push({
      dish: fav.dish,
      hall: place.label,
      place,
      hasMeal: matched !== undefined,
      startMin: matched ? matched.startMin : 0,
      endMin: matched ? matched.endMin : 0,
      startText: matched ? matched.startText : '',
    });
  }
  for (let d = 0; d < dayCount; d++) {
    if (favoritesByDateIdx[d].length > 1) {
      favoritesByDateIdx[d].sort((a, b) => a.startMin - b.startMin);
    }
  }

  return {
    scheme: input.scheme,
    places,
    halls,
    favoritesByDateIdx,
    homeLink: `${input.scheme}://`,
    favoritesLink: `${input.scheme}://favorites`,
  };
};

export const collectEventTicks = (
  prepared: PreparedTimeline,
  window: ClockWindow,
  firstGrid: number,
  end: number,
): number[] => {
  const ticks: number[] = [];
  const addInstant = (ms: number) => {
    const grid = Math.ceil(ms / WIDGET_STEP_MS) * WIDGET_STEP_MS;
    if (grid >= firstGrid && grid <= end) ticks.push(grid);
  };

  for (let s = 0; s < window.segments.length; s++) {
    const seg = window.segments[s];
    if (s > 0) {
      addInstant(seg.start);
      addInstant(seg.start - DAY_MS);
    }
    const segEnd = Math.min(seg.end, end);
    if (seg.start <= segEnd) {
      const startDay = Math.floor((seg.start + seg.offsetMs) / DAY_MS);
      const endDay = Math.floor((segEnd + seg.offsetMs) / DAY_MS);
      for (let dayNum = startDay; dayNum <= endDay; dayNum++) {
        const dIdx = dayNum - window.baseDayNum;
        const dayStartMs = dayNum * DAY_MS - seg.offsetMs;
        const addWallMinute = (minute: number) => {
          const ms = dayStartMs + minute * MINUTE_MS;
          if (ms >= seg.start && ms <= segEnd) addInstant(ms);
        };
        addWallMinute(0);
        for (const place of prepared.places) {
          for (const range of place.days[dIdx].ranges) {
            addWallMinute(range.openMin);
            addWallMinute(range.closeMin);
            if (range.closeMin > WIDGET_CLOSING_SOON_MINUTES) {
              addWallMinute(range.closeMin - WIDGET_CLOSING_SOON_MINUTES);
            }
          }
          if (place.isHall) {
            for (const meal of place.meals) {
              addWallMinute(meal.startMin);
              addWallMinute(meal.endMin);
            }
          }
        }
        for (const fav of prepared.favoritesByDateIdx[dIdx]) {
          if (!fav.hasMeal) continue;
          addWallMinute(fav.startMin);
          addWallMinute(fav.endMin);
        }
      }
    }

    const tomorrowStart = Math.max(seg.start, window.segments[0].start + DAY_MS);
    const tomorrowEnd = Math.min(seg.end, end + DAY_MS);
    if (tomorrowStart <= tomorrowEnd) {
      const startDay = Math.floor((tomorrowStart + seg.offsetMs) / DAY_MS);
      const endDay = Math.floor((tomorrowEnd + seg.offsetMs) / DAY_MS);
      for (let dayNum = startDay; dayNum <= endDay; dayNum++) {
        const ms = dayNum * DAY_MS - seg.offsetMs;
        if (ms >= tomorrowStart && ms <= tomorrowEnd) addInstant(ms - DAY_MS);
      }
    }
  }

  ticks.sort((a, b) => a - b);
  return ticks;
};

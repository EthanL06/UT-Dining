import { WEEKDAYS, type Weekday } from '@ut-dining/core';
import { load } from 'cheerio';
import { parseGooglePlaceHours } from './google-places.ts';
import { parseDaySpec } from './pages.ts';
import { END_OF_DAY, parseRange, parseRanges } from './time.ts';
import type { WeekRanges } from './uhd-hours.ts';

export type VendorKind =
  | 'lucky-lab'
  | 'os-cafe'
  | 'att-hotel'
  | 'wendys'
  | 'recsports'
  | 'open-sentence'
  | 'google-places';

export interface VendorPage {
  kind: VendorKind;
  url: string;
  building?: string;
  section?: string;
  openOnBreaks?: boolean;
}

export const LUCKY_LAB_URL = 'https://luckylabcoffee.com/locations';
export const ATT_HOTEL_URL = 'https://meetattexas.com/hotel/restaurants';
export const RECSPORTS_VENDORS_URL = 'https://www.utrecsports.org/services/facility-vendors';

const emptyWeek = () =>
  Object.fromEntries(WEEKDAYS.map((day) => [day, []])) as unknown as WeekRanges;

const textLines = (html: string, selector: string) => {
  const $ = load(html.replace(/<br\s*\/?>/gi, '\n'));
  return $(selector)
    .toArray()
    .flatMap((element) => $(element).text().split('\n'))
    .map((line) => line.replace(/\s+/g, ' ').replace(/‍/g, '').trim())
    .filter(Boolean);
};

const addDays = (week: WeekRanges, daysText: string, rangeText: string) => {
  const days = parseDaySpec(daysText);
  const range = parseRange(rangeText);
  if (!days || !range) return false;
  for (const day of days) week[day] = [...week[day], range];
  return true;
};

export const parseLuckyLabHours = (
  html: string,
  building: string,
): { week: WeekRanges } | { error: string } => {
  const $ = load(html);
  const heading = $('h4')
    .filter((_, h4) => $(h4).text().includes(`(${building})`))
    .first();
  if (heading.length === 0) return { error: `No ${building} location on the page` };
  const week = emptyWeek();
  let rows = 0;
  for (const days of heading.parent().find('.location-hours-heading').toArray()) {
    const daysText = $(days).text().trim();
    const rangeText = $(days)
      .next()
      .text()
      .replace(/\u200d/g, '')
      .trim();
    if (!addDays(week, daysText, rangeText)) {
      return { error: `Unreadable hours "${daysText} ${rangeText}" for ${building}` };
    }
    rows++;
  }
  if (rows === 0) return { error: `No hours listed for ${building}` };
  return { week };
};

const OS_HOURS_LINE = /^([a-z][a-z ,&-]*?)\s*:?\s+(\d{1,2}(?::\d{2})?\s*[ap]\.?m.*)$/i;

export const parseOsCafeHours = (html: string): { week: WeekRanges } | { error: string } => {
  const lines = textLines(html, 'p');
  const start = lines.findIndex((line) => /hours of operation/i.test(line));
  if (start === -1) return { error: 'No hours on the page' };
  const week = emptyWeek();
  let rows = 0;
  for (const line of lines.slice(start + 1)) {
    const match = line.match(OS_HOURS_LINE);
    if (!match || !addDays(week, match[1], match[2])) break;
    rows++;
  }
  if (rows === 0) return { error: 'No weekly hours under Hours of Operation' };
  return { week };
};

type VendorResult = { week: WeekRanges } | { error: string };

const sortWeek = (week: WeekRanges): VendorResult => {
  for (const day of WEEKDAYS) week[day] = [...week[day]].sort((a, b) => a.open - b.open);
  return { week };
};

const ATT_HOURS_LINE =
  /^([a-z][a-z ,&-]*?)\s*:\s*(\d{1,2}(?::\d{2})?\s*(?:[ap]\.?\s?m\.?)?\s*[-–—].*[ap]\.?\s?m\.?)$/i;

export const parseAttHotelHours = (html: string, logo: string): VendorResult => {
  const $ = load(html);
  const block = $(`img[src*="/logos/${logo}"]`).first().closest('.content-wrapper');
  if (block.length === 0) return { error: `No ${logo} section on the page` };
  const week = emptyWeek();
  let rows = 0;
  for (const line of textLines($.html(block), 'p')) {
    const match = line.match(ATT_HOURS_LINE);
    if (!match) continue;
    if (!addDays(week, match[1], match[2])) return { error: `Unreadable hours "${line}"` };
    rows++;
  }
  if (rows === 0) return { error: `No hours listed for ${logo}` };
  return sortWeek(week);
};

interface YextDay {
  day: string;
  intervals: { start: number; end: number }[] | null;
}

export const parseWendysHours = (html: string): VendorResult => {
  const $ = load(html);
  const raw = $('.c-location-hours-details-wrapper[data-days]').first().attr('data-days');
  if (!raw) return { error: 'No hours on the page' };
  let days: YextDay[];
  try {
    days = JSON.parse(raw) as YextDay[];
  } catch {
    return { error: 'Unreadable hours data' };
  }
  const week = emptyWeek();
  for (const { day, intervals } of days) {
    const index = WEEKDAYS.indexOf(day.toLowerCase() as Weekday);
    if (index === -1) return { error: `Unknown day "${day}"` };
    const today = WEEKDAYS[index];
    const tomorrow = WEEKDAYS[(index + 1) % 7];
    for (const { start, end } of intervals ?? []) {
      if (end > start) {
        week[today] = [...week[today], { open: start, close: end }];
        continue;
      }
      week[today] = [...week[today], { open: start, close: END_OF_DAY }];
      if (end > 0) week[tomorrow] = [...week[tomorrow], { open: 0, close: end }];
    }
  }
  if (WEEKDAYS.every((day) => week[day].length === 0)) return { error: 'No hours listed' };
  return sortWeek(week);
};

export const parseRecSportsHours = (html: string, name: string): VendorResult => {
  const $ = load(html);
  const table = $('table')
    .filter((_, element) => ($(element).attr('summary') ?? '').includes(name))
    .first();
  if (table.length === 0) return { error: `No ${name} hours table on the page` };
  const week = emptyWeek();
  let rows = 0;
  for (const tr of table.find('tbody tr').toArray()) {
    const cells = $(tr)
      .children('td')
      .map((_, td) => $(td).text().replace(/\s+/g, ' ').trim())
      .get();
    if (cells.length < 2) continue;
    const days = parseDaySpec(cells[0]);
    const ranges = parseRanges([cells[1]]);
    if (!days || !ranges) return { error: `Unreadable hours "${cells[0]} ${cells[1]}"` };
    for (const day of days) week[day] = [...week[day], ...ranges];
    rows++;
  }
  if (rows === 0) return { error: `No hours listed for ${name}` };
  return sortWeek(week);
};

const DAY_WORD = '(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*';
const TIME = '\\d{1,2}(?::\\d{2})?\\s*(?:[ap]\\.?\\s?m\\.?)?';
const OPEN_SENTENCE = new RegExp(
  `\\bopen\\s+(${DAY_WORD}(?:\\s*(?:-|–|—|,|&|\\bto\\b|\\bthrough\\b|\\bthru\\b|\\band\\b)\\s*${DAY_WORD})*)\\s*(?:,|\\bfrom\\b)?\\s*(${TIME}\\s*[-–—]\\s*${TIME})`,
  'i',
);

export const parseOpenSentenceHours = (html: string): VendorResult => {
  const $ = load(html);
  $('script, style, nav, header, footer').remove();
  const text = $('body').text().replace(/\s+/g, ' ');
  const match = text.match(OPEN_SENTENCE);
  if (!match) return { error: 'No "open <days>, <hours>" sentence on the page' };
  const week = emptyWeek();
  if (!addDays(week, match[1], match[2])) return { error: `Unreadable hours "${match[0]}"` };
  return { week };
};

export const parseVendorHours = (vendor: VendorPage, html: string): VendorResult => {
  switch (vendor.kind) {
    case 'lucky-lab':
      return parseLuckyLabHours(html, vendor.building ?? '');
    case 'os-cafe':
      return parseOsCafeHours(html);
    case 'att-hotel':
      return parseAttHotelHours(html, vendor.section ?? '');
    case 'wendys':
      return parseWendysHours(html);
    case 'recsports':
      return parseRecSportsHours(html, vendor.section ?? '');
    case 'open-sentence':
      return parseOpenSentenceHours(html);
    case 'google-places':
      return parseGooglePlaceHours(html);
  }
};

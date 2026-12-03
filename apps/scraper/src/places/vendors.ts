import { WEEKDAYS } from '@ut-dining/core';
import { load } from 'cheerio';
import { parseDaySpec } from './pages.ts';
import { parseRange } from './time.ts';
import type { WeekRanges } from './uhd-hours.ts';

export type VendorKind = 'lucky-lab' | 'os-cafe';

export interface VendorPage {
  kind: VendorKind;
  url: string;
  building?: string;
}

export const LUCKY_LAB_URL = 'https://luckylabcoffee.com/locations';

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

export const parseVendorHours = (vendor: VendorPage, html: string) => {
  switch (vendor.kind) {
    case 'lucky-lab':
      return parseLuckyLabHours(html, vendor.building ?? '');
    case 'os-cafe':
      return parseOsCafeHours(html);
  }
};

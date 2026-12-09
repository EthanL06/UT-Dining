import { centralDateTimeToInstant, type Hhmm } from '@ut-dining/core';
import { load } from 'cheerio';

export const EVENTS_BASE = 'https://housing.utexas.edu';
export const EVENTS_LIST_URL = `${EVENTS_BASE}/events`;

export interface ListedEvent {
  slug: string;
  url: string;
  title: string;
}

export interface EventList {
  events: ListedEvent[];
  nextPage: string | null;
}

const clean = (text: string) => text.replace(/\s+/g, ' ').trim();

export const parseEventList = (html: string, pageUrl: string = EVENTS_LIST_URL): EventList => {
  const $ = load(html);
  const events = new Map<string, ListedEvent>();
  $('.views-row .views-field-title a[href^="/events/"]').each((_, link) => {
    const href = $(link).attr('href') ?? '';
    const slug = href.replace(/^\/events\//, '').replace(/[?#].*$/, '');
    if (!slug || slug.includes('/')) return;
    events.set(slug, { slug, url: `${EVENTS_BASE}/events/${slug}`, title: clean($(link).text()) });
  });
  const current = $('.pager__item.is-active a').attr('href');
  const pages = $('.pager__item a[href*="page="]')
    .map((_, link) => $(link).attr('href') ?? '')
    .get();
  const currentIndex = pages.indexOf(current ?? '');
  const next = currentIndex >= 0 ? pages[currentIndex + 1] : undefined;
  const isNext = next && /page=\d+/.test(next) && next !== current;
  return {
    events: [...events.values()],
    nextPage: isNext ? new URL(next, pageUrl).toString() : null,
  };
};

export interface EventTag {
  id: number;
  name: string;
}

export interface EventDetail {
  slug: string;
  title: string;
  status: string;
  description: string | null;
  startsAt: string;
  endsAt: string;
  allDay: boolean;
  locationText: string | null;
  imageUrl: string | null;
  imageAlt: string | null;
  sourceUrl: string;
  calendarUrl: string | null;
  tags: EventTag[];
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

const dateKey = (year: number, month: number, day: number) =>
  `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

const fromCompact = (value: string): { date: string; time: Hhmm } | null => {
  const match = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})\d{2})?$/.exec(value);
  if (!match) return null;
  return {
    date: `${match[1]}-${match[2]}-${match[3]}`,
    time: match[4] ? Number(match[4]) * 100 + Number(match[5]) : 0,
  };
};

interface Span {
  startsAt: string;
  endsAt: string;
  allDay: boolean;
}

const spanFrom = (
  start: { date: string; time: Hhmm },
  end: { date: string; time: Hhmm },
  allDay: boolean,
): Span => ({
  startsAt: centralDateTimeToInstant(start.date, start.time).toISOString(),
  endsAt: centralDateTimeToInstant(
    end.date,
    allDay && end.time === 0 ? 2359 : end.time,
  ).toISOString(),
  allDay,
});

export const parseIcsLink = (href: string): Span | null => {
  const encoded = /\/ics\/([^/?#]+)/.exec(href)?.[1];
  if (!encoded) return null;
  let text: string;
  try {
    text = Buffer.from(encoded, 'base64').toString('utf8');
  } catch {
    return null;
  }
  const field = (name: string) =>
    new RegExp(`^${name}(;TZID=America/Chicago|;VALUE=DATE)?:(\\d{8}(?:T\\d{6})?)(Z?)`, 'm').exec(
      text,
    );
  const start = field('DTSTART');
  const end = field('DTEND');
  if (!start || !end || start[3] || end[3]) return null;
  const from = fromCompact(start[2]);
  const to = fromCompact(end[2]);
  if (!from || !to) return null;
  const allDay = start[1] === ';VALUE=DATE' || start[2].length === 8;
  if (allDay && to.date > from.date && to.time === 0) {
    const last = new Date(Date.parse(`${to.date}T12:00:00Z`) - 86_400_000)
      .toISOString()
      .slice(0, 10);
    return spanFrom(from, { date: last, time: 2359 }, true);
  }
  return spanFrom(from, to, allDay);
};

export const parseGoogleLink = (href: string): Span | null => {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return null;
  }
  if (url.searchParams.get('ctz') !== 'America/Chicago') return null;
  const [rawStart, rawEnd] = (url.searchParams.get('dates') ?? '').split('/');
  const from = fromCompact(rawStart ?? '');
  const to = fromCompact(rawEnd ?? '');
  if (!from || !to) return null;
  const allDay = rawStart.length === 8;
  if (allDay && to.date > from.date) {
    const last = new Date(Date.parse(`${to.date}T12:00:00Z`) - 86_400_000)
      .toISOString()
      .slice(0, 10);
    return spanFrom(from, { date: last, time: 2359 }, true);
  }
  return spanFrom(from, to, allDay);
};

const parseClock = (raw: string, fallbackPeriod: 'am' | 'pm' | null): Hhmm | null => {
  const text = raw.trim().toLowerCase();
  if (text === 'noon') return 1200;
  if (text === 'midnight') return 2359;
  const match = /^(\d{1,2})(?::(\d{2}))?\s*(a\.m\.|p\.m\.)?$/.exec(text);
  if (!match) return null;
  const period = match[3] ? (match[3].startsWith('a') ? 'am' : 'pm') : fallbackPeriod;
  if (!period) return null;
  let hours = Number(match[1]) % 12;
  if (period === 'pm') hours += 12;
  return hours * 100 + Number(match[2] ?? 0);
};

const periodOf = (raw: string): 'am' | 'pm' | null =>
  /p\.m\.|noon/i.test(raw) ? 'pm' : /a\.m\./i.test(raw) ? 'am' : null;

export const parseEventDateText = (raw: string): Span | null => {
  const text = clean(raw).replace(/[–—]/g, ' to ');
  const match =
    /^(?:[A-Za-z]+,\s*)?([A-Za-z]+)\.?\s+(\d{1,2})(?:\s+to\s+(?:([A-Za-z]+)\.?\s+)?(\d{1,2}))?,\s*(\d{4}),?\s*(.*)$/.exec(
      text,
    );
  if (!match) return null;
  const month = MONTHS.indexOf(match[1].slice(0, 3).toLowerCase()) + 1;
  const endMonth = match[3] ? MONTHS.indexOf(match[3].slice(0, 3).toLowerCase()) + 1 : month;
  if (month === 0 || endMonth === 0) return null;
  const year = Number(match[5]);
  const startDate = dateKey(year, month, Number(match[2]));
  const endDate = match[4]
    ? dateKey(endMonth < month ? year + 1 : year, endMonth, Number(match[4]))
    : startDate;
  const rest = match[6].trim();
  if (!rest || /^all day$/i.test(rest)) {
    return spanFrom({ date: startDate, time: 0 }, { date: endDate, time: 2359 }, true);
  }
  const [rawFrom, rawTo] = rest.split(/\s+to\s+/);
  if (!rawFrom || !rawTo) return null;
  const toPeriod = periodOf(rawTo);
  const end = parseClock(rawTo, toPeriod);
  const start = parseClock(rawFrom, periodOf(rawFrom) ?? toPeriod);
  if (start === null || end === null) return null;
  const startFixed = !periodOf(rawFrom) && start > end && start >= 1200 ? start - 1200 : start;
  return spanFrom({ date: startDate, time: startFixed }, { date: endDate, time: end }, false);
};

export const parseEventPage = (html: string, slug: string): EventDetail | { error: string } => {
  const $ = load(html);
  const article = $('article').first();
  const title = clean(
    $('meta[property="og:title"]').attr('content') ?? article.find('h1').first().text(),
  );
  if (!title) return { error: `${slug}: no title` };
  const status = clean(
    article.find('.field--name-field-utevent-status .field__item').first().text(),
  );
  const dateField = article.find('.field--name-field-utevent-datetime .field__item').first();
  const span =
    parseIcsLink(dateField.find('a.addtocal__ical').attr('href') ?? '') ??
    parseGoogleLink(dateField.find('a.addtocal__google').attr('href') ?? '') ??
    parseEventDateText(dateField.clone().children().remove().end().text());
  if (!span) return { error: `${slug}: unreadable date "${clean(dateField.text()).slice(0, 80)}"` };
  const description =
    clean($('meta[property="og:description"]').attr('content') ?? '') ||
    clean(article.find('.field--name-field-utevent-body p').first().text()) ||
    null;
  const location = clean(
    article.find('.field--name-field-utevent-location .field__item').first().text(),
  );
  const image = $('meta[property="og:image"]').attr('content') ?? null;
  const ical = dateField.find('a.addtocal__ical').attr('href');
  const tags = article
    .find('.field--name-field-utevent-tags a[href*="type="]')
    .map((_, link) => ({
      id: Number(/type=(\d+)/.exec($(link).attr('href') ?? '')?.[1] ?? 0),
      name: clean($(link).text()),
    }))
    .get()
    .filter((tag) => tag.id > 0);
  return {
    slug,
    title,
    status: status || 'Scheduled',
    description,
    ...span,
    locationText: location || null,
    imageUrl: image,
    imageAlt: $('meta[property="og:image:alt"]').attr('content') ?? null,
    sourceUrl: `${EVENTS_BASE}/events/${slug}`,
    calendarUrl: ical ? new URL(ical, EVENTS_BASE).toString() : null,
    tags,
  };
};

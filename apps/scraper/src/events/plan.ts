import type { TablesInsert } from '@ut-dining/supabase';
import type { FoodEventInput, FoodEventVerdict } from './filter.ts';
import { EVENTS_LIST_URL, type ListedEvent, parseEventList, parseEventPage } from './parse.ts';

export type EventInsert = TablesInsert<'dining_events'>;

export interface EventsPlan {
  listed: number;
  kept: EventInsert[];
  skipped: { slug: string; reason: string }[];
  remove: string[];
  problems: string[];
}

const MAX_PAGES = 5;
const KEEP_AFTER_END_MS = 86_400_000;

const isEmptyList = (html: string) => /No upcoming events/i.test(html);
const hasListView = (html: string) => /views-view-grid|views-row/.test(html);

export const planEvents = async ({
  get,
  matchLocations,
  verdict,
  stored,
  now,
}: {
  get: (url: string) => Promise<string>;
  matchLocations: (text: string | null) => string[];
  verdict: (event: FoodEventInput) => FoodEventVerdict;
  stored: readonly { slug: string; starts_at: string; ends_at: string }[];
  now: Date;
}): Promise<EventsPlan> => {
  const plan: EventsPlan = { listed: 0, kept: [], skipped: [], remove: [], problems: [] };
  const listed = new Map<string, ListedEvent>();
  let url: string | null = EVENTS_LIST_URL;
  let listComplete = true;
  for (let page = 0; url && page < MAX_PAGES; page += 1) {
    let html: string;
    try {
      html = await get(url);
    } catch (error) {
      plan.problems.push(
        `Could not open ${url}: ${error instanceof Error ? error.message : error}`,
      );
      listComplete = false;
      break;
    }
    const parsed = parseEventList(html, url);
    if (parsed.events.length === 0 && !isEmptyList(html)) {
      plan.problems.push(
        hasListView(html)
          ? `The events list at ${url} has rows we could not read`
          : `The events list at ${url} has no event list on it`,
      );
      listComplete = false;
      break;
    }
    for (const event of parsed.events) listed.set(event.slug, event);
    url = parsed.nextPage;
  }
  plan.listed = listed.size;

  const keptSlugs = new Set<string>();
  for (const event of listed.values()) {
    let html: string;
    try {
      html = await get(event.url);
    } catch (error) {
      plan.problems.push(
        `Could not open ${event.url}: ${error instanceof Error ? error.message : error}`,
      );
      keptSlugs.add(event.slug);
      continue;
    }
    const detail = parseEventPage(html, event.slug);
    if ('error' in detail) {
      plan.problems.push(detail.error);
      keptSlugs.add(event.slug);
      continue;
    }
    const locationIds = matchLocations(detail.locationText);
    const result = verdict({
      title: detail.title,
      status: detail.status,
      tags: detail.tags,
      locationIds,
    });
    if (result !== 'keep') {
      plan.skipped.push({ slug: detail.slug, reason: result });
      continue;
    }
    if (Date.parse(detail.endsAt) < now.getTime()) {
      plan.skipped.push({ slug: detail.slug, reason: 'ended' });
      continue;
    }
    keptSlugs.add(detail.slug);
    plan.kept.push({
      slug: detail.slug,
      title: detail.title,
      description: detail.description,
      starts_at: detail.startsAt,
      ends_at: detail.endsAt,
      all_day: detail.allDay,
      location_text: detail.locationText,
      location_ids: locationIds,
      image_url: detail.imageUrl,
      image_alt: detail.imageAlt,
      source_url: detail.sourceUrl,
      calendar_url: detail.calendarUrl,
      updated_at: now.toISOString(),
    });
  }

  for (const row of stored) {
    const startsAt = Date.parse(row.starts_at);
    const old = Date.parse(row.ends_at) < now.getTime() - KEEP_AFTER_END_MS;
    const gone = listComplete && !keptSlugs.has(row.slug) && startsAt > now.getTime();
    if (old || gone) plan.remove.push(row.slug);
  }
  return plan;
};

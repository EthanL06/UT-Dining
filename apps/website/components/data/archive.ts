'use client';

import {
  ARCHIVE_FIRST_DATE,
  type ArchiveDay,
  type ArchiveDish,
  archiveDatesFromTree,
  datesInRange,
  type ExportRow,
  parseDatesManifest,
  rowsFromArchiveDay,
  rowsFromWaybackDay,
  type WaybackDay,
  waybackDatesFromTree,
} from '@ut-dining/core';

const RAW = 'https://raw.githubusercontent.com/EthanL06/ut-dining-data/main';
const TREE = 'https://api.github.com/repos/EthanL06/ut-dining-data/git/trees/main?recursive=1';

const rawUrl = (path: string) => `${RAW}/${path}`;

const dayPath = (date: string) => `menus/${date.slice(0, 4)}/${date}.json`;

const waybackPath = (date: string) => `archive/wayback/${date.slice(0, 4)}/${date}.json`;

export type ArchiveDates = { full: string[]; partial: string[] };

async function datesFromManifest(): Promise<ArchiveDates | null> {
  const res = await fetch(rawUrl('dates.json'));
  if (!res.ok) return null;
  const manifest = parseDatesManifest(await res.json());
  return manifest ? { full: manifest.menus, partial: manifest.wayback } : null;
}

async function datesFromTree(): Promise<ArchiveDates | null> {
  const res = await fetch(TREE);
  if (!res.ok) return null;
  const body = (await res.json()) as { tree?: { path?: unknown }[] };
  const paths = (body.tree ?? []).flatMap((entry) =>
    typeof entry.path === 'string' ? [entry.path] : [],
  );
  const full = archiveDatesFromTree(paths);
  return full.length > 0 ? { full, partial: waybackDatesFromTree(paths) } : null;
}

const attempt = (load: () => Promise<ArchiveDates | null>) => load().catch(() => null);

export async function loadArchiveDates(today: string): Promise<ArchiveDates> {
  return (
    (await attempt(datesFromManifest)) ??
    (await attempt(datesFromTree)) ?? {
      full: datesInRange(ARCHIVE_FIRST_DATE, today),
      partial: [],
    }
  );
}

let dishes: Promise<Map<string, ArchiveDish>> | null = null;

function loadDishes(): Promise<Map<string, ArchiveDish>> {
  if (dishes) return dishes;
  const request = fetch(rawUrl('dishes.json'))
    .then((res) => {
      if (!res.ok) throw new Error(`Dishes failed with ${res.status}`);
      return res.json() as Promise<ArchiveDish[]>;
    })
    .then((list) => new Map(list.map((dish) => [dish.id, dish])));
  dishes = request;
  request.catch(() => {
    dishes = null;
  });
  return request;
}

async function loadJson<T>(path: string): Promise<T | null> {
  const res = await fetch(rawUrl(path));
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`${path} failed with ${res.status}`);
  return (await res.json()) as T;
}

async function loadRows(
  date: string,
  partial: boolean,
  dishMap: ReadonlyMap<string, ArchiveDish>,
  placeIds: ReadonlySet<string> | null,
): Promise<ExportRow[]> {
  if (partial) {
    const day = await loadJson<WaybackDay>(waybackPath(date));
    return day ? rowsFromWaybackDay(day, placeIds) : [];
  }
  const day = await loadJson<ArchiveDay>(dayPath(date));
  return day ? rowsFromArchiveDay(day, dishMap, placeIds) : [];
}

export async function buildArchiveRows(
  dates: string[],
  partial: ReadonlySet<string>,
  placeIds: ReadonlySet<string> | null,
  onProgress: (done: number) => void,
): Promise<ExportRow[]> {
  const dishMap = dates.every((date) => partial.has(date))
    ? new Map<string, ArchiveDish>()
    : await loadDishes();
  const results: ExportRow[][] = new Array(dates.length);
  let next = 0;
  let done = 0;
  const worker = async () => {
    while (next < dates.length) {
      const index = next;
      next += 1;
      const date = dates[index];
      results[index] = await loadRows(date, partial.has(date), dishMap, placeIds);
      done += 1;
      onProgress(done);
    }
  };
  await Promise.all(Array.from({ length: Math.min(6, dates.length) }, worker));
  return results.flat();
}

'use client';

import {
  ARCHIVE_FIRST_DATE,
  type ArchiveDay,
  type ArchiveDish,
  archiveDatesFromTree,
  datesInRange,
  type ExportRow,
  rowsFromArchiveDay,
} from '@ut-dining/core';

export const DATA_REPO_URL = 'https://github.com/EthanL06/ut-dining-data';
export const ARCHIVE_ZIP_URL = `${DATA_REPO_URL}/archive/refs/heads/main.zip`;
const RAW = 'https://raw.githubusercontent.com/EthanL06/ut-dining-data/main';
const TREE = 'https://api.github.com/repos/EthanL06/ut-dining-data/git/trees/main?recursive=1';

export const rawUrl = (path: string) => `${RAW}/${path}`;

export const dayPath = (date: string) => `menus/${date.slice(0, 4)}/${date}.json`;

export async function loadArchiveDates(today: string): Promise<string[]> {
  try {
    const res = await fetch(TREE);
    if (!res.ok) throw new Error(`Tree failed with ${res.status}`);
    const body = (await res.json()) as { tree?: { path?: unknown }[] };
    const paths = (body.tree ?? []).flatMap((entry) =>
      typeof entry.path === 'string' ? [entry.path] : [],
    );
    const dates = archiveDatesFromTree(paths);
    if (dates.length > 0) return dates;
  } catch {
    return datesInRange(ARCHIVE_FIRST_DATE, today);
  }
  return datesInRange(ARCHIVE_FIRST_DATE, today);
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

async function loadDay(date: string): Promise<ArchiveDay | null> {
  const res = await fetch(rawUrl(dayPath(date)));
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`${date} failed with ${res.status}`);
  return (await res.json()) as ArchiveDay;
}

export async function buildArchiveRows(
  dates: string[],
  placeIds: ReadonlySet<string> | null,
  onProgress: (done: number) => void,
): Promise<ExportRow[]> {
  const dishMap = await loadDishes();
  const results: ExportRow[][] = new Array(dates.length);
  let next = 0;
  let done = 0;
  const worker = async () => {
    while (next < dates.length) {
      const index = next;
      next += 1;
      const day = await loadDay(dates[index]);
      results[index] = day ? rowsFromArchiveDay(day, dishMap, placeIds) : [];
      done += 1;
      onProgress(done);
    }
  };
  await Promise.all(Array.from({ length: Math.min(6, dates.length) }, worker));
  return results.flat();
}

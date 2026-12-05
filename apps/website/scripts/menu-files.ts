import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import {
  type MenuCalendarDay,
  menuCalendarFilePath,
  menuDayFilePath,
  menuFileUrl,
  parseMenuCalendar,
  planMenuFiles,
} from '@ut-dining/core';
import { log } from '../lib/log.ts';

const PARALLEL = 2;
const ATTEMPTS = 3;

const required = (name: string) => {
  const value = process.env[name];
  if (!value) throw new Error(`Set ${name} to build the menu files.`);
  return value;
};

const supabaseUrl = required('WEBSITE_SUPABASE_URL');
const supabaseKey = required('WEBSITE_SUPABASE_ANON_KEY');
const liveSite = process.env.MENU_FILES_LIVE_URL ?? process.env.WEBSITE_SITE_URL ?? null;
const outDir = resolve(process.env.MENU_FILES_OUT ?? 'out');

const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

const rpcOnce = async (name: string, body: object): Promise<unknown> => {
  const response = await fetch(`${supabaseUrl}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: {
      apikey: supabaseKey,
      Authorization: `Bearer ${supabaseKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const detail = (await response.text()).slice(0, 200);
    throw new Error(`${name} failed with ${response.status}: ${detail}`);
  }
  return response.json();
};

const rpc = async (name: string, body: object): Promise<unknown> => {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await rpcOnce(name, body);
    } catch (error) {
      if (attempt >= ATTEMPTS) throw error;
      log.warn(`${name} failed, retrying`, { attempt, body, error: String(error) });
      await pause(2000 * attempt);
    }
  }
};

const fetchLive = async (path: string): Promise<unknown> => {
  if (!liveSite) return null;
  try {
    const response = await fetch(menuFileUrl(liveSite, path), {
      headers: { 'Cache-Control': 'no-cache' },
    });
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  }
};

const liveCalendar = async (): Promise<MenuCalendarDay[] | null> => {
  const value = await fetchLive(menuCalendarFilePath());
  try {
    return value === null ? null : parseMenuCalendar(value);
  } catch {
    return null;
  }
};

const SAFE_PATH = /^\/api\/menus\/v1\/(?:calendar|days\/\d{4}-\d{2}-\d{2})\.json$/;

const write = async (path: string, value: unknown) => {
  if (!SAFE_PATH.test(path)) throw new Error(`Refusing to write ${path}`);
  const file = join(outDir, path);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify(value));
};

const freshDay = async (date: string): Promise<unknown[]> => {
  const value = await rpc('get_menu_day', { arg_date: date });
  if (!Array.isArray(value)) throw new Error(`get_menu_day for ${date} is not a list`);
  return value;
};

const dayFile = async (date: string, reuse: boolean): Promise<'reused' | 'fetched'> => {
  if (reuse) {
    const live = await fetchLive(menuDayFilePath(date));
    if (Array.isArray(live)) {
      await write(menuDayFilePath(date), live);
      return 'reused';
    }
  }
  await write(menuDayFilePath(date), await freshDay(date));
  return 'fetched';
};

const inBatches = async <T, R>(items: readonly T[], run: (item: T) => Promise<R>) => {
  const results: R[] = [];
  for (let start = 0; start < items.length; start += PARALLEL) {
    results.push(...(await Promise.all(items.slice(start, start + PARALLEL).map(run))));
  }
  return results;
};

const main = async () => {
  const calendarValue = await rpc('get_menu_calendar', {});
  const fresh = parseMenuCalendar(calendarValue);
  const plan = planMenuFiles({ fresh, live: await liveCalendar() });
  const reuse = new Set(plan.reuse);
  const results = await inBatches(
    fresh.map((day) => day.date),
    (date) => dayFile(date, reuse.has(date)),
  );
  await write(menuCalendarFilePath(), calendarValue);
  const fetched = results.filter((result) => result === 'fetched').length;
  log.info(
    `Menu files: ${fresh.length} days in ${outDir}, ${fresh.length - fetched} copied from ${liveSite ?? 'nowhere'}, ${fetched} read from Supabase.`,
  );
};

main().catch((error: unknown) => {
  log.error('Menu files failed', error);
  process.exitCode = 1;
});

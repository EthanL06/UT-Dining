import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import {
  type MenuCalendarDay,
  menuCalendarFilePath,
  menuDayFilePath,
  menuFileUrl,
  parseMenuCalendar,
  toCentralTime,
  upcomingDaysFirst,
} from '@ut-dining/core';
import { log } from '../lib/log.ts';

const PARALLEL = 2;
const ATTEMPTS = 3;
const REQUEST_TIMEOUT_MS = 30_000;
const SUPABASE_BUDGET_MS = 8 * 60_000;
const deadline = Date.now() + SUPABASE_BUDGET_MS;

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
  if (Date.now() > deadline) throw new Error('Out of time for Supabase reads in this deploy');
  const response = await fetch(`${supabaseUrl}/rest/v1/rpc/${name}`, {
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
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
      if (attempt >= ATTEMPTS || Date.now() > deadline) throw error;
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

type DayResult = { day: MenuCalendarDay; source: 'reused' | 'fetched' | 'stale' | 'missing' };

const dayFile = async (
  day: MenuCalendarDay,
  live: MenuCalendarDay | undefined,
): Promise<DayResult> => {
  const path = menuDayFilePath(day.date);
  const liveFile = live ? await fetchLive(path) : null;
  if (live?.version === day.version && Array.isArray(liveFile)) {
    await write(path, liveFile);
    return { day, source: 'reused' };
  }
  try {
    await write(path, await freshDay(day.date));
    return { day, source: 'fetched' };
  } catch (error) {
    log.warn(`Menu file for ${day.date} kept from the last deploy or left out`, String(error));
  }
  if (live && Array.isArray(liveFile)) {
    await write(path, liveFile);
    return { day: live, source: 'stale' };
  }
  return { day, source: 'missing' };
};

const inBatches = async <T, R>(items: readonly T[], run: (item: T) => Promise<R>) => {
  const results: R[] = [];
  for (let start = 0; start < items.length; start += PARALLEL) {
    results.push(...(await Promise.all(items.slice(start, start + PARALLEL).map(run))));
  }
  return results;
};

const freshCalendar = async (live: MenuCalendarDay[] | null) => {
  try {
    return parseMenuCalendar(await rpc('get_menu_calendar', {}));
  } catch (error) {
    log.warn('get_menu_calendar failed, keeping the live menu files', String(error));
    return live;
  }
};

const main = async () => {
  const live = await liveCalendar();
  const fresh = await freshCalendar(live);
  if (!fresh) {
    log.warn('No menu files written: Supabase and the live site both failed.');
    return;
  }
  const liveDays = new Map((live ?? []).map((day) => [day.date, day]));
  const upcomingFirst = upcomingDaysFirst(fresh, toCentralTime().date);
  const results = await inBatches(upcomingFirst, (day) => dayFile(day, liveDays.get(day.date)));
  await write(
    menuCalendarFilePath(),
    results.map((result) => result.day).sort((a, b) => a.date.localeCompare(b.date)),
  );
  const counts = (source: DayResult['source']) =>
    results.filter((result) => result.source === source).length;
  log.info(
    `Menu files: ${results.length} days in ${outDir}. ${counts('reused')} copied from ${liveSite ?? 'nowhere'}, ${counts('fetched')} read from Supabase, ${counts('stale')} kept from the last deploy, ${counts('missing')} left out.`,
  );
};

main().catch((error: unknown) => {
  log.error('Menu files failed', error);
  process.exitCode = 1;
});

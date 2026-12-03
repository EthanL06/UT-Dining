'use client';

import {
  type LoadState,
  type MenuCalendarDay,
  type MenuDay,
  parseMenuCalendar,
  parseMenuDay,
} from '@ut-dining/core';
import { useCallback, useEffect, useState } from 'react';
import type { MenuSource } from '@/lib/menus';

async function rpc(source: MenuSource, name: string, body: object): Promise<unknown> {
  const res = await fetch(`${source.url}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: {
      apikey: source.key,
      Authorization: `Bearer ${source.key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${name} failed with ${res.status}`);
  return res.json();
}

const days = new Map<string, Promise<MenuDay>>();
let calendar: Promise<MenuCalendarDay[]> | null = null;

export function loadMenuDay(source: MenuSource, date: string): Promise<MenuDay> {
  const cached = days.get(date);
  if (cached !== undefined) return cached;
  const request = rpc(source, 'get_menu_day', { arg_date: date }).then((value) =>
    parseMenuDay(date, value),
  );
  days.set(date, request);
  request.catch(() => days.delete(date));
  return request;
}

function loadCalendar(source: MenuSource): Promise<MenuCalendarDay[]> {
  if (calendar) return calendar;
  const request = rpc(source, 'get_menu_calendar', {}).then(parseMenuCalendar);
  calendar = request;
  request.catch(() => {
    calendar = null;
  });
  return request;
}

type Keyed<T> = { key: string; load: LoadState<T> };

function useLoad<T>(
  key: string | null,
  load: () => Promise<T>,
): { state: LoadState<T>; retry: () => void } {
  const [result, setResult] = useState<Keyed<T> | null>(null);
  const [attempt, setAttempt] = useState(0);
  const tag = key === null ? null : `${key}#${attempt}`;

  useEffect(() => {
    if (tag === null) return;
    let live = true;
    load()
      .then((value) => {
        if (live) setResult({ key: tag, load: { status: 'ready', value } });
      })
      .catch(() => {
        if (live) setResult({ key: tag, load: { status: 'error' } });
      });
    return () => {
      live = false;
    };
  }, [tag, load]);

  const retry = useCallback(() => setAttempt((count) => count + 1), []);
  const state: LoadState<T> =
    result !== null && result.key === tag ? result.load : { status: 'loading' };
  return { state, retry };
}

export function useMenuDay(source: MenuSource | null, date: string | null) {
  const load = useCallback(
    () =>
      source && date ? loadMenuDay(source, date) : Promise.reject(new Error('No menu source')),
    [source, date],
  );
  return useLoad(date, load);
}

export function useMenuCalendar(source: MenuSource | null) {
  const load = useCallback(
    () => (source ? loadCalendar(source) : Promise.reject(new Error('No menu source'))),
    [source],
  );
  return useLoad('calendar', load);
}

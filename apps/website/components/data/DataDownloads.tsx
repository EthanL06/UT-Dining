'use client';

import {
  ARCHIVE_FIRST_DATE,
  addDaysToKey,
  datesInRange,
  formatCentralDateKey,
  type LoadState,
  toCentralTime,
  toCsv,
  toJson,
} from '@ut-dining/core';
import { Download } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { downloadText } from '@/components/menus/format';
import type { Place } from '@/lib/menus';
import { ArchiveCalendar } from './ArchiveCalendar';
import {
  ARCHIVE_ZIP_URL,
  buildArchiveRows,
  DATA_REPO_URL,
  dayPath,
  loadArchiveDates,
  rawUrl,
} from './archive';

const MAX_DAYS = 186;

type Range = { from: string; to: string; anchor: string | null };
type Job =
  | { status: 'idle' }
  | { status: 'working'; done: number; total: number }
  | { status: 'failed' }
  | { status: 'empty' };

const short = (date: string) => formatCentralDateKey(date, { month: 'short', day: 'numeric' });

export function DataDownloads({ places }: { places: Place[] }) {
  const [today, setToday] = useState<string | null>(null);
  const [archive, setArchive] = useState<LoadState<string[]>>({ status: 'loading' });
  const [range, setRange] = useState<Range | null>(null);
  const [chosen, setChosen] = useState<string[]>([]);
  const [format, setFormat] = useState<'csv' | 'json'>('csv');
  const [job, setJob] = useState<Job>({ status: 'idle' });

  useEffect(() => {
    const now = toCentralTime().date;
    setToday(now);
    setRange({ from: addDaysToKey(now, -6), to: now, anchor: null });
    let live = true;
    loadArchiveDates(now)
      .then((value) => {
        if (live) setArchive({ status: 'ready', value });
      })
      .catch(() => {
        if (live) setArchive({ status: 'error' });
      });
    return () => {
      live = false;
    };
  }, []);

  const available = useMemo(
    () => (archive.status === 'ready' ? new Set(archive.value) : null),
    [archive],
  );
  const last = archive.status === 'ready' ? (archive.value.at(-1) ?? today) : today;

  if (!today || !range || !last) {
    return <div aria-busy="true" className="bg-tile h-130 animate-pulse rounded-[28px]" />;
  }

  const picked = datesInRange(range.from, range.to).filter((date) => available?.has(date) ?? true);
  const tooMany = picked.length > MAX_DAYS;
  const presets = [
    { label: 'Today', from: today, to: today },
    { label: 'Last 7 Days', from: addDaysToKey(today, -6), to: today },
    { label: 'Last 30 Days', from: addDaysToKey(today, -29), to: today },
    { label: 'Coming Days', from: addDaysToKey(today, 1), to: last },
  ];

  const pick = (date: string) =>
    setRange(
      range.anchor === null
        ? { from: date, to: date, anchor: date }
        : {
            from: date < range.anchor ? date : range.anchor,
            to: date < range.anchor ? range.anchor : date,
            anchor: null,
          },
    );

  const run = async () => {
    setJob({ status: 'working', done: 0, total: picked.length });
    try {
      const rows = await buildArchiveRows(
        picked,
        chosen.length > 0 ? new Set(chosen) : null,
        (done) => setJob({ status: 'working', done, total: picked.length }),
      );
      if (rows.length === 0) {
        setJob({ status: 'empty' });
        return;
      }
      const name = `ut-dining-menus-${range.from}${range.to === range.from ? '' : `-to-${range.to}`}`;
      if (format === 'csv') downloadText(toCsv(rows), `${name}.csv`, 'text/csv');
      else downloadText(toJson(rows), `${name}.json`, 'application/json');
      setJob({ status: 'idle' });
    } catch {
      setJob({ status: 'failed' });
    }
  };

  const label = (() => {
    switch (job.status) {
      case 'working':
        return `Getting ${job.done} of ${job.total} days…`;
      case 'idle':
      case 'failed':
      case 'empty':
        return picked.length === 1 ? 'Download 1 Day' : `Download ${picked.length} Days`;
    }
  })();

  const pillClass =
    'bg-bg aria-pressed:bg-ink aria-pressed:text-bg h-9.5 rounded-full px-3.5 aria-pressed:font-semibold';

  return (
    <div className="flex flex-wrap items-start gap-5">
      <section className="bg-tile flex min-w-0 flex-[999_1_560px] flex-col gap-4 rounded-[28px] p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {presets.map((preset) => (
              <button
                key={preset.label}
                type="button"
                aria-pressed={range.from === preset.from && range.to === preset.to}
                onClick={() => setRange({ from: preset.from, to: preset.to, anchor: null })}
                className={pillClass}
              >
                {preset.label}
              </button>
            ))}
          </div>
          <span className="text-muted text-sm font-semibold">
            {range.from === range.to
              ? short(range.from)
              : `${short(range.from)} to ${short(range.to)}`}
          </span>
        </div>
        <ArchiveCalendar
          first={ARCHIVE_FIRST_DATE}
          last={last}
          today={today}
          available={available}
          from={range.from}
          to={range.to}
          onPick={pick}
        />
        <p className="text-muted text-[13px]">
          Click a day to start a range, then another to end it.
        </p>
      </section>

      <aside className="flex flex-[1_1_300px] flex-col gap-3.5">
        <div className="bg-tile flex flex-col gap-3.5 rounded-[28px] p-5">
          <span className="text-muted text-[13px]">Places</span>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              aria-pressed={chosen.length === 0}
              onClick={() => setChosen([])}
              className={pillClass}
            >
              All
            </button>
            {places.map((place) => (
              <button
                key={place.id}
                type="button"
                aria-pressed={chosen.includes(place.id)}
                onClick={() =>
                  setChosen(
                    chosen.includes(place.id)
                      ? chosen.filter((id) => id !== place.id)
                      : [...chosen, place.id],
                  )
                }
                className={pillClass}
              >
                {place.shortName}
              </button>
            ))}
          </div>
          <span className="text-muted text-[13px]">Format</span>
          <fieldset className="bg-bg grid grid-cols-2 rounded-full p-0.75">
            <legend className="sr-only">Format</legend>
            {(['csv', 'json'] as const).map((entry) => (
              <button
                key={entry}
                type="button"
                aria-pressed={format === entry}
                onClick={() => setFormat(entry)}
                className="aria-pressed:bg-tile rounded-full py-2 uppercase aria-pressed:font-semibold aria-pressed:shadow-sm"
              >
                {entry}
              </button>
            ))}
          </fieldset>
          <button
            type="button"
            disabled={job.status === 'working' || picked.length === 0 || tooMany}
            onClick={() => void run()}
            className="bg-accent flex h-13 items-center justify-center gap-2 rounded-full text-base font-bold text-white disabled:opacity-50"
          >
            <Download size={18} aria-hidden />
            {label}
          </button>
          <p className="text-muted text-[13px] leading-snug">
            {tooMany
              ? `Pick up to ${MAX_DAYS} days, or get the whole archive below.`
              : job.status === 'failed'
                ? "We couldn't get every day. Check your connection and try again."
                : job.status === 'empty'
                  ? 'Those places had no menus on those days.'
                  : 'One row per food, with nutrition and allergens.'}
          </p>
        </div>

        <div className="bg-strong text-on-strong flex flex-col gap-3 rounded-[28px] p-5">
          <div className="flex items-center justify-between">
            <span className="font-bold">For developers</span>
            <a href={DATA_REPO_URL} className="text-sm font-semibold text-[#f08a3c]">
              GitHub
            </a>
          </div>
          <code className="text-on-strong-muted rounded-2xl bg-black/25 p-3 font-mono text-xs leading-relaxed break-all">
            curl -O {rawUrl(dayPath(today))}
          </code>
          <div className="flex gap-2">
            <a
              href={ARCHIVE_ZIP_URL}
              className="flex h-10 flex-1 items-center justify-center rounded-full bg-white/10 text-sm font-semibold"
            >
              Whole Archive
            </a>
            <a
              href={rawUrl('dishes.csv')}
              className="flex h-10 flex-1 items-center justify-center rounded-full bg-white/10 text-sm font-semibold"
            >
              dishes.csv
            </a>
          </div>
        </div>
      </aside>
    </div>
  );
}

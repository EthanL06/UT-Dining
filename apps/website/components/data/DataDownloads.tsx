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
import { type DownloadFormat, downloadText, FORMAT_OPTIONS } from '@/components/menus/format';
import { Segmented } from '@/components/ui/Segmented';
import { ToggleChip } from '@/components/ui/ToggleChip';
import type { Place } from '@/lib/menus';
import { ArchiveCalendar } from './ArchiveCalendar';
import { type ArchiveDates, buildArchiveRows, loadArchiveDates } from './archive';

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
  const [archive, setArchive] = useState<LoadState<ArchiveDates>>({ status: 'loading' });
  const [range, setRange] = useState<Range | null>(null);
  const [chosen, setChosen] = useState<string[]>([]);
  const [format, setFormat] = useState<DownloadFormat>('csv');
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
    () =>
      archive.status === 'ready'
        ? new Set([...archive.value.partial, ...archive.value.full])
        : null,
    [archive],
  );
  const partial = useMemo(
    () => new Set(archive.status === 'ready' ? archive.value.partial : []),
    [archive],
  );
  const first =
    archive.status === 'ready'
      ? (archive.value.partial[0] ?? ARCHIVE_FIRST_DATE)
      : ARCHIVE_FIRST_DATE;
  const last = archive.status === 'ready' ? (archive.value.full.at(-1) ?? today) : today;

  if (!today || !range || !last) {
    return <div aria-busy="true" className="bg-tile h-130 animate-pulse rounded-[28px]" />;
  }

  const picked = datesInRange(range.from, range.to).filter((date) => available?.has(date) ?? true);
  const tooMany = picked.length > MAX_DAYS;
  const pickedPartial = picked.some((date) => partial.has(date));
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
        partial,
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

  return (
    <div className="flex flex-wrap items-start gap-5">
      <section className="bg-tile flex min-w-0 flex-[999_1_560px] flex-col gap-4 rounded-[28px] p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {presets.map((preset) => (
              <ToggleChip
                key={preset.label}
                pressed={range.from === preset.from && range.to === preset.to}
                onClick={() => setRange({ from: preset.from, to: preset.to, anchor: null })}
              >
                {preset.label}
              </ToggleChip>
            ))}
          </div>
          <span className="text-muted text-sm font-semibold">
            {range.from === range.to
              ? short(range.from)
              : `${short(range.from)} to ${short(range.to)}`}
          </span>
        </div>
        <ArchiveCalendar
          first={first}
          last={last}
          today={today}
          available={available}
          partial={partial}
          from={range.from}
          to={range.to}
          onPick={pick}
        />
      </section>

      <aside className="flex flex-[1_1_300px] flex-col gap-3.5">
        <div className="bg-tile flex flex-col gap-3.5 rounded-[28px] p-5">
          <span className="text-muted text-[13px]">Places</span>
          <div className="flex flex-wrap gap-1.5">
            <ToggleChip pressed={chosen.length === 0} onClick={() => setChosen([])}>
              All
            </ToggleChip>
            {places.map((place) => (
              <ToggleChip
                key={place.id}
                pressed={chosen.includes(place.id)}
                onClick={() =>
                  setChosen(
                    chosen.includes(place.id)
                      ? chosen.filter((id) => id !== place.id)
                      : [...chosen, place.id],
                  )
                }
              >
                {place.shortName}
              </ToggleChip>
            ))}
          </div>
          <span className="text-muted text-[13px]">Format</span>
          <Segmented
            legend="Format"
            fill
            options={FORMAT_OPTIONS}
            value={format}
            onChange={setFormat}
          />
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
              ? `Pick up to ${MAX_DAYS} days at a time.`
              : job.status === 'failed'
                ? "We couldn't get every day. Check your connection and try again."
                : job.status === 'empty'
                  ? 'Those places had no menus on those days.'
                  : pickedPartial
                    ? 'Half-filled days before July 2025 have only some places and no nutrition.'
                    : 'One row per food, with nutrition and allergens.'}
          </p>
        </div>
      </aside>
    </div>
  );
}

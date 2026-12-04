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
import { Check, Download } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { type DownloadFormat, downloadText, FORMAT_OPTIONS } from '@/components/menus/format';
import { Segmented } from '@/components/ui/Segmented';
import { ToggleChip } from '@/components/ui/ToggleChip';
import type { Place } from '@/lib/menus';
import { ArchiveCalendar } from './ArchiveCalendar';
import { type ArchiveDates, buildArchiveRows, loadArchiveDates } from './archive';
import { pickDay, type Range } from './range';

const MAX_DAYS = 186;
const LAYOUT_FIRST_DATE = '2023-11-01';
const LAYOUT_DAYS_AHEAD = 15;

const minDate = (a: string, b: string) => (a < b ? a : b);
const maxDate = (a: string, b: string) => (a > b ? a : b);

type Job =
  | { status: 'idle' }
  | { status: 'working'; done: number; total: number }
  | { status: 'done' }
  | { status: 'failed' }
  | { status: 'empty' };

const short = (date: string) => formatCentralDateKey(date, { month: 'short', day: 'numeric' });

export function DataDownloads({ places, builtOn }: { places: Place[]; builtOn: string }) {
  const [today, setToday] = useState<string | null>(null);
  const [archive, setArchive] = useState<LoadState<ArchiveDates>>({ status: 'loading' });
  const [chosenRange, setRange] = useState<Range | null>(null);
  const [chosen, setChosen] = useState<string[]>([]);
  const [format, setFormat] = useState<DownloadFormat>('csv');
  const [job, setJob] = useState<Job>({ status: 'idle' });

  useEffect(() => {
    const now = toCentralTime().date;
    setToday(now);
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

  useEffect(() => {
    if (job.status !== 'done') return;
    const timer = setTimeout(() => setJob({ status: 'idle' }), 2200);
    return () => clearTimeout(timer);
  }, [job.status]);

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

  const day = today ?? builtOn;
  const loading = today === null || available === null;
  const first = minDate(
    archive.status === 'ready'
      ? (archive.value.partial[0] ?? ARCHIVE_FIRST_DATE)
      : ARCHIVE_FIRST_DATE,
    LAYOUT_FIRST_DATE,
  );
  const last = archive.status === 'ready' ? (archive.value.full.at(-1) ?? day) : day;
  const range: Range = chosenRange ?? {
    kind: 'days',
    from: addDaysToKey(day, -6),
    to: day,
    anchor: null,
  };

  const picked =
    range.kind === 'days' && available !== null
      ? datesInRange(range.from, range.to).filter((date) => available.has(date))
      : [];
  const tooMany = picked.length > MAX_DAYS;
  const pickedPartial = picked.some((date) => partial.has(date));
  const presets = [
    { label: 'Today', from: day, to: day },
    { label: 'Last 7 Days', from: addDaysToKey(day, -6), to: day },
    { label: 'Last 30 Days', from: addDaysToKey(day, -29), to: day },
    { label: 'Coming Days', from: addDaysToKey(day, 1), to: last },
  ];

  const pick = (date: string) => setRange(pickDay(range, date));

  const run = async () => {
    if (range.kind !== 'days') return;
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
      setJob({ status: 'done' });
    } catch {
      setJob({ status: 'failed' });
    }
  };

  const label = (() => {
    switch (job.status) {
      case 'working':
        return `Getting ${job.done} of ${job.total} days…`;
      case 'done':
        return 'Downloaded';
      case 'idle':
      case 'failed':
      case 'empty':
        if (loading || picked.length === 0) return 'Download';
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
                pressed={
                  range.kind === 'days' && range.from === preset.from && range.to === preset.to
                }
                onClick={() =>
                  setRange({ kind: 'days', from: preset.from, to: preset.to, anchor: null })
                }
              >
                {preset.label}
              </ToggleChip>
            ))}
          </div>
          <span className="text-muted text-sm font-semibold">
            {range.kind === 'none'
              ? ''
              : range.from === range.to
                ? short(range.from)
                : `${short(range.from)} to ${short(range.to)}`}
          </span>
        </div>
        <ArchiveCalendar
          first={first}
          last={maxDate(last, addDaysToKey(day, LAYOUT_DAYS_AHEAD))}
          today={day}
          available={available}
          partial={partial}
          range={range}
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
            aria-busy={job.status === 'working'}
            className={`press bg-accent relative flex h-13 items-center justify-center gap-2 overflow-hidden rounded-full text-base font-bold text-white ${job.status === 'working' ? '' : 'disabled:opacity-50'}`}
          >
            {job.status === 'working' && (
              <span
                aria-hidden
                className="absolute inset-y-0 left-0 bg-white/20 transition-[width] duration-300 ease-out"
                style={{ width: `${job.total > 0 ? (job.done / job.total) * 100 : 0}%` }}
              />
            )}
            {job.status === 'done' ? (
              <Check
                key="done"
                size={18}
                strokeWidth={2.5}
                className="animate-pop-in relative"
                aria-hidden
              />
            ) : (
              <Download key="download" size={18} className="relative" aria-hidden />
            )}
            <span className="relative tabular-nums">{label}</span>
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

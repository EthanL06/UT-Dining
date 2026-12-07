import {
  isValidCustomSpan,
  settleInterval,
  TRAFFIC_METRICS,
  type TrafficInterval,
  type TrafficMetric,
  type TrafficRange,
  type TrafficSelection,
} from '@ut-dining/core';

export type TrafficParams = Record<string, string | string[] | undefined>;

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

const RANGES: TrafficRange[] = ['24h', '7d', '30d', '90d', 'custom'];
const INTERVALS: TrafficInterval[] = ['hour', 'day', 'week'];

export const parseTrafficParams = (params: TrafficParams, today: string): TrafficSelection => {
  const range = RANGES.find((candidate) => candidate === first(params.range)) ?? '7d';
  const from = first(params.from);
  const to = first(params.to);
  const place = first(params.place)?.trim() || null;
  const custom =
    range === 'custom' && from && to && isValidCustomSpan(from, to, today) ? { from, to } : null;
  const base: TrafficSelection = custom
    ? { range: 'custom', interval: 'day', ...custom, place }
    : { range: range === 'custom' ? '7d' : range, interval: 'hour', place };
  const asked = INTERVALS.find((candidate) => candidate === first(params.interval));
  const preferred: TrafficInterval =
    asked ?? (base.range === '7d' || base.range === '24h' ? 'hour' : 'day');
  return { ...base, interval: settleInterval({ ...base, interval: preferred }, today) };
};

export const parseTrafficMetric = (params: TrafficParams): TrafficMetric =>
  TRAFFIC_METRICS.find((metric) => metric.id === first(params.metric))?.id ?? 'people';

export const trafficSearch = (selection: TrafficSelection, metric: TrafficMetric) => {
  const search = new URLSearchParams({ range: selection.range, interval: selection.interval });
  if (selection.range === 'custom' && selection.from && selection.to) {
    search.set('from', selection.from);
    search.set('to', selection.to);
  }
  if (selection.place) search.set('place', selection.place);
  if (metric !== 'people') search.set('metric', metric);
  return `?${search.toString()}`;
};

'use client';
import {
  Box,
  Card,
  Checkbox,
  Group,
  SegmentedControl,
  SimpleGrid,
  Stack,
  Text,
  Title,
  UnstyledButton,
} from '@mantine/core';
import { DatePickerInput } from '@mantine/dates';
import {
  allowedIntervals,
  formatDelta,
  formatTrafficCount,
  type MetricSeries,
  metricSeries,
  type RankedName,
  type ReadyTrafficReport,
  sourceNotice,
  spanDays,
  TRAFFIC_INTERVAL_LABELS,
  TRAFFIC_METRICS,
  TRAFFIC_RANGES,
  type TrafficInterval,
  type TrafficMetric,
  type TrafficRange,
  type TrafficSelection,
  trafficDelta,
  trafficSpan,
} from '@ut-dining/core';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { fetchLiveTraffic } from '@/app/(private)/dashboard/traffic/live-action';
import { cn } from '@/lib/utils';
import { LiveNow } from './live-now';
import { TrafficChart } from './traffic-chart';
import { TrafficHeatmap } from './traffic-heatmap';
import { trafficSearch } from './traffic-utils';

interface TrafficShellProps {
  selection: TrafficSelection;
  metric: TrafficMetric;
  report: ReadyTrafficReport;
  today: string;
  places: string[];
}

const metricTotal = (source: MetricSeries) =>
  source.status === 'ready' && source.series.total !== null
    ? formatTrafficCount(source.series.total)
    : '–';

const metricDelta = (source: MetricSeries) =>
  source.status === 'ready' ? trafficDelta(source.series.total, source.series.previousTotal) : null;

function RankedList({ rows, tone }: { rows: RankedName[]; tone: 'brand' | 'gray' }) {
  const top = Math.max(1, ...rows.map((row) => row.views));
  if (rows.length === 0) {
    return (
      <Text fz="sm" c="dimmed">
        Nobody opened one in this range.
      </Text>
    );
  }
  return (
    <Stack gap={4}>
      {rows.map((row) => (
        <Box key={row.name} className="relative flex justify-between rounded-md px-2.5 py-1.5">
          <Box
            className={cn(
              'absolute inset-y-0 left-0 rounded-md',
              tone === 'brand' ? 'bg-UTColors-50' : 'bg-gray-100',
            )}
            style={{ width: `${(row.views / top) * 100}%` }}
          />
          <Text fz="sm" className="relative truncate pr-3">
            {row.name}
          </Text>
          <Text fz="sm" c="dimmed" className="relative tabular-nums">
            {formatTrafficCount(row.views)}
          </Text>
        </Box>
      ))}
    </Stack>
  );
}

export function TrafficShell({ selection, metric, report, today, places }: TrafficShellProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [shown, setShown] = useState(metric);
  const [compare, setCompare] = useState(true);
  const [customDraft, setCustomDraft] = useState<[string | null, string | null]>([null, null]);

  const go = (next: TrafficSelection) =>
    startTransition(() =>
      router.push(`/dashboard/traffic${trafficSearch(next, shown)}`, { scroll: false }),
    );

  const showMetric = (next: TrafficMetric) => {
    setShown(next);
    window.history.replaceState(null, '', `/dashboard/traffic${trafficSearch(selection, next)}`);
  };

  const span = trafficSpan(selection, today);
  const intervals = allowedIntervals(selection.range, spanDays(span.from, span.to));
  const shownSource = metricSeries(report, shown);
  const shownLabel = TRAFFIC_METRICS.find((entry) => entry.id === shown)?.label ?? '';
  const notice = sourceNotice(shownSource);
  const app = report.app;

  return (
    <Stack
      gap="lg"
      className={cn('transition-opacity', pending && 'opacity-60')}
      aria-busy={pending}
    >
      <Group justify="space-between" wrap="wrap" gap="sm">
        <Group gap="md" wrap="wrap">
          <Title order={1}>Traffic</Title>
          <LiveNow load={fetchLiveTraffic} />
        </Group>
        <Group gap="sm" wrap="wrap">
          <SegmentedControl
            size="sm"
            value={selection.range}
            onChange={(range) =>
              go({
                range: range as TrafficRange,
                interval: selection.interval,
                place: selection.place,
              })
            }
            data={TRAFFIC_RANGES.map((range) => ({ value: range.id, label: range.label }))}
          />
          <DatePickerInput
            type="range"
            size="sm"
            w={230}
            aria-label="Dates"
            maxDate={today}
            value={customDraft[0] && !customDraft[1] ? customDraft : [span.from, span.to]}
            valueFormat="MMM D, YYYY"
            onChange={(value) => {
              const [from, to] = value as [string | null, string | null];
              setCustomDraft([from, to]);
              if (from && to)
                go({ range: 'custom', interval: 'day', from, to, place: selection.place });
            }}
          />
        </Group>
      </Group>

      <Card withBorder radius="md" padding={0}>
        <SimpleGrid cols={{ base: 2, md: 4 }} spacing={0} className="border-b border-gray-200">
          {TRAFFIC_METRICS.map((entry) => {
            const source = metricSeries(report, entry.id);
            const delta = metricDelta(source);
            const active = entry.id === shown;
            return (
              <UnstyledButton
                key={entry.id}
                onClick={() => showMetric(entry.id)}
                aria-pressed={active}
                className={cn(
                  'border-r border-gray-100 px-5 py-4 text-left',
                  active
                    ? 'bg-UTColors-50 shadow-[inset_0_-3px_0_var(--mantine-color-UTColors-7)]'
                    : 'hover:bg-gray-50',
                )}
              >
                <Text fz={12} fw={600} c="dimmed" tt="uppercase" className="tracking-wide">
                  {entry.label}
                </Text>
                <Text fz={26} fw={700} mt={4} className="tabular-nums">
                  {metricTotal(source)}
                </Text>
                <Text
                  fz={12}
                  fw={500}
                  c={delta === null ? 'dimmed' : delta >= 0 ? 'green.8' : 'red.8'}
                  mt={2}
                >
                  {formatDelta(delta)}
                </Text>
              </UnstyledButton>
            );
          })}
        </SimpleGrid>
        <Box p="lg">
          <Group justify="space-between" mb="sm" wrap="wrap" gap="sm">
            <Group gap="md">
              <Group gap={6}>
                <Box className="bg-UTColors-700 h-[3px] w-3.5 rounded-sm" />
                <Text fz="xs" c="dimmed">
                  {shownLabel}
                </Text>
              </Group>
              {compare && (
                <Group gap={6}>
                  <Box className="w-3.5 border-t-2 border-dashed border-gray-500" />
                  <Text fz="xs" c="dimmed">
                    Previous period
                  </Text>
                </Group>
              )}
            </Group>
            <Group gap="sm">
              <Checkbox
                size="xs"
                label="Compare"
                checked={compare}
                onChange={(event) => setCompare(event.currentTarget.checked)}
              />
              <SegmentedControl
                size="xs"
                value={selection.interval}
                onChange={(value) => go({ ...selection, interval: value as TrafficInterval })}
                data={(['hour', 'day', 'week'] as const).map((interval) => ({
                  value: interval,
                  label: TRAFFIC_INTERVAL_LABELS[interval],
                  disabled: !intervals.includes(interval),
                }))}
              />
            </Group>
          </Group>
          {shownSource.status === 'ready' ? (
            <TrafficChart
              key={`${shown}-${report.checkedAt}`}
              label={shownLabel}
              series={shownSource.series}
              buckets={report.buckets}
              interval={report.interval}
              compare={compare}
            />
          ) : (
            <Box h={324} className="flex items-center justify-center rounded-md bg-gray-50 px-6">
              <Text fz="sm" c="dimmed" ta="center">
                {notice}
              </Text>
            </Box>
          )}
          {shown !== 'web' &&
            shownSource.status === 'ready' &&
            shownSource.series.current.some((value) => value === null) && (
              <Text fz="xs" c="dimmed" mt="xs">
                Gray days have no data. PostHog stopped recording when the free monthly limit ran
                out.
              </Text>
            )}
        </Box>
      </Card>

      <Card withBorder radius="md" padding="lg">
        <Title order={3} fz="md" mb="sm">
          When people open the app
        </Title>
        {app.status === 'ready' ? (
          <TrafficHeatmap
            cells={app.heatmap.cells}
            place={selection.place ?? null}
            places={places}
            onPlace={(place) => go({ ...selection, place })}
          />
        ) : (
          <Text fz="sm" c="dimmed" mih={290}>
            {sourceNotice(metricSeries(report, 'people'))}
          </Text>
        )}
      </Card>

      <SimpleGrid cols={{ base: 1, md: 2 }}>
        <Card withBorder radius="md" padding="lg">
          <Title order={3} fz="md" mb="sm">
            Top places
          </Title>
          <RankedList rows={app.status === 'ready' ? app.places : []} tone="brand" />
        </Card>
        <Card withBorder radius="md" padding="lg">
          <Title order={3} fz="md" mb="sm">
            Most viewed dishes
          </Title>
          <RankedList rows={app.status === 'ready' ? app.dishes : []} tone="gray" />
        </Card>
      </SimpleGrid>
    </Stack>
  );
}

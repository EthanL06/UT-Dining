'use client';
import { Box, Group, Stack, Text } from '@mantine/core';
import {
  axisTicks,
  bucketLabel,
  chartPaths,
  formatTrafficCount,
  hoverIndexAt,
  niceMax,
  pointFraction,
  type TrafficInterval,
  type TrafficSeries,
  valueTicks,
} from '@ut-dining/core';
import { type PointerEvent, useState } from 'react';

const WIDTH = 1000;
const HEIGHT = 300;

interface TrafficChartProps {
  label: string;
  series: TrafficSeries;
  buckets: string[];
  interval: TrafficInterval;
  compare: boolean;
}

const valueText = (value: number | null | undefined) =>
  value === null || value === undefined ? 'No data' : formatTrafficCount(value);

export function TrafficChart({ label, series, buckets, interval, compare }: TrafficChartProps) {
  const [hover, setHover] = useState<number | null>(null);
  const count = buckets.length;
  const previous = series.previous.slice(0, count);
  const max = niceMax(compare ? [...series.current, ...previous] : series.current);
  const current = chartPaths(series.current, max, WIDTH, HEIGHT);
  const before = chartPaths(previous, max, WIDTH, HEIGHT);
  const ticks = axisTicks(buckets, interval);
  const gapWidth = count > 1 ? WIDTH / (count - 1) : WIDTH;

  const onMove = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    setHover(hoverIndexAt((event.clientX - box.left) / box.width, count));
  };

  const hoverValue = hover === null ? null : series.current[hover];
  const left = hover === null ? 0 : pointFraction(hover, count) * 100;
  const top =
    hoverValue === null || hoverValue === undefined ? null : HEIGHT - (hoverValue / max) * HEIGHT;

  return (
    <Group gap={8} align="flex-start" wrap="nowrap">
      <Stack justify="space-between" h={HEIGHT} w={44} gap={0}>
        {valueTicks(max).map((tick) => (
          <Text key={tick} fz={11} c="dimmed" ta="right" className="leading-none tabular-nums">
            {formatTrafficCount(tick)}
          </Text>
        ))}
      </Stack>
      <Box className="min-w-0 flex-1">
        <Box
          className="relative cursor-crosshair touch-none"
          h={HEIGHT}
          onPointerMove={onMove}
          onPointerDown={onMove}
          onPointerLeave={() => setHover(null)}
          role="img"
          aria-label={`${label}: ${buckets
            .map(
              (bucket, index) =>
                `${bucketLabel(bucket, interval)} ${valueText(series.current[index])}`,
            )
            .join(', ')}`}
        >
          <svg
            width="100%"
            height={HEIGHT}
            viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
            preserveAspectRatio="none"
            aria-hidden="true"
            className="block overflow-visible"
          >
            {current.gaps.map((index) => (
              <rect
                key={index}
                x={Math.max(0, (index - 0.5) * gapWidth)}
                width={gapWidth}
                y={0}
                height={HEIGHT}
                className="fill-gray-100"
              />
            ))}
            {[0, HEIGHT / 3, (HEIGHT * 2) / 3, HEIGHT].map((y) => (
              <line
                key={y}
                x1={0}
                x2={WIDTH}
                y1={y}
                y2={y}
                vectorEffect="non-scaling-stroke"
                className="stroke-gray-200"
              />
            ))}
            <path d={current.area} className="fill-UTColors-600 opacity-10" />
            {compare && (
              <path
                d={before.line}
                fill="none"
                strokeWidth={1.5}
                strokeDasharray="5 5"
                vectorEffect="non-scaling-stroke"
                className="stroke-gray-500"
              />
            )}
            <path
              d={current.line}
              fill="none"
              strokeWidth={2.25}
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
              className="stroke-UTColors-700"
            />
          </svg>
          {hover !== null && (
            <>
              <Box
                className="pointer-events-none absolute top-0 bottom-0 w-px bg-gray-900 opacity-25"
                style={{ left: `${left}%` }}
              />
              {top !== null && (
                <Box
                  className="bg-UTColors-700 pointer-events-none absolute -mt-[5px] -ml-[5px] size-[10px] rounded-full border-2 border-white"
                  style={{ left: `${left}%`, top }}
                />
              )}
              <Box
                className="pointer-events-none absolute top-2 z-10 min-w-[160px] rounded-lg bg-gray-900 px-3 py-2 text-white shadow-lg"
                style={{
                  left: `${left}%`,
                  transform: left > 60 ? 'translateX(calc(-100% - 14px))' : 'translateX(14px)',
                }}
              >
                <Text fz="xs" c="gray.4">
                  {bucketLabel(buckets[hover] ?? '', interval)}
                </Text>
                <Group justify="space-between" gap="md" wrap="nowrap">
                  <Text fz="xs">{label}</Text>
                  <Text fz="xs" fw={700} className="tabular-nums">
                    {valueText(series.current[hover])}
                  </Text>
                </Group>
                {compare && (
                  <Group justify="space-between" gap="md" wrap="nowrap">
                    <Text fz="xs" c="gray.4">
                      Before
                    </Text>
                    <Text fz="xs" c="gray.4" className="tabular-nums">
                      {valueText(previous[hover])}
                    </Text>
                  </Group>
                )}
              </Box>
            </>
          )}
        </Box>
        <Box className="relative mt-1.5" h={18}>
          {ticks.map((tick) => (
            <Text
              key={tick.index}
              fz={11}
              c="dimmed"
              className="absolute -translate-x-1/2 whitespace-nowrap"
              style={{ left: `${tick.fraction * 100}%` }}
            >
              {tick.label}
            </Text>
          ))}
        </Box>
      </Box>
    </Group>
  );
}

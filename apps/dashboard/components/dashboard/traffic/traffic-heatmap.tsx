'use client';
import { Box, Group, Select, Text } from '@mantine/core';
import {
  busiestSlot,
  HEAT_LEVELS,
  heatCellLabel,
  heatLevel,
  trafficHourLabel,
  WEEKDAY_SHORT,
} from '@ut-dining/core';
import { useState } from 'react';
import { cn } from '@/lib/utils';

const LEVEL_CLASSES = [
  'bg-gray-100',
  'bg-UTColors-100',
  'bg-UTColors-300',
  'bg-UTColors-600',
  'bg-UTColors-900',
];
const AXIS_HOURS = [0, 3, 6, 9, 12, 15, 18, 21];

interface TrafficHeatmapProps {
  cells: number[][];
  place: string | null;
  places: string[];
  onPlace: (place: string | null) => void;
}

export function TrafficHeatmap({ cells, place, places, onPlace }: TrafficHeatmapProps) {
  const [hover, setHover] = useState<{ weekday: number; hour: number } | null>(null);
  const max = Math.max(0, ...cells.flat());
  const busiest = busiestSlot(cells);
  const readout = hover
    ? heatCellLabel(hover.weekday, hover.hour, cells[hover.weekday]?.[hover.hour] ?? 0)
    : busiest
      ? `Busiest: ${busiest.label}`
      : 'No visits in this range yet';

  return (
    <Box>
      <Group justify="space-between" mb="sm" wrap="wrap" gap="sm">
        <Text fz="sm" c="dimmed" className="tabular-nums" mih={20}>
          {readout}
        </Text>
        <Select
          aria-label="Place"
          size="xs"
          w={220}
          data={[
            { value: '', label: 'All places' },
            ...places.map((name) => ({ value: name, label: name })),
          ]}
          value={place ?? ''}
          allowDeselect={false}
          searchable
          onChange={(value) => onPlace(value || null)}
        />
      </Group>
      <Box
        className="grid grid-cols-[40px_minmax(0,1fr)] gap-x-1.5"
        role="img"
        aria-label={busiest ? `Busiest time ${busiest.label}` : 'No visits in this range yet'}
      >
        <Box className="grid grid-rows-[repeat(7,28px)] gap-[3px]">
          {WEEKDAY_SHORT.map((day) => (
            <Text key={day} fz="xs" c="dimmed" className="self-center">
              {day}
            </Text>
          ))}
        </Box>
        <Box
          className="grid auto-rows-[28px] grid-cols-[repeat(24,minmax(0,1fr))] gap-[3px]"
          onPointerLeave={() => setHover(null)}
        >
          {cells.flatMap((row, weekday) =>
            row.map((value, hour) => (
              <Box
                key={`${WEEKDAY_SHORT[weekday]}-${trafficHourLabel(hour)}`}
                onPointerEnter={() => setHover({ weekday, hour })}
                className={cn(
                  'rounded',
                  LEVEL_CLASSES[heatLevel(value, max)],
                  hover?.weekday === weekday &&
                    hover.hour === hour &&
                    'outline-2 outline-offset-1 outline-gray-900',
                )}
              />
            )),
          )}
        </Box>
        <span />
        <Box className="mt-1.5 grid grid-cols-8">
          {AXIS_HOURS.map((hour) => (
            <Text key={hour} fz={11} c="dimmed">
              {trafficHourLabel(hour).replace(':00', '')}
            </Text>
          ))}
        </Box>
      </Box>
      <Group gap={6} mt="sm">
        <Text fz={11} c="dimmed">
          Fewer
        </Text>
        {Array.from({ length: HEAT_LEVELS }, (_, level) => (
          <Box
            key={LEVEL_CLASSES[level]}
            className={cn('h-3 w-[18px] rounded-sm', LEVEL_CLASSES[level])}
          />
        ))}
        <Text fz={11} c="dimmed">
          More
        </Text>
      </Group>
    </Box>
  );
}

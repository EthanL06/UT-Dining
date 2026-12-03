import { Box, Card, Group, Progress, Stack, Text, Title, Tooltip } from '@mantine/core';
import { formatPercentShare, formatUsers, type UsersDay, type VersionShare } from '@ut-dining/core';
import type { ReactNode } from 'react';
import { formatDay } from '@/lib/status/format';

export function UsersCard({
  title,
  footer,
  children,
}: {
  title: string;
  footer?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Card withBorder radius="md" padding="lg">
      <Title order={3} fz="md" mb="sm">
        {title}
      </Title>
      {children}
      {footer && (
        <Text fz="xs" c="dimmed" mt="sm">
          {footer}
        </Text>
      )}
    </Card>
  );
}

export function CountCard({ label, value }: { label: string; value: number }) {
  return (
    <Card withBorder radius="md" padding="md">
      <Text fz="sm" c="dimmed" fw={500}>
        {label}
      </Text>
      <Text fz={30} fw={650} lh={1.2} mt={4}>
        {formatUsers(value)}
      </Text>
    </Card>
  );
}

const CHART_HEIGHT = 140;

export function DailyChart({ days }: { days: UsersDay[] }) {
  const peak = Math.max(1, ...days.map((day) => day.users));
  const first = days[0];
  const last = days.at(-1);
  return (
    <Stack gap={6}>
      <Group
        gap={4}
        align="flex-end"
        wrap="nowrap"
        h={CHART_HEIGHT}
        role="img"
        aria-label={days.map((day) => `${formatDay(day.date)}: ${day.users}`).join(', ')}
      >
        {days.map((day) => (
          <Tooltip key={day.date} label={`${formatDay(day.date)}: ${formatUsers(day.users)}`}>
            <Box
              flex={1}
              h={Math.max(2, Math.round((day.users / peak) * CHART_HEIGHT))}
              bg={day === last ? 'UTColors.6' : 'UTColors.2'}
              style={{ borderRadius: '3px 3px 0 0' }}
            />
          </Tooltip>
        ))}
      </Group>
      {first && last && (
        <Group justify="space-between">
          <Text fz="xs" c="dimmed">
            {formatDay(first.date)}
          </Text>
          <Text fz="xs" c="dimmed">
            {formatDay(last.date)}: {formatUsers(last.users)}
          </Text>
        </Group>
      )}
    </Stack>
  );
}

export function ShareRow({ share }: { share: VersionShare }) {
  return (
    <Stack gap={4} py={6}>
      <Group justify="space-between" wrap="nowrap">
        <Text fz="sm" fw={600} ff="monospace">
          {share.version}
        </Text>
        <Text fz="sm" c="dimmed">
          {formatUsers(share.users)} · {formatPercentShare(share.percent)}
        </Text>
      </Group>
      <Progress value={share.percent} color="UTColors" size="sm" radius="xl" />
    </Stack>
  );
}

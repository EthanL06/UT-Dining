'use client';

import {
  Anchor,
  Badge,
  Button,
  Card,
  Group,
  SimpleGrid,
  Stack,
  Text,
  Title,
  UnstyledButton,
} from '@mantine/core';
import Link from 'next/link';
import { ReportActions } from '@/components/dashboard/reports/report-actions';
import {
  countByKind,
  groupReports,
  groupSummary,
  type ReportRow,
  type ReportStatus,
  reportHeadline,
  weeklyHours,
} from '@/lib/reports/reports';
import { formatCentralDateTime, formatDay, formatRelative } from '@/lib/status/format';

const STATUS_LABELS = { open: 'Open', resolved: 'Resolved', dismissed: 'Dismissed' } as const;

const href = (status: string, group?: string) =>
  `/dashboard/reports?status=${status}${group ? `&group=${encodeURIComponent(group)}` : ''}`;

export interface ReportPlace {
  regular_service_hours: unknown;
  address: string | null;
  updated_at: string | null;
}

export function ReportsView({
  reports,
  status,
  selectedKey,
  place,
  error,
}: {
  reports: ReportRow[];
  status: ReportStatus;
  selectedKey: string | undefined;
  place: ReportPlace | null;
  error: { message: string } | null;
}) {
  const groups = groupReports(reports);
  const kinds = countByKind(reports);
  const selected = groups.find((group) => group.key === selectedKey) ?? groups[0] ?? null;

  return (
    <Stack py="md" px="lg" gap="lg" maw={1280}>
      <Group justify="space-between" align="flex-end">
        <Stack gap={4}>
          <Title order={1}>Reports</Title>
          <Text c="dimmed">What people say is wrong in the app. Fix the place, then resolve.</Text>
        </Stack>
        <Group gap={6}>
          {(['open', 'resolved', 'dismissed'] as const).map((value) => (
            <Button
              key={value}
              component={Link}
              href={href(value)}
              size="xs"
              radius="xl"
              variant={value === status ? 'filled' : 'default'}
              color={value === status ? 'dark' : undefined}
            >
              {STATUS_LABELS[value]}
              {value === status ? ` ${reports.length}` : ''}
            </Button>
          ))}
        </Group>
      </Group>

      {error && (
        <Card withBorder radius="md" bg="red.0">
          <Text fz="sm">
            Couldn't load reports: {error.message}. Apply migration 20261203020000_data_reports to
            this Supabase project.
          </Text>
        </Card>
      )}

      {!error && groups.length === 0 && (
        <Card withBorder radius="md" padding="xl">
          <Text fw={600}>No {STATUS_LABELS[status].toLowerCase()} reports</Text>
          <Text fz="sm" c="dimmed">
            {status === 'open'
              ? 'Reports people send from a place, a menu or a dish in the app show up here.'
              : 'Reports you mark this way show up here.'}
          </Text>
        </Card>
      )}

      {groups.length > 0 && selected && (
        <SimpleGrid cols={{ base: 1, md: 2 }} spacing="lg">
          <Card withBorder radius="md" padding={0}>
            <Group gap={6} p="md" style={{ borderBottom: '1px solid var(--mantine-color-gray-2)' }}>
              {kinds.map((kind) => (
                <Badge key={kind.kind} variant="light" color="gray" radius="xl">
                  {kind.label} {kind.count}
                </Badge>
              ))}
            </Group>
            {groups.map((group) => {
              const active = group.key === selected.key;
              return (
                <UnstyledButton
                  key={group.key}
                  component={Link}
                  href={href(status, group.key)}
                  px="md"
                  py="sm"
                  display="block"
                  bg={active ? 'UTColors.0' : undefined}
                  style={{
                    borderLeft: `3px solid ${active ? 'var(--mantine-color-UTColors-7)' : 'transparent'}`,
                    borderBottom: '1px solid var(--mantine-color-gray-1)',
                  }}
                >
                  <Group justify="space-between" wrap="nowrap">
                    <Text fw={600}>{group.locationName}</Text>
                    <Text fz="xs" c="dimmed">
                      {formatRelative(group.latestAt)}
                    </Text>
                  </Group>
                  <Text fz="sm">
                    {group.kindLabel}
                    {group.reports.length > 1 ? ` · ${group.reports.length} reports` : ''}
                  </Text>
                  <Text fz="sm" c="dimmed" lineClamp={1}>
                    {groupSummary(group)}
                  </Text>
                </UnstyledButton>
              );
            })}
          </Card>

          <Stack gap="md">
            <Group justify="space-between" align="flex-start" wrap="nowrap">
              <Stack gap={2}>
                <Title order={2} fz="h3">
                  {selected.locationName}: {selected.kindLabel.toLowerCase()}
                </Title>
                <Text fz="sm" c="dimmed">
                  {selected.reports.length} {selected.reports.length === 1 ? 'report' : 'reports'}{' '}
                  from {selected.people} {selected.people === 1 ? 'person' : 'people'} · newest{' '}
                  {formatRelative(selected.latestAt)}
                </Text>
              </Stack>
              <ReportActions ids={selected.reports.map((report) => report.id)} status={status} />
            </Group>

            <Card withBorder radius="md" padding="lg">
              <Text fz="xs" fw={700} c="dimmed" tt="uppercase" mb="sm">
                What people said
              </Text>
              <Stack gap="sm">
                {selected.reports.map((report, index) => (
                  <Stack
                    key={report.id}
                    gap={2}
                    pt={index === 0 ? 0 : 'sm'}
                    style={{
                      borderTop: index === 0 ? undefined : '1px solid var(--mantine-color-gray-1)',
                    }}
                  >
                    <Group justify="space-between" wrap="nowrap">
                      <Text fz="sm" fw={500}>
                        {reportHeadline(report)}
                      </Text>
                      <Text fz="xs" c="dimmed" style={{ whiteSpace: 'nowrap' }}>
                        {formatCentralDateTime(report.created_at)}
                      </Text>
                    </Group>
                    {report.note ? (
                      <Text fz="sm">"{report.note}"</Text>
                    ) : (
                      <Text fz="sm" c="dimmed">
                        No note
                      </Text>
                    )}
                    <Text fz="xs" c="dimmed">
                      {[
                        report.meal,
                        report.menu_date ? formatDay(report.menu_date) : null,
                        report.app_version ? `app ${report.app_version}` : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </Text>
                  </Stack>
                ))}
              </Stack>
            </Card>

            <Card withBorder radius="md" padding="lg">
              <Group justify="space-between" mb="sm">
                <Text fz="xs" fw={700} c="dimmed" tt="uppercase">
                  What the app shows
                </Text>
                <Anchor component={Link} href="/dashboard" fz="sm">
                  Edit in Locations
                </Anchor>
              </Group>
              {place ? (
                <Stack gap={6}>
                  {weeklyHours(place.regular_service_hours).map((entry) => (
                    <Group key={entry.day} justify="space-between" fz="sm">
                      <Text fz="sm">{entry.day}</Text>
                      <Text fz="sm" c={entry.hours === 'Closed' ? 'dimmed' : undefined}>
                        {entry.hours}
                      </Text>
                    </Group>
                  ))}
                  <Group justify="space-between" mt="xs">
                    <Text fz="sm">Address</Text>
                    <Text fz="sm">{place.address || 'None'}</Text>
                  </Group>
                  <Text fz="xs" c="dimmed" mt="xs">
                    Last changed {formatRelative(place.updated_at)}
                  </Text>
                </Stack>
              ) : (
                <Text fz="sm" c="dimmed">
                  This place isn't in the app anymore.
                </Text>
              )}
            </Card>
          </Stack>
        </SimpleGrid>
      )}
    </Stack>
  );
}

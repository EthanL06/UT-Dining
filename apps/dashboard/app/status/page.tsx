import { Box, Container, Group, Paper, Stack, Text, Title, Tooltip } from '@mantine/core';
import type { Metadata } from 'next';
import Image from 'next/image';
import { HEALTH_COLOR, HealthDot } from '@/components/status/health';
import { formatCentralDateTime, formatDay } from '@/lib/status/format';
import type { DayHealth, Health } from '@/lib/status/menu-health';
import { getPublicSummary, STATUS_LABEL } from '@/lib/status/public-summary';
import { STATUS_SITE_URL } from '@/lib/status/site';

export const revalidate = 120;

const STATUS_DESCRIPTION =
  'Live status of UT Dining: whether menus for UT Austin dining halls are posted and up to date, whether restaurant and food truck hours are current, and whether the UT Dining app and website are working right now.';

export const metadata: Metadata = {
  metadataBase: new URL(STATUS_SITE_URL),
  title: 'UT Dining Status',
  description: STATUS_DESCRIPTION,
  applicationName: 'UT Dining',
  keywords: ['UT Dining status', 'UT Austin dining', 'dining hall menus', 'UT Dining app'],
  alternates: { canonical: '/' },
  robots: { index: true, follow: true },
  openGraph: {
    type: 'website',
    url: '/',
    siteName: 'UT Dining',
    title: 'UT Dining Status',
    description: STATUS_DESCRIPTION,
    images: [{ url: '/logo.png', width: 96, height: 96, alt: 'UT Dining' }],
  },
  twitter: {
    card: 'summary',
    title: 'UT Dining Status',
    description: STATUS_DESCRIPTION,
    images: ['/logo.png'],
  },
};

const BANNER_TEXT: Record<Health, string> = {
  operational: 'Everything is working',
  degraded: "Some things aren't working right now",
  outage: 'UT Dining is having trouble right now',
  unknown: "We couldn't check everything just now",
};

const dayTooltip = (day: DayHealth) => {
  if (day.expected === 0) return `${formatDay(day.date)}: every dining hall closed`;
  if (day.missing.length === 0) return `${formatDay(day.date)}: every menu posted`;
  return `${formatDay(day.date)}: ${day.loaded} of ${day.expected} menus posted`;
};

const dayColor = (day: DayHealth) => {
  if (day.health === 'unknown') return 'var(--mantine-color-gray-3)';
  if (day.complete) return 'var(--mantine-color-teal-5)';
  if (day.loaded === 0) return 'var(--mantine-color-gray-4)';
  return 'var(--mantine-color-teal-2)';
};

export default async function PublicStatusPage() {
  const { overall, components, menus } = await getPublicSummary();
  const notes = menus.history.filter((day) => day.health !== 'unknown' && !day.complete);

  return (
    <Box mih="100vh" bg="gray.0" py={48}>
      <Container size={680}>
        <Stack gap="xl">
          <Group gap="sm">
            <Image src="/logo.png" alt="" width={36} height={36} />
            <Title order={1} fz={22} fw={600}>
              UT Dining Status
            </Title>
          </Group>

          <Paper
            radius="md"
            p="lg"
            bg={`${HEALTH_COLOR[overall]}.6`}
            c="white"
            data-testid="status-banner"
          >
            <Text fw={600} fz="lg">
              {BANNER_TEXT[overall]}
            </Text>
          </Paper>

          <Paper radius="md" withBorder>
            {components.map((component, index) => (
              <Group
                key={component.name}
                justify="space-between"
                wrap="nowrap"
                p="md"
                style={
                  index > 0 ? { borderTop: '1px solid var(--mantine-color-gray-2)' } : undefined
                }
              >
                <Stack gap={2}>
                  <Text fw={600}>{component.name}</Text>
                  <Text fz="sm" c="dimmed">
                    {component.description}
                  </Text>
                  {component.note && (
                    <Text fz="xs" c="dimmed" data-testid={`note-${component.id}`}>
                      {component.note}
                    </Text>
                  )}
                </Stack>
                <Group gap={8} wrap="nowrap">
                  <HealthDot health={component.health} />
                  <Text fz="sm" c={`${HEALTH_COLOR[component.health]}.8`} fw={500}>
                    {STATUS_LABEL[component.health]}
                  </Text>
                </Group>
              </Group>
            ))}
          </Paper>

          {menus.history.length > 0 && (
            <Paper radius="md" withBorder p="md">
              <Stack gap="sm">
                <Group justify="space-between">
                  <Text fw={600}>Menus over the last 14 days</Text>
                  <Text fz="sm" c="dimmed">
                    Every menu posted on{' '}
                    {menus.history.filter((day) => day.health !== 'unknown' && day.complete).length}{' '}
                    of {menus.history.filter((day) => day.health !== 'unknown').length} days
                  </Text>
                </Group>
                <Group gap={4} wrap="nowrap">
                  {menus.history.map((day) => (
                    <Tooltip key={day.date} label={dayTooltip(day)} withArrow>
                      <Box
                        h={36}
                        style={{
                          flex: 1,
                          borderRadius: 4,
                          backgroundColor: dayColor(day),
                        }}
                      />
                    </Tooltip>
                  ))}
                </Group>
                <Group justify="space-between">
                  <Text fz="xs" c="dimmed">
                    {formatDay(menus.history[0].date)}
                  </Text>
                  <Text fz="xs" c="dimmed">
                    Today
                  </Text>
                </Group>
              </Stack>
            </Paper>
          )}

          <Stack gap="sm">
            <Stack gap={2}>
              <Text fw={600}>Days without a menu</Text>
              <Text fz="sm" c="dimmed">
                When UT doesn't post a menu for a dining hall that's normally open, it's usually
                closed for a break or holiday.
              </Text>
            </Stack>
            {notes.length === 0 ? (
              <Text fz="sm" c="dimmed">
                Every open dining hall had a menu in the last 14 days.
              </Text>
            ) : (
              notes
                .slice()
                .reverse()
                .map((day) => (
                  <Paper key={day.date} radius="md" withBorder p="md">
                    <Group gap={8} mb={4} align="baseline">
                      <Text fw={600} fz="sm">
                        {day.loaded === 0
                          ? 'No menus posted'
                          : `${day.missing.length} of ${day.expected} without a menu`}
                      </Text>
                      <Text fz="sm" c="dimmed">
                        {formatDay(day.date)}
                      </Text>
                    </Group>
                    <Text fz="sm" c="dimmed">
                      {day.loaded === 0
                        ? "UT didn't post a menu for any dining hall."
                        : day.missing.join(', ')}
                    </Text>
                  </Paper>
                ))
            )}
          </Stack>

          <Text fz="xs" c="dimmed" ta="center">
            Last checked {formatCentralDateTime(new Date())} Central. Updates every few minutes.
          </Text>
        </Stack>
      </Container>
    </Box>
  );
}

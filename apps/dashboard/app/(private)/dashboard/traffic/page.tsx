import { Card, Stack, Text } from '@mantine/core';
import { type TrafficReport, toCentralTime, trafficRequest } from '@ut-dining/core';
import { TrafficShell } from '@/components/dashboard/traffic/traffic-shell';
import {
  parseTrafficMetric,
  parseTrafficParams,
  type TrafficParams,
} from '@/components/dashboard/traffic/traffic-utils';
import { formatCentralDateTime } from '@/lib/status/format';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export default async function TrafficPage({
  searchParams,
}: {
  searchParams: Promise<TrafficParams>;
}) {
  const params = await searchParams;
  const today = toCentralTime().date;
  const selection = parseTrafficParams(params, today);
  const supabase = await createClient();
  const [{ data: report, error }, { data: halls }] = await Promise.all([
    supabase.functions.invoke<TrafficReport>('admin-tools', {
      body: trafficRequest(selection, today),
    }),
    supabase.from('location').select('name').eq('has_menus', true).order('name'),
  ]);
  const places = (halls ?? [])
    .map((hall) => hall.name)
    .filter((name): name is string => Boolean(name));

  return (
    <Stack component="main" py="md" px="lg" gap="lg" maw={1280}>
      {report?.status === 'ready' ? (
        <>
          <TrafficShell
            selection={selection}
            metric={parseTrafficMetric(params)}
            report={report}
            today={today}
            places={places}
          />
          <Text fz="xs" c="dimmed">
            App numbers from PostHog, website views from Cloudflare. Checked{' '}
            {formatCentralDateTime(report.checkedAt)} Central.
          </Text>
        </>
      ) : (
        <Card withBorder radius="md" bg="red.0">
          <Text fz="sm">
            {report?.status === 'unknown_place'
              ? "That place isn't in the dashboard anymore. Pick another one."
              : error
                ? "The admin-tools function didn't answer. Deploy it to this Supabase project and try again."
                : 'Traffic could not load. Try again in a minute.'}
          </Text>
        </Card>
      )}
    </Stack>
  );
}

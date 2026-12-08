import {
  allowedIntervals,
  bucketLabel,
  busiestSlot,
  formatDelta,
  formatTrafficCount,
  liveView,
  metricSeries,
  type ReadyTrafficReport,
  settleInterval,
  sourceNotice,
  spanDays,
  TRAFFIC_METRICS,
  TRAFFIC_RANGES,
  type TrafficInterval,
  type TrafficMetric,
  type TrafficRange,
  toCentralTime,
  trafficDelta,
  trafficRequest,
  trafficSpan,
  trafficView,
} from '@ut-dining/core';
import { router } from 'expo-router';
import { Clock } from 'lucide-react-native';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { AdminScreen } from '~/components/admin/AdminScreen';
import { AdminError, AdminLoading } from '~/components/admin/AdminStates';
import { TrafficScrubChart } from '~/components/admin/TrafficScrubChart';
import { ActionRow, COLORS, InfoRow } from '~/components/qa/shared';
import { Chip } from '~/components/ui/Chip';
import { GroupedRow, GroupedSection } from '~/components/ui/Grouped';
import { SegmentedControl } from '~/components/ui/SegmentedControl';
import { SkeletonBar, SkeletonPulse } from '~/components/ui/Skeleton';
import { Text } from '~/components/ui/Text';
import { useAdminLive, useAdminTraffic } from '~/hooks/useAdmin';
import { formatAgo } from '~/utils/adminView';
import { useTheme } from '~/utils/theme';

const RANGE_TITLES: Record<TrafficRange, string> = {
  '24h': 'last 24 hours',
  '7d': 'last 7 days',
  '30d': 'last 30 days',
  '90d': 'last 90 days',
  custom: 'these days',
};

const INTERVAL_TITLES: Record<TrafficInterval, string> = {
  hour: 'Hourly',
  day: 'Daily',
  week: 'Weekly',
};

const ChartSkeleton = () => (
  <SkeletonPulse testID="admin-traffic-loading" label="Loading traffic">
    <View className="p-4">
      <SkeletonBar width={150} height={14} />
      <View className="mt-2">
        <SkeletonBar width={120} height={34} />
      </View>
      <View className="mt-3">
        <SkeletonBar width="100%" height={190} radius={12} />
      </View>
      <View className="mt-[18px]">
        <SkeletonBar width="100%" height={30} radius={8} />
      </View>
    </View>
  </SkeletonPulse>
);

const ChartCard = ({
  report,
  metric,
  range,
  interval,
  intervals,
  onInterval,
}: {
  report: ReadyTrafficReport;
  metric: TrafficMetric;
  range: TrafficRange;
  interval: TrafficInterval;
  intervals: TrafficInterval[];
  onInterval: (interval: TrafficInterval) => void;
}) => {
  const theme = useTheme();
  const [scrub, setScrub] = useState<number | null>(null);
  const source = metricSeries(report, metric);
  const label = TRAFFIC_METRICS.find((entry) => entry.id === metric)?.label ?? '';

  if (source.status !== 'ready') {
    return (
      <View className="h-[300px] items-center justify-center px-6">
        <Text variant="subheadline" tone="secondary" className="text-center">
          {sourceNotice(source)}
        </Text>
      </View>
    );
  }

  const { series } = source;
  const scrubbed = scrub === null ? null : series.current[scrub];
  const delta =
    scrub === null
      ? trafficDelta(series.total, series.previousTotal)
      : trafficDelta(scrubbed ?? null, series.previous[scrub] ?? null);
  const value = scrub === null ? series.total : scrubbed;

  return (
    <View className="p-4">
      <Text variant="footnote" tone="secondary" numberOfLines={1}>
        {scrub === null
          ? `${label}, ${RANGE_TITLES[range]}`
          : bucketLabel(report.buckets[scrub] ?? '', report.interval)}
      </Text>
      <View className="flex-row items-baseline gap-x-2">
        <Text variant="largeTitle" className="tabular-nums">
          {value === null || value === undefined ? 'No data' : formatTrafficCount(value)}
        </Text>
        <Text
          variant="subheadline"
          emphasized
          color={delta === null ? theme.secondaryLabel : delta >= 0 ? theme.success : theme.danger}
        >
          {formatDelta(delta)}
        </Text>
      </View>
      <View className="mt-3">
        <TrafficScrubChart
          key={`${metric}-${report.checkedAt}`}
          series={series}
          buckets={report.buckets}
          interval={report.interval}
          label={label}
          onScrub={setScrub}
        />
      </View>
      <View className="mt-4 flex-row items-center justify-between gap-x-3">
        <View className="flex-row items-center gap-x-2">
          <View
            className="w-3.5 border-t-2 border-dashed"
            style={{ borderColor: theme.tertiaryLabel }}
          />
          <Text variant="footnote" tone="secondary">
            Previous period
          </Text>
        </View>
        {intervals.length > 1 && (
          <View className="w-[150px]">
            <SegmentedControl
              testID="admin-traffic-interval"
              items={intervals.map((id) => ({ id, title: INTERVAL_TITLES[id] }))}
              selectedId={interval}
              onSelect={(id) => onInterval(id as TrafficInterval)}
            />
          </View>
        )}
      </View>
    </View>
  );
};

const Highlights = ({ report }: { report: ReadyTrafficReport }) => {
  const app = report.app;
  if (app.status !== 'ready') return null;
  const busiest = busiestSlot(app.heatmap.cells);
  return (
    <GroupedSection header="Highlights">
      <InfoRow isFirst label="Busiest Time" value={busiest?.label ?? 'Not enough data'} />
      <InfoRow label="Top Place" value={app.places[0]?.name ?? 'None yet'} />
      <InfoRow label="Most Viewed Dish" value={app.dishes[0]?.name ?? 'None yet'} />
    </GroupedSection>
  );
};

const LiveDot = ({ on }: { on: boolean }) => (
  <View
    className="size-2.5 rounded-full"
    style={{ backgroundColor: on ? COLORS.green : COLORS.gray }}
  />
);

const LiveNow = () => {
  const live = useAdminLive();
  const view = liveView(
    live.data
      ? { status: 'success', data: live.data }
      : live.isError
        ? { status: 'error' }
        : { status: 'pending' },
  );
  return (
    <GroupedSection header="Right Now">
      <GroupedRow
        testID="admin-traffic-live"
        isFirst
        leading={<LiveDot on={view.kind === 'ready'} />}
        title={
          view.kind === 'loading' ? (
            <SkeletonPulse label="Loading">
              <SkeletonBar width={170} height={16} />
            </SkeletonPulse>
          ) : (
            `${view.value} ${view.label}`
          )
        }
      />
    </GroupedSection>
  );
};

const TrafficScreen = () => {
  const today = toCentralTime().date;
  const [range, setRange] = useState<TrafficRange>('7d');
  const [interval, chooseInterval] = useState<TrafficInterval>('day');
  const [metric, setMetric] = useState<TrafficMetric>('people');
  const selection = { range, interval };
  const span = trafficSpan(selection, today);
  const intervals = allowedIntervals(range, spanDays(span.from, span.to));
  const settled = settleInterval(selection, today);
  const traffic = useAdminTraffic(trafficRequest({ range, interval: settled }, today));
  const view = trafficView(
    traffic.data
      ? { status: 'success', data: traffic.data }
      : traffic.isError
        ? { status: 'error' }
        : { status: 'pending' },
  );

  return (
    <AdminScreen
      title="Traffic"
      testID="admin-traffic-screen"
      refreshing={traffic.isRefetching && !traffic.isPlaceholderData}
      onRefresh={() => traffic.refetch()}
    >
      {() => (
        <>
          <LiveNow />
          <View className="mx-4 mb-3 flex-row">
            <SegmentedControl
              testID="admin-traffic-range"
              items={TRAFFIC_RANGES.map((entry) => ({ id: entry.id, title: entry.label }))}
              selectedId={range}
              onSelect={(id) => setRange(id as TrafficRange)}
            />
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerClassName="gap-x-2 px-4"
            className="mb-4 grow-0"
          >
            {TRAFFIC_METRICS.map((entry) => (
              <Chip
                key={entry.id}
                testID={`admin-traffic-metric-${entry.id}`}
                label={entry.label}
                role="radio"
                surface="card"
                selected={entry.id === metric}
                onPress={() => setMetric(entry.id)}
              />
            ))}
          </ScrollView>
          <GroupedSection
            footer={
              view.kind === 'ready'
                ? `From PostHog and Cloudflare. Checked ${formatAgo(view.report.checkedAt).toLowerCase()}.`
                : undefined
            }
          >
            <View style={{ opacity: traffic.isPlaceholderData ? 0.6 : 1 }}>
              {(() => {
                switch (view.kind) {
                  case 'loading':
                    return <ChartSkeleton />;
                  case 'error':
                  case 'unknown_place':
                    return (
                      <View className="h-[300px]">
                        <AdminError onRetry={() => traffic.refetch()} />
                      </View>
                    );
                  case 'ready':
                    return (
                      <ChartCard
                        report={view.report}
                        metric={metric}
                        range={range}
                        interval={settled}
                        intervals={intervals}
                        onInterval={chooseInterval}
                      />
                    );
                }
              })()}
            </View>
          </GroupedSection>
          {view.kind === 'loading' ? <AdminLoading rows={3} /> : null}
          {view.kind === 'ready' && <Highlights report={view.report} />}
          <GroupedSection>
            <ActionRow
              isFirst
              testID="admin-rush-hours"
              title="Rush Hours"
              subtitle="When each place gets busy"
              Icon={Clock}
              color={COLORS.orange}
              onPress={() => router.push('/settings/admin/rush-hours')}
            />
          </GroupedSection>
        </>
      )}
    </AdminScreen>
  );
};

export default TrafficScreen;

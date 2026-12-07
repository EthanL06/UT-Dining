import {
  busiestHourOn,
  busiestSlot,
  formatTrafficCount,
  quietestWeekday,
  rushHourBars,
  toCentralTime,
  trafficHourLabel,
  trafficRequest,
  trafficView,
  WEEKDAY_SHORT,
  weekdayPlural,
} from '@ut-dining/core';
import { useState } from 'react';
import { type GestureResponderEvent, ScrollView, View } from 'react-native';
import { AdminScreen } from '~/components/admin/AdminScreen';
import { AdminError, AdminLoading } from '~/components/admin/AdminStates';
import { InfoRow } from '~/components/qa/shared';
import { Chip } from '~/components/ui/Chip';
import { GroupedSection } from '~/components/ui/Grouped';
import { SkeletonBar, SkeletonPulse } from '~/components/ui/Skeleton';
import { Text } from '~/components/ui/Text';
import { useAdminPlaces, useAdminTraffic } from '~/hooks/useAdmin';
import { haptics } from '~/utils/haptics';
import { useTheme } from '~/utils/theme';

const BAR_HEIGHT = 170;
const WEEKDAY_INDEX: Record<string, number> = {
  monday: 0,
  tuesday: 1,
  wednesday: 2,
  thursday: 3,
  friday: 4,
  saturday: 5,
  sunday: 6,
};

const HourBars = ({ cells, weekday }: { cells: number[][]; weekday: number }) => {
  const theme = useTheme();
  const [width, setWidth] = useState(0);
  const [index, setIndex] = useState<number | null>(null);
  const bars = rushHourBars(cells, weekday);
  const peak = Math.max(1, ...bars.map((bar) => bar.value));
  const busiest = busiestHourOn(cells, weekday);
  const picked = index === null ? null : bars[index];

  const scrub = (event: GestureResponderEvent) => {
    if (width === 0) return;
    const next = Math.max(
      0,
      Math.min(bars.length - 1, Math.floor((event.nativeEvent.locationX / width) * bars.length)),
    );
    if (next !== index) {
      haptics.selection();
      setIndex(next);
    }
  };

  return (
    <View className="p-4">
      <Text variant="footnote" tone="secondary">
        {picked
          ? `${weekdayPlural(weekday)} at ${trafficHourLabel(picked.hour)}`
          : `Busiest on ${weekdayPlural(weekday)}`}
      </Text>
      <Text variant="title2" className="tabular-nums">
        {picked
          ? `About ${formatTrafficCount(picked.value)}`
          : (busiest?.label ?? 'Not enough data')}
      </Text>
      <View
        testID="admin-rush-bars"
        accessible
        accessibilityLabel={bars
          .map((bar) => `${trafficHourLabel(bar.hour)}: ${formatTrafficCount(bar.value)}`)
          .join(', ')}
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onResponderGrant={scrub}
        onResponderMove={scrub}
        onResponderRelease={() => setIndex(null)}
        onResponderTerminate={() => setIndex(null)}
        className="mt-3 flex-row items-end gap-x-[3px]"
        style={{ height: BAR_HEIGHT }}
      >
        {bars.map((bar, barIndex) => (
          <View
            key={bar.hour}
            className="flex-1 rounded-t"
            style={{
              height: Math.max(3, Math.round((bar.value / peak) * BAR_HEIGHT)),
              backgroundColor:
                barIndex === index || bar.value / peak > 0.7 ? theme.tint : theme.tintSoft,
            }}
          />
        ))}
      </View>
      <View className="mt-1.5 flex-row justify-between">
        {['06 AM', '12 PM', '06 PM', '11 PM'].map((label) => (
          <Text key={label} variant="caption2" tone="secondary">
            {label}
          </Text>
        ))}
      </View>
    </View>
  );
};

const BarsSkeleton = () => (
  <SkeletonPulse testID="admin-rush-loading" label="Loading rush hours">
    <View className="p-4">
      <SkeletonBar width={140} height={14} />
      <View className="mt-1.5">
        <SkeletonBar width={110} height={28} />
      </View>
      <View className="mt-3">
        <SkeletonBar width="100%" height={BAR_HEIGHT} radius={12} />
      </View>
      <View className="mt-2">
        <SkeletonBar width="100%" height={12} />
      </View>
    </View>
  </SkeletonPulse>
);

const RushHoursScreen = () => {
  const now = toCentralTime();
  const [place, setPlace] = useState<string | null>(null);
  const [weekday, setWeekday] = useState(WEEKDAY_INDEX[now.day] ?? 0);
  const places = useAdminPlaces();
  const traffic = useAdminTraffic(
    trafficRequest({ range: '30d', interval: 'day', place }, now.date),
  );
  const view = trafficView(
    traffic.data
      ? { status: 'success', data: traffic.data }
      : traffic.isError
        ? { status: 'error' }
        : { status: 'pending' },
  );
  const halls = (places.data ?? []).filter((entry) => entry.hasMenus);
  const app = view.kind === 'ready' && view.report.app.status === 'ready' ? view.report.app : null;
  const busiest = app ? busiestSlot(app.heatmap.cells) : null;
  const quietest = app ? quietestWeekday(app.heatmap.cells) : null;

  return (
    <AdminScreen
      title="Rush Hours"
      testID="admin-rush-hours-screen"
      refreshing={traffic.isRefetching && !traffic.isPlaceholderData}
      onRefresh={() => traffic.refetch()}
    >
      {() => (
        <>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerClassName="gap-x-2 px-4"
            className="mb-3 grow-0"
          >
            {[null, ...halls.map((hall) => hall.name)].map((name) => (
              <Chip
                key={name ?? 'all'}
                label={name ?? 'All Places'}
                role="radio"
                surface="card"
                selected={place === name}
                onPress={() => setPlace(name)}
              />
            ))}
          </ScrollView>
          <View className="mx-4 mb-3 flex-row gap-x-1">
            {WEEKDAY_SHORT.map((label, index) => (
              <View key={label} className="flex-1">
                <Chip
                  label={label.slice(0, 1)}
                  accessibilityLabel={weekdayPlural(index)}
                  role="radio"
                  size="xs"
                  surface="card"
                  selected={index === weekday}
                  onPress={() => setWeekday(index)}
                />
              </View>
            ))}
          </View>
          <GroupedSection footer="Average over the last 30 days. Days with no data are left out.">
            <View style={{ opacity: traffic.isPlaceholderData ? 0.6 : 1 }}>
              {(() => {
                switch (view.kind) {
                  case 'loading':
                    return <BarsSkeleton />;
                  case 'error':
                  case 'unknown_place':
                    return (
                      <View className="h-[260px]">
                        <AdminError onRetry={() => traffic.refetch()} />
                      </View>
                    );
                  case 'ready':
                    return app ? (
                      <HourBars cells={app.heatmap.cells} weekday={weekday} />
                    ) : (
                      <View className="h-[260px] items-center justify-center px-6">
                        <Text variant="subheadline" tone="secondary" className="text-center">
                          Add the PostHog key to the admin-tools function to see rush hours.
                        </Text>
                      </View>
                    );
                }
              })()}
            </View>
          </GroupedSection>
          {view.kind === 'loading' ? (
            <AdminLoading rows={3} />
          ) : (
            <GroupedSection header="Last 30 Days">
              <InfoRow isFirst label="Busiest Time" value={busiest?.label ?? 'Not enough data'} />
              <InfoRow
                label="Quietest Weekday"
                value={
                  quietest
                    ? `${quietest.label}, ${Math.round(quietest.share * 100)}% fewer`
                    : 'Not enough data'
                }
              />
              <InfoRow label="Days Counted" value={app ? String(app.heatmap.days) : 'None'} />
            </GroupedSection>
          )}
        </>
      )}
    </AdminScreen>
  );
};

export default RushHoursScreen;

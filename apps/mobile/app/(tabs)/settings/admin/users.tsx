import {
  type AppUsers,
  appUsersNotice,
  formatCentralDateKey,
  formatPercentShare,
  formatUsers,
  LAUNCHES_WAITING_TEXT,
  platformName,
  type ReadyAppUsers,
  USER_SPAN_LABELS,
  type UsersDay,
  VERSIONS_FOOTER,
  versionShares,
} from '@ut-dining/core';
import { View } from 'react-native';
import { AdminScreen } from '~/components/admin/AdminScreen';
import { AdminError, AdminLoading } from '~/components/admin/AdminStates';
import { COLORS, InfoRow } from '~/components/qa/shared';
import { GroupedSection } from '~/components/ui/Grouped';
import { Text } from '~/components/ui/Text';
import { useAdminAppUsers } from '~/hooks/useAdmin';
import { formatAgo, toQueryView } from '~/utils/adminView';
import { useTheme } from '~/utils/theme';

const CHART_DAYS = 14;
const CHART_HEIGHT = 96;

const DailyBars = ({ days }: { days: UsersDay[] }) => {
  const theme = useTheme();
  const shown = days.slice(-CHART_DAYS);
  const peak = Math.max(1, ...shown.map((day) => day.users));
  const last = shown.at(-1);
  const first = shown[0];
  return (
    <View
      testID="admin-users-chart"
      accessible
      accessibilityLabel={shown
        .map(
          (day) =>
            `${formatCentralDateKey(day.date, { month: 'short', day: 'numeric' })}: ${formatUsers(day.users)}`,
        )
        .join(', ')}
      className="rounded-xl px-4 pt-4 pb-3"
      style={{ backgroundColor: theme.card }}
    >
      <View className="flex-row items-end gap-x-1" style={{ height: CHART_HEIGHT }}>
        {shown.map((day) => (
          <View
            key={day.date}
            className="flex-1 rounded-t-sm"
            style={{
              height: Math.max(2, Math.round((day.users / peak) * CHART_HEIGHT)),
              backgroundColor: day === last ? theme.tint : theme.tintSoft,
            }}
          />
        ))}
      </View>
      {first && last && (
        <View className="mt-2 flex-row justify-between">
          <Text variant="caption" tone="secondary">
            {formatCentralDateKey(first.date, { month: 'short', day: 'numeric' })}
          </Text>
          <Text variant="caption" tone="secondary">
            {formatCentralDateKey(last.date, { month: 'short', day: 'numeric' })}:{' '}
            {formatUsers(last.users)}
          </Text>
        </View>
      )}
    </View>
  );
};

const ReadySections = ({ data }: { data: ReadyAppUsers }) => {
  const shares = versionShares(data.versions, 'week');
  return (
    <>
      <GroupedSection
        header="People Using the App"
        footer={`From Expo. Checked ${formatAgo(data.checkedAt).toLowerCase()}.`}
      >
        {(['day', 'week', 'month'] as const).map((span, index) => (
          <InfoRow
            key={span}
            isFirst={index === 0}
            testID={`admin-users-${span}`}
            label={USER_SPAN_LABELS[span]}
            value={formatUsers(data.users[span])}
          />
        ))}
      </GroupedSection>
      {data.daily.length > 0 && (
        <GroupedSection
          header="Each Day"
          footer="Expo's days end at 06:00 PM Central. Today shows once it ends."
        >
          <DailyBars days={data.daily} />
        </GroupedSection>
      )}
      <GroupedSection header="By Version, Last 7 Days" footer={VERSIONS_FOOTER}>
        {shares.length === 0 ? (
          <InfoRow isFirst label="Versions" value="None this week" />
        ) : (
          shares.map((share, index) => (
            <InfoRow
              key={share.version}
              isFirst={index === 0}
              testID={`admin-users-version-${share.version}`}
              label={share.version}
              value={`${formatUsers(share.users)} · ${formatPercentShare(share.percent)}`}
            />
          ))
        )}
      </GroupedSection>
      <GroupedSection
        header="Updates"
        footer={
          data.updates.length === 0
            ? 'No updates sent to the App Store app in the last 30 days.'
            : 'People running each update sent to the App Store app, last 7 days.'
        }
      >
        {data.updates.length === 0 ? (
          <InfoRow isFirst label="Latest Update" value="None" />
        ) : (
          data.updates.map((update, index) => (
            <InfoRow
              key={update.group}
              isFirst={index === 0}
              label={update.message || `${update.version} update`}
              value={formatUsers(update.week)}
            />
          ))
        )}
      </GroupedSection>
      <GroupedSection
        header="Phones, Last 24 Hours"
        footer={data.launches.status === 'waiting' ? LAUNCHES_WAITING_TEXT : undefined}
      >
        {data.launches.status === 'waiting' || data.launches.platforms.length === 0 ? (
          <InfoRow
            isFirst
            label="Phone Types"
            value={data.launches.status === 'waiting' ? 'Waiting' : 'None yet'}
          />
        ) : (
          data.launches.platforms.map((platform, index) => (
            <InfoRow
              key={platform.label}
              isFirst={index === 0}
              label={platformName(platform.label)}
              value={formatUsers(platform.users)}
            />
          ))
        )}
      </GroupedSection>
    </>
  );
};

const UsersContent = ({ data }: { data: AppUsers }) => {
  const notice = appUsersNotice(data);
  if (data.status === 'ready') {
    return (
      <>
        {notice.kind === 'empty' && (
          <Text variant="footnote" tone="secondary" className="px-8 pb-2">
            {notice.text}
          </Text>
        )}
        <ReadySections data={data} />
      </>
    );
  }
  return (
    <GroupedSection
      header="People Using the App"
      footer={notice.kind === 'none' ? undefined : notice.text}
    >
      <InfoRow
        isFirst
        label="App Users"
        value={data.status === 'not_configured' ? 'Not set up' : 'Unavailable'}
        valueColor={data.status === 'failed' ? COLORS.red : undefined}
      />
    </GroupedSection>
  );
};

const UsersScreen = () => {
  const users = useAdminAppUsers();
  const view = toQueryView(users);

  return (
    <AdminScreen
      title="App Users"
      testID="admin-users-screen"
      refreshing={users.isRefetching}
      onRefresh={() => users.refetch()}
    >
      {() => {
        switch (view.status) {
          case 'loading':
            return <AdminLoading rows={3} />;
          case 'error':
            return (
              <View className="h-48">
                <AdminError onRetry={() => users.refetch()} />
              </View>
            );
          case 'ready':
            return <UsersContent data={view.data} />;
        }
      }}
    </AdminScreen>
  );
};

export default UsersScreen;

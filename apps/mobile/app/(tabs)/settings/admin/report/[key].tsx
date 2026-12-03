import {
  parseReportStatus,
  type ReportGroup,
  type ReportStatus,
  reportHeadline,
  weeklyHours,
} from '@ut-dining/core';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Check, RotateCcw, X } from 'lucide-react-native';
import { Alert, View } from 'react-native';
import { AdminScreen } from '~/components/admin/AdminScreen';
import { AdminError, AdminLoading } from '~/components/admin/AdminStates';
import { ActionRow, COLORS } from '~/components/qa/shared';
import { GroupedRow, GroupedSection } from '~/components/ui/Grouped';
import { useAdminPlace, useAdminReports, useSetAdminReportStatus } from '~/hooks/useAdmin';
import { findReportGroup, peopleLabel } from '~/utils/adminReports';
import { formatAgo, toQueryView } from '~/utils/adminView';
import { haptics } from '~/utils/haptics';

const PlaceHours = ({ locationId }: { locationId: string }) => {
  const place = useAdminPlace(locationId);
  const view = toQueryView(place);
  if (view.status !== 'ready' || !view.data) return null;
  return (
    <GroupedSection header="What the App Shows">
      {weeklyHours(view.data.hours).map((day, index) => (
        <GroupedRow key={day.day} isFirst={index === 0} title={day.day} detail={day.hours} />
      ))}
      <GroupedRow
        title="Edit Place"
        showChevron
        onPress={() => router.push(`/settings/admin/place/${locationId}`)}
      />
    </GroupedSection>
  );
};

const GroupDetail = ({ group, status }: { group: ReportGroup; status: ReportStatus }) => {
  const update = useSetAdminReportStatus();

  const move = (next: ReportStatus) => {
    update.mutate(
      { ids: group.reports.map((report) => report.id), status: next },
      {
        onSuccess: () => {
          haptics.success();
          router.back();
        },
        onError: () => {
          haptics.error();
          Alert.alert("Couldn't update the reports", 'Check your connection and try again.');
        },
      },
    );
  };

  return (
    <>
      <Stack.Screen options={{ title: group.kindLabel }} />
      <GroupedSection
        header={group.locationName}
        footer={`${peopleLabel(group.people)} sent ${group.reports.length === 1 ? 'this' : `these ${group.reports.length}`}.`}
      >
        {group.reports.map((report, index) => (
          <GroupedRow
            key={report.id}
            isFirst={index === 0}
            multilineSubtitle
            title={reportHeadline(report)}
            subtitle={[
              report.note ? `"${report.note}"` : null,
              [report.meal, report.menu_date].filter(Boolean).join(' · ') || null,
              `${formatAgo(report.created_at)}${report.app_version ? ` · v${report.app_version}` : ''}`,
            ]
              .filter(Boolean)
              .join('\n')}
          />
        ))}
      </GroupedSection>

      {group.locationId && <PlaceHours locationId={group.locationId} />}

      <GroupedSection footer="This changes every report in this group.">
        {status === 'open' ? (
          <>
            <ActionRow
              isFirst
              testID="admin-report-resolve"
              title="Mark as Fixed"
              Icon={Check}
              color={COLORS.green}
              onPress={() => move('resolved')}
            />
            <ActionRow
              testID="admin-report-dismiss"
              title="Dismiss"
              Icon={X}
              color={COLORS.gray}
              onPress={() => move('dismissed')}
            />
          </>
        ) : (
          <ActionRow
            isFirst
            testID="admin-report-reopen"
            title="Reopen"
            Icon={RotateCcw}
            color={COLORS.orange}
            onPress={() => move('open')}
          />
        )}
      </GroupedSection>
    </>
  );
};

const ReportGroupScreen = () => {
  const params = useLocalSearchParams<{ key: string; status?: string }>();
  const status = parseReportStatus(params.status);
  const reports = useAdminReports(status);
  const view = toQueryView(reports);

  return (
    <AdminScreen title="Report" testID="admin-report-screen">
      {() => {
        switch (view.status) {
          case 'loading':
            return <AdminLoading />;
          case 'error':
            return (
              <View className="h-64">
                <AdminError onRetry={() => reports.refetch()} />
              </View>
            );
          case 'ready': {
            const group = findReportGroup(view.data, params.key);
            return group ? (
              <GroupDetail group={group} status={status} />
            ) : (
              <GroupedSection>
                <GroupedRow isFirst title="These reports were already handled" />
              </GroupedSection>
            );
          }
        }
      }}
    </AdminScreen>
  );
};

export default ReportGroupScreen;

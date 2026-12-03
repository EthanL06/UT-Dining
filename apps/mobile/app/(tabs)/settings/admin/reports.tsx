import { REPORT_STATUSES, type ReportStatus } from '@ut-dining/core';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { AdminScreen } from '~/components/admin/AdminScreen';
import { AdminError, AdminLoading } from '~/components/admin/AdminStates';
import { NativeSegmentedControl } from '~/components/NativeSegmentedControl';
import { GroupedRow, GroupedSection } from '~/components/ui/Grouped';
import { Text } from '~/components/ui/Text';
import { useAdminReports } from '~/hooks/useAdmin';
import { peopleLabel, reportsByPlace } from '~/utils/adminReports';
import { formatAgo, toQueryView } from '~/utils/adminView';

const STATUS_TITLES: Record<ReportStatus, string> = {
  open: 'Open',
  resolved: 'Resolved',
  dismissed: 'Dismissed',
};

const EMPTY_COPY: Record<ReportStatus, string> = {
  open: "No open reports. When someone says a place's info is wrong, it shows up here.",
  resolved: 'Reports you mark as fixed show up here.',
  dismissed: 'Reports you dismiss show up here.',
};

const ReportsScreen = () => {
  const [status, setStatus] = useState<ReportStatus>('open');
  const reports = useAdminReports(status);
  const view = toQueryView(reports);

  return (
    <AdminScreen
      title="Reports"
      testID="admin-reports-screen"
      refreshing={reports.isRefetching}
      onRefresh={() => reports.refetch()}
    >
      {() => (
        <>
          <View className="mx-4 mb-5 flex-row">
            <NativeSegmentedControl
              testID="admin-reports-status"
              items={REPORT_STATUSES.map((id) => ({ id, title: STATUS_TITLES[id] }))}
              selectedId={status}
              onSelect={(id) => {
                const next = REPORT_STATUSES.find((entry) => entry === id);
                if (next) setStatus(next);
              }}
            />
          </View>
          {(() => {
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
                const places = reportsByPlace(view.data);
                if (places.length === 0) {
                  return (
                    <Text variant="subheadline" tone="secondary" className="mx-9 text-center">
                      {EMPTY_COPY[status]}
                    </Text>
                  );
                }
                return places.map((place) => (
                  <GroupedSection key={place.locationName} header={place.locationName}>
                    {place.groups.map((group, index) => (
                      <GroupedRow
                        key={group.key}
                        isFirst={index === 0}
                        testID={`admin-report-${group.key}`}
                        title={group.kindLabel}
                        subtitle={`${peopleLabel(group.people)} · ${formatAgo(group.latestAt)}`}
                        detail={String(group.reports.length)}
                        showChevron
                        onPress={() =>
                          router.push({
                            pathname: '/settings/admin/report/[key]',
                            params: { key: group.key, status },
                          })
                        }
                      />
                    ))}
                  </GroupedSection>
                ));
              }
            }
          })()}
        </>
      )}
    </AdminScreen>
  );
};

export default ReportsScreen;

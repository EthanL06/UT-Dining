import { checkFavoriteAlerts, type PublicHealth } from '@ut-dining/core';
import { AdminLoading } from '~/components/admin/AdminStates';
import { COLORS, InfoRow } from '~/components/qa/shared';
import { GroupedSection } from '~/components/ui/Grouped';
import { useAdminFavoriteAlerts } from '~/hooks/useAdmin';
import { formatAgo, toQueryView } from '~/utils/adminView';

const HEALTH_COLORS: Record<PublicHealth, string | undefined> = {
  operational: COLORS.green,
  degraded: COLORS.yellow,
  outage: COLORS.red,
  unknown: undefined,
};

export const FavoriteAlertsSection = () => {
  const query = useAdminFavoriteAlerts();
  const view = toQueryView(query);

  switch (view.status) {
    case 'loading':
      return <AdminLoading rows={2} />;
    case 'error':
      return (
        <GroupedSection
          header="Favorite Alerts"
          footer="Check your connection and tap to try again."
        >
          <InfoRow
            isFirst
            testID="admin-favorite-alerts"
            label="Last Run"
            value="Couldn't load"
            onPress={() => void query.refetch()}
          />
        </GroupedSection>
      );
    case 'ready': {
      const check = checkFavoriteAlerts(view.data);
      const run = view.data?.latest ?? null;
      return (
        <GroupedSection header="Favorite Alerts" footer={check.detail}>
          <InfoRow
            isFirst
            testID="admin-favorite-alerts"
            label="Last Run"
            value={check.state}
            valueColor={HEALTH_COLORS[check.health]}
          />
          <InfoRow label="Ran" value={formatAgo(run?.ran_at ?? null)} />
        </GroupedSection>
      );
    }
  }
};

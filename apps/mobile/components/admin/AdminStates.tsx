import { EmptyState } from '~/components/ui/EmptyState';
import { SkeletonGroupedSection, SkeletonPulse } from '~/components/ui/Skeleton';

export const AdminLoading = ({ rows = 4 }: { rows?: number }) => (
  <SkeletonPulse testID="admin-loading" label="Loading">
    <SkeletonGroupedSection rows={rows} trailing />
  </SkeletonPulse>
);

export const AdminError = ({ onRetry }: { onRetry: () => void }) => (
  <EmptyState
    placement="fill"
    title="Couldn't reach the admin tools"
    body="Check your connection and try again."
    action={{ label: 'Try Again', onPress: onRetry, variant: 'tinted' }}
  />
);

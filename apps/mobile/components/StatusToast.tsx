import { TriangleAlert } from 'lucide-react-native';
import { useEffect } from 'react';
import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { withSectionBoundary } from '~/components/ui/SectionBoundary';
import { Toast } from '~/components/ui/Toast';
import { useNow } from '~/hooks/useNow';
import { openStatusPage, useServiceStatus } from '~/hooks/useServiceStatus';
import { useDataSyncStore } from '~/store/useDataSyncStore';
import { useStatusToastStore } from '~/store/useStatusToastStore';
import { useTabAccessoryStore } from '~/store/useTabAccessoryStore';
import { getStatusToast, previewServiceStatus } from '~/utils/serviceStatus';
import { statusToastBottom, type TabBarAccessory } from '~/utils/statusToastPosition';

const useStatusToast = () => {
  const { data: live } = useServiceStatus();
  const preview = useStatusToastStore((state) => state.preview);
  const lastSyncedAt = useDataSyncStore((state) => state.lastSupabaseQueryTime);
  const now = useNow();
  const status = preview === 'off' ? live : previewServiceStatus(preview);
  return {
    loaded: status !== undefined,
    toast: getStatusToast(status, lastSyncedAt, now.getTime()),
  };
};

export const useTabToastBottom = (hasAccessory: boolean) => {
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const accessoryTop = useTabAccessoryStore((state) => state.accessoryTop);
  const accessory: TabBarAccessory = !hasAccessory
    ? { kind: 'none' }
    : accessoryTop === null
      ? { kind: 'measuring' }
      : { kind: 'shown', top: accessoryTop };
  return statusToastBottom({ windowHeight, safeAreaBottom: insets.bottom, accessory });
};

export const useStatusToastShown = () => {
  const { toast } = useStatusToast();
  const dismissed = useStatusToastStore((state) => state.dismissed);
  return toast !== null && dismissed !== toast.kind;
};

const StatusToastContent = ({ hasAccessory }: { hasAccessory: boolean }) => {
  const bottom = useTabToastBottom(hasAccessory);
  const { loaded, toast } = useStatusToast();
  const dismissed = useStatusToastStore((state) => state.dismissed);
  const dismiss = useStatusToastStore((state) => state.dismiss);
  const clearDismissed = useStatusToastStore((state) => state.clearDismissed);

  useEffect(() => {
    if (loaded && toast === null && dismissed !== null) clearDismissed();
  }, [loaded, toast, dismissed, clearDismissed]);

  if (!toast || dismissed === toast.kind) return null;

  return (
    <Toast
      key={toast.kind}
      testID="status-toast"
      bottom={bottom}
      title={toast.title}
      detail={toast.detail}
      icon={{ icon: TriangleAlert, tone: toast.health === 'outage' ? 'danger' : 'warning' }}
      open={{
        onPress: openStatusPage,
        accessibilityHint: 'Opens the UT Dining status page',
        testID: 'status-toast-open',
      }}
      dismiss={{
        onPress: () => dismiss(toast.kind),
        accessibilityLabel: 'Hide until it changes',
        testID: 'status-toast-hide',
      }}
      animateLayout
    />
  );
};

export const StatusToast = withSectionBoundary('status-toast', StatusToastContent);

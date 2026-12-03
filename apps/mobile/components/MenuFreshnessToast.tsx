import { useSegments } from 'expo-router';
import { CircleAlert, Clock, WifiOff } from 'lucide-react-native';
import { useState } from 'react';
import { withSectionBoundary } from '~/components/ui/SectionBoundary';
import { Toast } from '~/components/ui/Toast';
import { useMenuFreshness, useRetryMenuSync } from '~/hooks/useMenuFreshness';
import { type FreshnessToast, freshnessToast } from '~/utils/menuFreshness';
import { useStatusToastShown, useTabToastBottom } from './StatusToast';

const ICONS = { offline: WifiOff, failed: CircleAlert, old: Clock } as const;

export const useMenuFreshnessToast = (): FreshnessToast | null => {
  const { freshness, now } = useMenuFreshness();
  return freshnessToast(freshness, now);
};

const MenuFreshnessToastContent = ({
  toast,
  bottom,
}: {
  toast: FreshnessToast | null;
  bottom: number;
}) => {
  const retry = useRetryMenuSync();
  const [retryState, setRetryState] = useState<'idle' | 'retrying'>('idle');

  if (!toast) return null;

  const onRetry = async () => {
    if (retryState === 'retrying') return;
    setRetryState('retrying');
    await retry();
    setRetryState('idle');
  };

  return (
    <Toast
      key={toast.kind}
      testID="menu-freshness-toast"
      bottom={bottom}
      title={toast.title}
      detail={toast.detail}
      icon={{ icon: ICONS[toast.kind], tone: toast.kind === 'offline' ? 'neutral' : 'warning' }}
      action={{ label: 'Retry', onPress: () => void onRetry(), testID: 'menu-freshness-retry' }}
      animateLayout
    />
  );
};

const TABS_WITH_TOAST: readonly string[] = ['search'];

const TabMenuFreshnessToastContent = ({ hasAccessory }: { hasAccessory: boolean }) => {
  const segments: readonly string[] = useSegments();
  const bottom = useTabToastBottom(hasAccessory);
  const statusShown = useStatusToastShown();
  const toast = useMenuFreshnessToast();
  const tab: string | undefined = segments[1];
  if (statusShown || tab === undefined || !TABS_WITH_TOAST.includes(tab)) return null;
  return <MenuFreshnessToast toast={toast} bottom={bottom} />;
};

export const MenuFreshnessToast = withSectionBoundary(
  'menu-freshness-toast',
  MenuFreshnessToastContent,
);

export const TabMenuFreshnessToast = withSectionBoundary(
  'tab-menu-freshness-toast',
  TabMenuFreshnessToastContent,
);

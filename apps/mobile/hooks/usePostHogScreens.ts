import { usePathname } from 'expo-router';
import { useEffect } from 'react';

import { analytics } from '~/services/analytics/posthog';
import { setCurrentScreen } from '~/services/analytics/screen';

export const usePostHogScreens = () => {
  const pathname = usePathname();

  useEffect(() => {
    setCurrentScreen(pathname);
    analytics.screen(pathname);
  }, [pathname]);
};

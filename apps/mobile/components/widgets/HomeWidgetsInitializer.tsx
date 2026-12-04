import { useClosingActivityCleanup } from '~/hooks/useClosingActivity';
import { useHomeWidgets } from '~/hooks/useHomeWidgets';

export function HomeWidgetsInitializer() {
  useHomeWidgets();
  useClosingActivityCleanup();
  return null;
}

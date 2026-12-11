import { useIsFocused } from 'expo-router';
import { Check } from 'lucide-react-native';
import { useCallback } from 'react';
import { withSectionBoundary } from '~/components/ui/SectionBoundary';
import { Toast, useAutoHide } from '~/components/ui/Toast';
import { useSavedToastStore } from '~/store/useSavedToastStore';
import { getTodayInCentralTime } from '~/utils/date';
import { savedToastTitle } from '~/utils/savedToast';

const VISIBLE_MS = 3000;

const SavedToastContent = ({ bottom }: { bottom: number }) => {
  const focused = useIsFocused();
  const toast = useSavedToastStore((state) => state.toast);
  const hideToast = useSavedToastStore((state) => state.hide);
  const toastId = toast?.id ?? null;
  const hide = useCallback(() => {
    if (toastId !== null) hideToast(toastId);
  }, [toastId, hideToast]);
  useAutoHide(toastId, VISIBLE_MS, hide);

  if (!toast || !focused) return null;

  return (
    <Toast
      key={toast.id}
      testID="saved-toast"
      bottom={bottom}
      title={savedToastTitle(toast, getTodayInCentralTime())}
      icon={{ icon: Check, tone: toast.added === 0 ? 'neutral' : 'success', filled: true }}
    />
  );
};

export const SavedToast = withSectionBoundary('saved-toast', SavedToastContent);

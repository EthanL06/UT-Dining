import { Check } from 'lucide-react-native';
import { Toast, useAutoHide } from '~/components/ui/Toast';
import { useReportToastStore } from '~/store/useReportToastStore';

const VISIBLE_MS = 3500;

export const ReportSentToast = ({ bottom }: { bottom: number }) => {
  const shownAt = useReportToastStore((state) => state.shownAt);
  const hide = useReportToastStore((state) => state.hide);
  useAutoHide(shownAt, VISIBLE_MS, hide);

  if (shownAt === null) return null;

  return (
    <Toast
      key={shownAt}
      testID="report-sent-toast"
      bottom={bottom}
      title="Thanks, we'll check it."
      icon={{ icon: Check, tone: 'success', filled: true }}
      dismiss={{ onPress: hide, accessibilityLabel: 'Dismiss', testID: 'report-sent-toast-hide' }}
    />
  );
};

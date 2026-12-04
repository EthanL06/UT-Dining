import { Timer, TimerOff } from 'lucide-react-native';
import { useCallback } from 'react';
import { withSectionBoundary } from '~/components/ui/SectionBoundary';
import { Toast, useAutoHide } from '~/components/ui/Toast';
import { type ClosingNotice, useClosingActivityStore } from '~/store/useClosingActivityStore';

const VISIBLE_MS = 3000;

const noticeCopy = (kind: ClosingNotice['kind']): string => {
  switch (kind) {
    case 'started':
      return 'Countdown is on your Lock Screen';
    case 'stopped':
      return 'Countdown stopped';
  }
};

const CountdownToastContent = ({ location, bottom }: { location: string; bottom: number }) => {
  const notice = useClosingActivityStore((state) => state.notice);
  const clearNotice = useClosingActivityStore((state) => state.clearNotice);
  const noticeId = notice?.id ?? null;
  const hide = useCallback(() => {
    if (noticeId !== null) clearNotice(noticeId);
  }, [noticeId, clearNotice]);
  useAutoHide(noticeId, VISIBLE_MS, hide);

  if (!notice || notice.location !== location) return null;

  return (
    <Toast
      key={notice.id}
      testID="location-countdown-toast"
      bottom={bottom}
      title={noticeCopy(notice.kind)}
      icon={
        notice.kind === 'started'
          ? { icon: Timer, tone: 'tint' }
          : { icon: TimerOff, tone: 'neutral' }
      }
    />
  );
};

export default withSectionBoundary('countdown-toast', CountdownToastContent);

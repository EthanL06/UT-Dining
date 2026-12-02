import { useMemo } from 'react';

import { useNotificationRows } from '~/hooks/useNotificationRows';
import { useNotificationsStore } from '~/store/useNotificationsStore';
import { isNotificationVisible } from '~/utils/notificationVisibility';

export function useUnreadNotifications() {
  const allNotifications = useNotificationRows();
  const lastVisited = useNotificationsStore((state) => state.lastVisited);
  const visibleSince = useNotificationsStore((state) => state.visibleSince);

  const unreadCount = useMemo(() => {
    const dbNotifications = allNotifications.filter((notification) =>
      isNotificationVisible(notification.sent_at, visibleSince),
    );
    if (lastVisited === null) {
      return dbNotifications.length;
    }

    return dbNotifications.filter((notification) => {
      if (!notification.sent_at) return false;
      const sentTime = new Date(notification.sent_at).getTime();
      return sentTime > lastVisited;
    }).length;
  }, [allNotifications, lastVisited, visibleSince]);

  return {
    unreadCount,
    hasUnread: unreadCount > 0,
  };
}

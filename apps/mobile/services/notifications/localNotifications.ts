import * as Notifications from 'expo-notifications';
import { EVENT_ALERT_KIND, MEAL_REMINDER_KIND } from '~/utils/inbox';
import { log } from '~/utils/log';

interface LocalNotification {
  id: string;
  at: Date;
  title: string;
  body: string;
  data: Record<string, string>;
}

const scheduledAt = (request: Notifications.NotificationRequest) => {
  const trigger = request.trigger as { value?: number; date?: number } | null;
  return trigger?.value ?? trigger?.date ?? null;
};

const syncLocalNotifications = async (kind: string, items: readonly LocalNotification[]) => {
  try {
    const scheduled = (await Notifications.getAllScheduledNotificationsAsync()).filter(
      (request) => request.content.data?.type === kind,
    );
    const wanted = new Map(items.map((item) => [item.id, item]));
    const current = new Map(scheduled.map((request) => [request.identifier, request]));

    for (const request of scheduled) {
      const item = wanted.get(request.identifier);
      const unchanged =
        item &&
        request.content.title === item.title &&
        request.content.body === item.body &&
        scheduledAt(request) === item.at.getTime();
      if (unchanged) continue;
      await Notifications.cancelScheduledNotificationAsync(request.identifier);
      current.delete(request.identifier);
    }

    for (const item of items) {
      if (current.has(item.id)) continue;
      await Notifications.scheduleNotificationAsync({
        identifier: item.id,
        content: { title: item.title, body: item.body, data: item.data },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: item.at },
      });
    }
  } catch (error) {
    log.warn(`Could not schedule ${kind} notifications`, { error });
  }
};

export const syncMealReminders = (reminders: readonly LocalNotification[]) =>
  syncLocalNotifications(MEAL_REMINDER_KIND, reminders);

export const syncEventAlerts = (alerts: readonly LocalNotification[]) =>
  syncLocalNotifications(EVENT_ALERT_KIND, alerts);

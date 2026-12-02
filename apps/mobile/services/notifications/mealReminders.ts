import * as Notifications from 'expo-notifications';
import { MEAL_REMINDER_KIND } from '~/utils/inbox';
import { log } from '~/utils/log';
import type { MealReminder } from '~/utils/mealReminders';

const scheduledAt = (request: Notifications.NotificationRequest) => {
  const trigger = request.trigger as { value?: number; date?: number } | null;
  return trigger?.value ?? trigger?.date ?? null;
};

export const syncMealReminders = async (reminders: MealReminder[]) => {
  try {
    const scheduled = (await Notifications.getAllScheduledNotificationsAsync()).filter(
      (request) => request.content.data?.type === MEAL_REMINDER_KIND,
    );
    const wanted = new Map(reminders.map((reminder) => [reminder.id, reminder]));
    const current = new Map(scheduled.map((request) => [request.identifier, request]));

    for (const request of scheduled) {
      const reminder = wanted.get(request.identifier);
      const unchanged =
        reminder &&
        request.content.title === reminder.title &&
        request.content.body === reminder.body &&
        scheduledAt(request) === reminder.at.getTime();
      if (unchanged) continue;
      await Notifications.cancelScheduledNotificationAsync(request.identifier);
      current.delete(request.identifier);
    }

    for (const reminder of reminders) {
      if (current.has(reminder.id)) continue;
      await Notifications.scheduleNotificationAsync({
        identifier: reminder.id,
        content: { title: reminder.title, body: reminder.body, data: reminder.data },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: reminder.at },
      });
    }
  } catch (error) {
    log.warn('Could not schedule meal reminders', { error });
  }
};

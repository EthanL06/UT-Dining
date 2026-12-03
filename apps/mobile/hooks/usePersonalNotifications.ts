import { toCentralTime } from '@ut-dining/core';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useEffect } from 'react';
import * as schema from '~/services/database/schema';
import { shareFavoritesForAlerts } from '~/services/notifications/favoriteAlerts';
import { syncMealReminders } from '~/services/notifications/mealReminders';
import { useMealPlanStore } from '~/store/useMealPlanStore';
import { usePushNotificationsStore } from '~/store/usePushNotificationsStore';
import { useSettingsStore } from '~/store/useSettingsStore';
import { planMealReminders } from '~/utils/mealReminders';
import { useDatabase } from './useDatabase';
import { useMealTimes } from './useMealTimes';
import { useNow } from './useNow';

const SETTLE_MS = 1500;

export const useMealReminderSync = () => {
  const plans = useMealPlanStore((state) => state.plans);
  const isEnabled = useSettingsStore((state) => state.isMealRemindersEnabled);
  const today = toCentralTime(useNow(15 * 60_000)).date;
  const mealTimes = useMealTimes();

  useEffect(() => {
    const timer = setTimeout(() => {
      const reminders = isEnabled
        ? planMealReminders({ plans, mealTimes, today, now: new Date() })
        : [];
      void syncMealReminders(reminders);
    }, SETTLE_MS);
    return () => clearTimeout(timer);
  }, [plans, mealTimes, isEnabled, today]);
};

export const useFavoriteAlertSync = () => {
  const db = useDatabase();
  const deviceId = usePushNotificationsStore((state) => state.deviceId);
  const hasPushToken = usePushNotificationsStore((state) => state.expoPushToken !== '');
  const isEnabled = useSettingsStore((state) => state.isFavoriteAlertsEnabled);
  const { data: favorites } = useLiveQuery(
    db
      .select({ name: schema.favorites.name, location: schema.favorites.location_name })
      .from(schema.favorites),
  );

  useEffect(() => {
    if (!deviceId || !hasPushToken) return;
    const timer = setTimeout(() => {
      void shareFavoritesForAlerts(deviceId, isEnabled ? favorites : []);
    }, SETTLE_MS);
    return () => clearTimeout(timer);
  }, [deviceId, hasPushToken, isEnabled, favorites]);
};

export const usePersonalNotifications = () => {
  useMealReminderSync();
  useFavoriteAlertSync();
};

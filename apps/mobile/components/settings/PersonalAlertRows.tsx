import { BRAND_COLORS } from '@ut-dining/core';
import { CalendarClock, CalendarDays, Heart } from 'lucide-react-native';
import { IconToggleRow } from '~/components/ui/Grouped';
import { useFeatureEnabled } from '~/hooks/useFeatureSwitches';
import { usePermission } from '~/hooks/usePermission';
import { useSettingsStore } from '~/store/useSettingsStore';

const NEEDS_NOTIFICATIONS = 'Turn on notifications in Settings to get these';

export const PersonalAlertRows = ({ separatorInset }: { separatorInset: number }) => {
  const notifications = usePermission('notifications');
  const blocked = notifications.state === 'denied';
  const {
    isFavoriteAlertsEnabled,
    setFavoriteAlertsEnabled,
    isMealRemindersEnabled,
    setMealRemindersEnabled,
    isEventAlertsEnabled,
    setEventAlertsEnabled,
  } = useSettingsStore();
  const favoriteAlertsOn = useFeatureEnabled('favorite_alerts');
  const eventsOn = useFeatureEnabled('dining_events');
  const turn = (set: (value: boolean) => void) => (value: boolean) => {
    set(value);
    if (value && notifications.state === 'undetermined') void notifications.request();
  };

  return (
    <>
      {favoriteAlertsOn && (
        <IconToggleRow
          testID="favorite-alerts-row"
          switchTestID="favorite-alerts-switch"
          title="Favorite Alerts"
          subtitle={
            blocked ? NEEDS_NOTIFICATIONS : 'A morning heads-up when a favorite is on the menu'
          }
          Icon={Heart}
          color="#E0245E"
          value={isFavoriteAlertsEnabled}
          onValueChange={turn(setFavoriteAlertsEnabled)}
          separatorInset={separatorInset}
        />
      )}
      <IconToggleRow
        testID="meal-reminders-row"
        switchTestID="meal-reminders-switch"
        title="Meal Reminders"
        subtitle={blocked ? NEEDS_NOTIFICATIONS : 'A reminder 30 minutes before a meal you planned'}
        Icon={CalendarClock}
        color="#2E9E4F"
        value={isMealRemindersEnabled}
        onValueChange={turn(setMealRemindersEnabled)}
        separatorInset={separatorInset}
      />
      {eventsOn && (
        <IconToggleRow
          testID="event-alerts-row"
          switchTestID="event-alerts-switch"
          title="Event Alerts"
          subtitle={blocked ? NEEDS_NOTIFICATIONS : 'A heads-up 30 minutes before a dining event'}
          Icon={CalendarDays}
          color={BRAND_COLORS.burntOrange}
          value={isEventAlertsEnabled}
          onValueChange={turn(setEventAlertsEnabled)}
          separatorInset={separatorInset}
        />
      )}
    </>
  );
};

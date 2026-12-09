import { BRAND_COLORS } from '@ut-dining/core';
import { CalendarClock, CalendarDays, Heart, type LucideIcon } from 'lucide-react-native';
import { GroupedRow, IconSquare } from '~/components/ui/Grouped';
import { Switch } from '~/components/ui/Switch';
import { useFeatureEnabled } from '~/hooks/useFeatureSwitches';
import { usePermission } from '~/hooks/usePermission';
import { useSettingsStore } from '~/store/useSettingsStore';

const NEEDS_NOTIFICATIONS = 'Turn on notifications in Settings to get these';

const AlertRow = ({
  title,
  subtitle,
  Icon,
  color,
  value,
  onChange,
  separatorInset,
  testID,
}: {
  title: string;
  subtitle: string;
  Icon: LucideIcon;
  color: string;
  value: boolean;
  onChange: (value: boolean) => void;
  separatorInset: number;
  testID: string;
}) => {
  return (
    <GroupedRow
      testID={`${testID}-row`}
      separatorInset={separatorInset}
      leading={<IconSquare Icon={Icon} color={color} />}
      title={title}
      subtitle={subtitle}
      multilineSubtitle
      trailing={
        <Switch
          testID={`${testID}-switch`}
          accessibilityLabel={title}
          value={value}
          onValueChange={onChange}
        />
      }
    />
  );
};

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
        <AlertRow
          testID="favorite-alerts"
          title="Favorite Alerts"
          subtitle={
            blocked ? NEEDS_NOTIFICATIONS : 'A morning heads-up when a favorite is on the menu'
          }
          Icon={Heart}
          color="#E0245E"
          value={isFavoriteAlertsEnabled}
          onChange={turn(setFavoriteAlertsEnabled)}
          separatorInset={separatorInset}
        />
      )}
      <AlertRow
        testID="meal-reminders"
        title="Meal Reminders"
        subtitle={blocked ? NEEDS_NOTIFICATIONS : 'A reminder 30 minutes before a meal you planned'}
        Icon={CalendarClock}
        color="#2E9E4F"
        value={isMealRemindersEnabled}
        onChange={turn(setMealRemindersEnabled)}
        separatorInset={separatorInset}
      />
      {eventsOn && (
        <AlertRow
          testID="event-alerts"
          title="Event Alerts"
          subtitle={blocked ? NEEDS_NOTIFICATIONS : 'A heads-up 30 minutes before a dining event'}
          Icon={CalendarDays}
          color={BRAND_COLORS.burntOrange}
          value={isEventAlertsEnabled}
          onChange={turn(setEventAlertsEnabled)}
          separatorInset={separatorInset}
        />
      )}
    </>
  );
};

import { usePersonalNotifications } from '~/hooks/usePersonalNotifications';

export const PersonalNotificationsInitializer = () => {
  usePersonalNotifications();
  return null;
};

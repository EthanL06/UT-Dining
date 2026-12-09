import { router } from 'expo-router';

export const openEvent = (key: string) => {
  router.push({ pathname: '/event', params: { key } });
};

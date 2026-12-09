import { router } from 'expo-router';

export const openCrowd = (location: string) => {
  router.push({ pathname: '/crowd', params: { location } });
};

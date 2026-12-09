import { useFonts } from 'expo-font';
import { APP_FONTS } from '~/utils/appFonts';

export type AppFontsState = 'loading' | 'ready';

export const useAppFonts = (): AppFontsState => {
  const [loaded, error] = useFonts(APP_FONTS);
  return loaded || error ? 'ready' : 'loading';
};

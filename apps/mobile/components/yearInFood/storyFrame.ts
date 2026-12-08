import { useSafeAreaInsets } from 'react-native-safe-area-context';

export type StoryFrame = {
  progressTop: number;
  closeTop: number;
  top: number;
  bottom: number;
  lastBottom: number;
  chromeBottom: number;
};

export const useStoryFrame = (): StoryFrame => {
  const { top, bottom } = useSafeAreaInsets();
  return {
    progressTop: top + 8,
    closeTop: top + 22,
    top: top + 88,
    bottom: bottom + 96,
    lastBottom: bottom + 24,
    chromeBottom: bottom + 24,
  };
};

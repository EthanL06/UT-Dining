import { type FeatureSwitch, readFeatureSwitches } from '@ut-dining/core';
import { useAppInformation } from './useAppInformation';

export const useFeatureEnabled = (key: FeatureSwitch): boolean => {
  const { data } = useAppInformation();
  return readFeatureSwitches(data?.feature_switches)[key];
};

import type { CrowdLevel } from '@ut-dining/core';
import { View } from 'react-native';
import { useTheme } from '~/utils/theme';

const HEIGHTS = [5, 9, 13] as const;

export const CrowdBars = ({ level, color }: { level: CrowdLevel; color?: string }) => {
  const theme = useTheme();
  const on = color ?? theme.tint;
  return (
    <View
      className="flex-row items-end gap-x-[2px]"
      style={{ height: HEIGHTS[2] }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {HEIGHTS.map((height, index) => (
        <View
          key={height}
          className="w-[3px] rounded-[1px]"
          style={{ height, backgroundColor: index < level ? on : theme.tertiaryLabel }}
        />
      ))}
    </View>
  );
};

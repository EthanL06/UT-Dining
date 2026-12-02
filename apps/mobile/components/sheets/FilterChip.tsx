import type React from 'react';
import { View } from 'react-native';
import { PressableScale } from '~/components/ui/PressableScale';
import { Text } from '~/components/ui/Text';
import { haptics } from '~/utils/haptics';
import { useTheme } from '~/utils/theme';

export const Chip = ({
  label,
  isOn,
  onPress,
  icon,
  testID,
  selectOnly = false,
}: {
  label: string;
  isOn: boolean;
  selectOnly?: boolean;
  onPress: () => void;
  icon?: React.ReactNode;
  testID?: string;
}) => {
  const theme = useTheme();
  return (
    <PressableScale
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ selected: isOn }}
      onPress={() => {
        if (selectOnly && isOn) return;
        haptics.selection();
        onPress();
      }}
      className={`h-10 flex-row items-center gap-x-1.5 rounded-full pr-3.5 ${icon ? 'pl-1.5' : 'pl-3.5'}`}
      style={{ backgroundColor: isOn ? theme.tint : theme.card }}
    >
      {icon}
      <Text variant="subheadline" emphasized tone={isOn ? 'onTint' : 'primary'}>
        {label}
      </Text>
    </PressableScale>
  );
};

export const SectionTitle = ({ title, subtitle }: { title: string; subtitle?: string }) => {
  return (
    <View className="mt-6 mb-2.5">
      <Text variant="title3">{title}</Text>
      {subtitle && (
        <Text variant="footnote" tone="secondary">
          {subtitle}
        </Text>
      )}
    </View>
  );
};

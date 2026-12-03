import { View } from 'react-native';
import { haptics } from '~/utils/haptics';
import { useTheme } from '~/utils/theme';
import { PressableScale } from './PressableScale';

export type Swatch<T extends string> = { id: T; label: string; color: string; testID?: string };

export const SwatchPicker = <T extends string>({
  swatches,
  selectedId,
  onSelect,
}: {
  swatches: readonly Swatch<T>[];
  selectedId: T;
  onSelect: (id: T) => void;
}) => {
  const theme = useTheme();
  return (
    <View className="flex-row justify-center gap-x-2.5" accessibilityRole="radiogroup">
      {swatches.map((swatch) => {
        const selected = swatch.id === selectedId;
        return (
          <PressableScale
            key={swatch.id}
            testID={swatch.testID}
            accessibilityRole="radio"
            accessibilityLabel={swatch.label}
            accessibilityState={{ selected }}
            hitSlop={4}
            onPress={() => {
              if (selected) return;
              haptics.selection();
              onSelect(swatch.id);
            }}
            className="size-9 items-center justify-center rounded-full"
            style={{ borderWidth: 2, borderColor: selected ? theme.label : 'transparent' }}
          >
            <View
              className="size-7 rounded-full"
              style={{
                backgroundColor: swatch.color,
                borderWidth: 1,
                borderColor: theme.separator,
              }}
            />
          </PressableScale>
        );
      })}
    </View>
  );
};

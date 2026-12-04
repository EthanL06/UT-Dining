import { SegmentedControl as NativeSegmentedControl } from '@expo/ui/community/segmented-control';
import { Platform, View } from 'react-native';
import { useSettingsStore } from '~/store/useSettingsStore';
import { useTheme } from '~/utils/theme';
import { PressableScale } from './PressableScale';
import { Text } from './Text';

const SEGMENTED_CONTROL_HEIGHT = 92 / 3;

type SegmentedControlProps = {
  items: { id: string; title: string }[];
  selectedId: string;
  onSelect: (id: string) => void;
  testID?: string;
};

const FallbackSegmentedControl = ({
  items,
  selectedId,
  onSelect,
  testID,
}: SegmentedControlProps) => {
  const theme = useTheme();
  const isDarkMode = useSettingsStore((state) => state.isDarkMode);
  return (
    <View
      testID={testID}
      className="h-9 flex-1 flex-row rounded-full p-[3px]"
      style={{ backgroundColor: theme.fill }}
    >
      {items.map((item) => {
        const isSelected = selectedId === item.id;
        return (
          <PressableScale
            key={item.id}
            accessibilityRole="button"
            accessibilityState={{ selected: isSelected }}
            onPress={() => onSelect(item.id)}
            containerStyle={{ flex: 1 }}
            className="flex-1 items-center justify-center rounded-full"
            style={
              isSelected
                ? {
                    backgroundColor: isDarkMode ? '#636366' : '#FFFFFF',
                    shadowColor: '#000',
                    shadowOpacity: 0.12,
                    shadowRadius: 4,
                    shadowOffset: { width: 0, height: 1 },
                  }
                : undefined
            }
          >
            <Text variant="subheadline" emphasized={isSelected} numberOfLines={1}>
              {item.title}
            </Text>
          </PressableScale>
        );
      })}
    </View>
  );
};

export const SegmentedControl = (props: SegmentedControlProps) => {
  const isDarkMode = useSettingsStore((state) => state.isDarkMode);
  if (Platform.OS !== 'ios') return <FallbackSegmentedControl {...props} />;
  const { items, selectedId, onSelect, testID } = props;
  const selectedIndex = items.findIndex((item) => item.id === selectedId);
  return (
    <NativeSegmentedControl
      testID={testID}
      style={{ flex: 1, minHeight: SEGMENTED_CONTROL_HEIGHT }}
      appearance={isDarkMode ? 'dark' : 'light'}
      values={items.map((item) => item.title)}
      selectedIndex={selectedIndex === -1 ? undefined : selectedIndex}
      onChange={(event) => {
        const item = items[event.nativeEvent.selectedSegmentIndex];
        if (item) onSelect(item.id);
      }}
    />
  );
};

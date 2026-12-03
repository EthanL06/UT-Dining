import { type MenuAction, MenuView } from '@expo/ui/community/menu';
import { ChevronDown } from 'lucide-react-native';
import { View } from 'react-native';
import { Image } from '~/components/ui/Image';
import { Text } from '~/components/ui/Text';
import { PAYMENT_INFO_ICONS } from '~/data/PaymentInfo';
import { useSettingsStore } from '~/store/useSettingsStore';
import { haptics } from '~/utils/haptics';
import { isPayWith, PAY_WITH_OPTIONS, type PayWith, payWithLabel } from '~/utils/mapFilters';
import { useTheme } from '~/utils/theme';

export const PayWithMenu = ({
  payWith,
  onChange,
}: {
  payWith: PayWith;
  onChange: (payWith: PayWith) => void;
}) => {
  const theme = useTheme();
  const isDarkMode = useSettingsStore((state) => state.isDarkMode);
  const isOn = payWith !== 'any';
  const label = payWithLabel(payWith);

  const actions: MenuAction[] = [
    {
      id: 'pay-with',
      title: 'Show places that take',
      displayInline: true,
      subactions: PAY_WITH_OPTIONS.map((option) => ({
        id: option.id,
        title: option.title,
        state: option.id === payWith ? 'on' : 'off',
      })),
    },
  ];

  return (
    <MenuView
      testID="map-filter-pay"
      colorScheme={isDarkMode ? 'dark' : 'light'}
      actions={actions}
      onPressAction={({ nativeEvent }) => {
        const next = nativeEvent.event;
        if (!isPayWith(next) || next === payWith) return;
        haptics.selection();
        onChange(next);
      }}
    >
      <View
        accessible
        accessibilityRole="button"
        accessibilityLabel={isOn ? `Pay with, ${label}` : 'Pay with'}
        accessibilityState={{ selected: isOn }}
        className="h-[34px] flex-row items-center gap-x-1.5 rounded-full px-3.5"
        style={{ backgroundColor: isOn ? theme.tint : theme.fill }}
      >
        {isOn && (
          <Image
            source={PAYMENT_INFO_ICONS[payWith]}
            className="size-5 rounded-full"
            contentFit="contain"
          />
        )}
        <Text variant="subheadline" emphasized tone={isOn ? 'onTint' : 'primary'}>
          {label}
        </Text>
        <ChevronDown size={14} strokeWidth={2.8} color={isOn ? '#FFFFFF' : theme.label} />
      </View>
    </MenuView>
  );
};

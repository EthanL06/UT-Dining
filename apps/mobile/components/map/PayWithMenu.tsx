import { MenuView } from '@expo/ui/community/menu';
import { Host, HStack, Menu, Section, Spacer, Toggle } from '@expo/ui/swift-ui';
import {
  accessibilityLabel,
  buttonStyle,
  contentShape,
  frame,
  shapes,
} from '@expo/ui/swift-ui/modifiers';
import { ChevronDown } from 'lucide-react-native';
import { useState } from 'react';
import { Platform, View } from 'react-native';
import { Image } from '~/components/ui/Image';
import { Text } from '~/components/ui/Text';
import { PAYMENT_INFO_ICONS } from '~/data/PaymentInfo';
import { useSettingsStore } from '~/store/useSettingsStore';
import { haptics } from '~/utils/haptics';
import { isPayWith, PAY_WITH_OPTIONS, type PayWith, payWithLabel } from '~/utils/mapFilters';
import { useTheme } from '~/utils/theme';

const MENU_TITLE = 'Show places that take';
const CHIP_HEIGHT = 34;
const COIN_OPTIONS = PAY_WITH_OPTIONS.flatMap((option) => (option.id === 'any' ? [] : [option.id]));

const chipAccessibilityLabel = (payWith: PayWith) =>
  payWith === 'any' ? 'Pay with' : `Pay with, ${payWithLabel(payWith)}`;

const PayWithChip = ({
  payWith,
  hidden = false,
  onWidth,
}: {
  payWith: PayWith;
  hidden?: boolean;
  onWidth?: (width: number) => void;
}) => {
  const theme = useTheme();
  const isOn = payWith !== 'any';
  return (
    <View
      accessible={!hidden}
      accessibilityElementsHidden={hidden}
      importantForAccessibility={hidden ? 'no-hide-descendants' : 'auto'}
      accessibilityRole="button"
      accessibilityLabel={chipAccessibilityLabel(payWith)}
      accessibilityState={{ selected: isOn }}
      onLayout={({ nativeEvent }) => onWidth?.(Math.ceil(nativeEvent.layout.width))}
      className="flex-row items-center gap-x-1.5 rounded-full px-3.5"
      style={{ height: CHIP_HEIGHT, backgroundColor: isOn ? theme.tint : theme.fill }}
    >
      <View
        className="h-5 overflow-hidden"
        style={isOn ? { width: 20 } : { width: 0, marginRight: -6 }}
      >
        {COIN_OPTIONS.map((option) => (
          <Image
            key={option}
            source={PAYMENT_INFO_ICONS[option]}
            className="absolute size-5 rounded-full"
            contentFit="contain"
            style={{ opacity: option === payWith ? 1 : 0 }}
          />
        ))}
      </View>
      <Text variant="subheadline" emphasized tone={isOn ? 'onTint' : 'primary'}>
        {payWithLabel(payWith)}
      </Text>
      <ChevronDown size={14} strokeWidth={2.8} color={isOn ? '#FFFFFF' : theme.label} />
    </View>
  );
};

type PayWithMenuProps = { payWith: PayWith; onChange: (payWith: PayWith) => void };

const pick = ({ payWith, onChange }: PayWithMenuProps, next: string) => {
  if (!isPayWith(next) || next === payWith) return;
  haptics.selection();
  onChange(next);
};

const IosPayWithMenu = (props: PayWithMenuProps) => {
  const [width, setWidth] = useState<number | undefined>(undefined);
  return (
    <View style={{ height: CHIP_HEIGHT }}>
      <PayWithChip payWith={props.payWith} hidden onWidth={setWidth} />
      {width !== undefined && (
        <Host
          testID="map-filter-pay"
          ignoreSafeArea="all"
          style={{ position: 'absolute', top: 0, left: 0, width, height: CHIP_HEIGHT }}
        >
          <Menu
            modifiers={[buttonStyle('plain')]}
            label={
              <HStack
                modifiers={[
                  frame({ width, height: CHIP_HEIGHT }),
                  contentShape(shapes.capsule()),
                  accessibilityLabel(chipAccessibilityLabel(props.payWith)),
                ]}
              >
                <Spacer />
              </HStack>
            }
          >
            <Section title={MENU_TITLE}>
              {PAY_WITH_OPTIONS.map((option) => (
                <Toggle
                  key={option.id}
                  label={option.title}
                  isOn={option.id === props.payWith}
                  onIsOnChange={() => pick(props, option.id)}
                />
              ))}
            </Section>
          </Menu>
        </Host>
      )}
    </View>
  );
};

const FallbackPayWithMenu = (props: PayWithMenuProps) => {
  const isDarkMode = useSettingsStore((state) => state.isDarkMode);
  return (
    <MenuView
      testID="map-filter-pay"
      colorScheme={isDarkMode ? 'dark' : 'light'}
      actions={[
        {
          id: 'pay-with',
          title: MENU_TITLE,
          displayInline: true,
          subactions: PAY_WITH_OPTIONS.map((option) => ({
            id: option.id,
            title: option.title,
            state: option.id === props.payWith ? 'on' : 'off',
          })),
        },
      ]}
      onPressAction={({ nativeEvent }) => pick(props, nativeEvent.event)}
    >
      <PayWithChip payWith={props.payWith} />
    </MenuView>
  );
};

export const PayWithMenu = Platform.OS === 'ios' ? IosPayWithMenu : FallbackPayWithMenu;

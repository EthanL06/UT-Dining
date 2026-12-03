import { MenuView } from '@expo/ui/community/menu';
import {
  Host,
  HStack,
  Menu,
  Section,
  Image as SwiftImage,
  Text as SwiftText,
  Toggle,
} from '@expo/ui/swift-ui';
import {
  accessibilityLabel,
  background,
  buttonStyle,
  font,
  foregroundStyle,
  frame,
  lineLimit,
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

const PayWithChip = ({ payWith }: { payWith: PayWith }) => {
  const theme = useTheme();
  const isOn = payWith !== 'any';
  const label = payWithLabel(payWith);
  return (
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
  );
};

type PayWithMenuProps = { payWith: PayWith; onChange: (payWith: PayWith) => void };

const pick = ({ payWith, onChange }: PayWithMenuProps, next: string) => {
  if (!isPayWith(next) || next === payWith) return;
  haptics.selection();
  onChange(next);
};

const CHIP_HEIGHT = 34;
const CHIP_PADDING = 27;
const CHEVRON_WIDTH = 16;

const useLabelWidths = () => {
  const [widths, setWidths] = useState<Partial<Record<PayWith, number>>>({});
  const measure = (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ position: 'absolute', top: 0, left: 0, width: 1000, opacity: 0 }}
    >
      {PAY_WITH_OPTIONS.map((option) => (
        <Text
          key={option.id}
          variant="subheadline"
          emphasized
          numberOfLines={1}
          style={{ position: 'absolute', top: 0, left: 0 }}
          onLayout={({ nativeEvent }) => {
            const width = Math.ceil(nativeEvent.layout.width);
            setWidths((current) =>
              current[option.id] === width ? current : { ...current, [option.id]: width },
            );
          }}
        >
          {payWithLabel(option.id)}
        </Text>
      ))}
    </View>
  );
  return { widths, measure };
};

const IosPayWithMenu = (props: PayWithMenuProps) => {
  const theme = useTheme();
  const { widths, measure } = useLabelWidths();
  const isOn = props.payWith !== 'any';
  const color = isOn ? '#FFFFFF' : theme.label;
  const labelWidth = widths[props.payWith];
  const width = labelWidth === undefined ? undefined : labelWidth + CHIP_PADDING + CHEVRON_WIDTH;
  return (
    <View style={{ width, height: CHIP_HEIGHT }}>
      {measure}
      {width !== undefined && (
        <Host testID="map-filter-pay" ignoreSafeArea="all" style={{ width, height: CHIP_HEIGHT }}>
          <Menu
            modifiers={[buttonStyle('plain')]}
            label={
              <HStack
                spacing={5}
                modifiers={[
                  frame({ width, height: CHIP_HEIGHT }),
                  background(isOn ? theme.tint : theme.fill, shapes.capsule()),
                  accessibilityLabel(isOn ? `Pay with, ${props.payWith}` : 'Pay with'),
                ]}
              >
                <SwiftText
                  modifiers={[
                    font({ textStyle: 'subheadline', weight: 'semibold' }),
                    foregroundStyle(color),
                    lineLimit(1),
                  ]}
                >
                  {payWithLabel(props.payWith)}
                </SwiftText>
                <SwiftImage systemName="chevron.down" size={11} color={color} />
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

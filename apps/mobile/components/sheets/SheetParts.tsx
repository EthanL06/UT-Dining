import type { ReactNode } from 'react';
import { View } from 'react-native';
import ActionSheet, { ScrollView } from 'react-native-actions-sheet';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CloseButton } from '~/components/ui/IconButton';
import { OverflowScrollView } from '~/components/ui/OverflowScrollView';
import { PressableScale } from '~/components/ui/PressableScale';
import { Text } from '~/components/ui/Text';
import { useTheme } from '~/utils/theme';

const SHEET_RADIUS = 34;
const SHEET_MAX_SCROLL_HEIGHT = 560;

export const AppSheet = ({ id, children }: { id: string; children: ReactNode }) => {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  return (
    <ActionSheet
      id={id}
      defaultOverlayOpacity={0.3}
      containerStyle={{
        backgroundColor: theme.sheet,
        borderTopLeftRadius: SHEET_RADIUS,
        borderTopRightRadius: SHEET_RADIUS,
      }}
      indicatorStyle={{ backgroundColor: theme.tertiaryLabel, width: 36 }}
      gestureEnabled
      safeAreaInsets={insets}
      useBottomSafeAreaPadding
    >
      {children}
    </ActionSheet>
  );
};

export const SheetScroll = ({
  maxHeight = SHEET_MAX_SCROLL_HEIGHT,
  children,
}: {
  maxHeight?: number | null;
  children: ReactNode;
}) => (
  <OverflowScrollView
    as={ScrollView}
    showsVerticalScrollIndicator={false}
    style={maxHeight === null ? undefined : { maxHeight }}
  >
    {children}
  </OverflowScrollView>
);

export const SheetTextButton = ({
  label,
  onPress,
  testID,
  emphasized = false,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  testID?: string;
  emphasized?: boolean;
  disabled?: boolean;
}) => {
  const theme = useTheme();
  return (
    <PressableScale
      testID={testID}
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      className="h-9 justify-center rounded-full px-3.5"
      style={{ backgroundColor: theme.sheetCard, opacity: disabled ? 0.5 : 1 }}
    >
      <Text variant="subheadline" emphasized={emphasized} tone={emphasized ? 'tint' : 'primary'}>
        {label}
      </Text>
    </PressableScale>
  );
};

type SheetDismiss =
  | { kind: 'done'; onPress: () => void; testID: string }
  | { kind: 'close'; onPress: () => void; testID: string };

const DismissButton = ({ dismiss }: { dismiss: SheetDismiss }) => {
  switch (dismiss.kind) {
    case 'done':
      return (
        <SheetTextButton
          label="Done"
          emphasized
          testID={dismiss.testID}
          onPress={dismiss.onPress}
        />
      );
    case 'close':
      return <CloseButton testID={dismiss.testID} surface="sheet" onPress={dismiss.onPress} />;
  }
};

export const SheetHeader = ({
  title,
  subtitle,
  align,
  leading,
  titleAccessory,
  dismiss,
}: {
  title: string;
  subtitle?: string;
  align: 'center' | 'leading';
  leading?: ReactNode;
  titleAccessory?: ReactNode;
  dismiss: SheetDismiss;
}) => {
  if (align === 'leading') {
    return (
      <View className="flex-row items-start gap-x-3 px-4 pt-1 pb-3">
        <View className="flex-1 justify-center pl-1" style={{ minHeight: 36 }}>
          <Text variant="title2" numberOfLines={2} accessibilityRole="header">
            {title}
          </Text>
          {subtitle && (
            <Text variant="subheadline" tone="secondary" numberOfLines={1} className="mt-0.5">
              {subtitle}
            </Text>
          )}
        </View>
        <DismissButton dismiss={dismiss} />
      </View>
    );
  }

  return (
    <View className="flex-row items-center px-4 pt-1 pb-3">
      <View className="flex-1 items-start">{leading}</View>
      <View className="flex-row items-center gap-x-1.5">
        <Text variant="headline" accessibilityRole="header">
          {title}
        </Text>
        {titleAccessory}
      </View>
      <View className="flex-1 items-end">
        <DismissButton dismiss={dismiss} />
      </View>
    </View>
  );
};

export const SheetSectionTitle = ({ title, subtitle }: { title: string; subtitle?: string }) => (
  <View className="mt-5 mb-2.5">
    <Text variant="title3">{title}</Text>
    {subtitle && (
      <Text variant="footnote" tone="secondary">
        {subtitle}
      </Text>
    )}
  </View>
);

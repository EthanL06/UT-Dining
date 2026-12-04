import type { LucideIcon } from 'lucide-react-native';
import { View } from 'react-native';
import { useTheme } from '~/utils/theme';
import { Button, type ButtonVariant } from './Button';
import { Text } from './Text';

export type EmptyStatePlacement = 'screen' | 'sheet' | 'fill';

const LAYOUT: Record<EmptyStatePlacement, string> = {
  screen: 'mx-8 mt-12 items-center gap-y-2',
  sheet: 'mx-8 mt-6 items-center gap-y-2',
  fill: 'flex-1 items-center justify-center gap-y-2 px-8',
};

const ICON_SIZE: Record<EmptyStatePlacement, number> = { screen: 36, sheet: 28, fill: 36 };

type EmptyStateProps = {
  title: string;
  body?: string;
  icon?: LucideIcon;
  action?: { label: string; onPress: () => void; testID?: string; variant?: ButtonVariant };
  placement?: EmptyStatePlacement;
  testID?: string;
  titleTestID?: string;
  backgroundColor?: string;
};

export const EmptyState = ({
  title,
  body,
  icon: Icon,
  action,
  placement = 'screen',
  testID,
  titleTestID,
  backgroundColor,
}: EmptyStateProps) => {
  const theme = useTheme();
  return (
    <View
      testID={testID}
      className={LAYOUT[placement]}
      style={backgroundColor ? { backgroundColor } : undefined}
    >
      {Icon && (
        <View className="opacity-30">
          <Icon size={ICON_SIZE[placement]} color={theme.label} fill={theme.label} />
        </View>
      )}
      <Text variant="headline" className="text-center" testID={titleTestID}>
        {title}
      </Text>
      {body && (
        <Text variant="subheadline" paragraph tone="secondary" className="text-center">
          {body}
        </Text>
      )}
      {action && (
        <Button
          testID={action.testID}
          label={action.label}
          size={placement === 'sheet' ? 'sm' : 'md'}
          variant={action.variant ?? (placement === 'sheet' ? 'secondary' : 'primary')}
          containerStyle={{ marginTop: placement === 'sheet' ? 4 : 10 }}
          style={{ alignSelf: 'center' }}
          onPress={action.onPress}
        />
      )}
    </View>
  );
};

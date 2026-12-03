import { Navigation, X } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import { PressableScale } from '~/components/ui/PressableScale';
import { Text } from '~/components/ui/Text';
import { useTheme } from '~/utils/theme';

export const NearestPrompt = ({
  canAsk,
  onAllow,
  onDismiss,
}: {
  canAsk: boolean;
  onAllow: () => void;
  onDismiss: () => void;
}) => {
  const theme = useTheme();
  return (
    <View
      testID="home-nearest-prompt"
      className="mx-4 mb-4 flex-row gap-x-3 p-4"
      style={{ backgroundColor: theme.card, borderRadius: 26, borderCurve: 'continuous' }}
    >
      <View
        className="size-9 items-center justify-center rounded-full"
        style={{ backgroundColor: theme.tintSoft }}
      >
        <Navigation size={17} color={theme.tint} fill={theme.tint} />
      </View>
      <View className="flex-1">
        <Text variant="headline" className="mb-0.5 pr-7">
          See what's closest first
        </Text>
        <Text variant="subheadline" tone="secondary" paragraph className="mb-3">
          {canAsk
            ? "Allow location and we'll sort open places by distance. Your location never leaves your phone."
            : "Allow location in Settings and we'll sort open places by distance. Your location never leaves your phone."}
        </Text>
        <PressableScale
          testID="home-nearest-allow"
          accessibilityRole="button"
          onPress={onAllow}
          className="h-9 justify-center self-start rounded-full px-4"
          style={{ backgroundColor: theme.tint }}
        >
          <Text variant="subheadline" emphasized tone="onTint">
            {canAsk ? 'Allow Location' : 'Open Settings'}
          </Text>
        </PressableScale>
      </View>
      <Pressable
        testID="home-nearest-dismiss"
        accessibilityRole="button"
        accessibilityLabel="Dismiss"
        hitSlop={8}
        onPress={onDismiss}
        className="absolute top-2.5 right-2.5 size-[30px] items-center justify-center rounded-full"
        style={{ backgroundColor: theme.fill }}
      >
        <X size={14} color={theme.secondaryLabel} strokeWidth={3} />
      </Pressable>
    </View>
  );
};

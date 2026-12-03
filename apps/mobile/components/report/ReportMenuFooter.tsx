import { Flag } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import { SheetManager } from 'react-native-actions-sheet';
import { GlassSurface } from '~/components/ui/Glass';
import { Text } from '~/components/ui/Text';
import { useTheme } from '~/utils/theme';

export const ReportMenuFooter = ({
  location,
  date,
  meal,
}: {
  location: string;
  date: string;
  meal: string | null;
}) => {
  const theme = useTheme();

  return (
    <View className="items-center gap-y-2 pt-8 pb-2">
      <Text variant="footnote" tone="secondary">
        Not what's being served?
      </Text>
      <Pressable
        testID="report-menu-button"
        accessibilityRole="button"
        onPress={() => {
          void SheetManager.show('report-wrong-info', {
            payload: { location, start: 'menu', date, meal: meal ?? undefined },
          });
        }}
        style={{ height: 40, borderRadius: 20 }}
      >
        <GlassSurface
          isInteractive
          fallbackColor={theme.card}
          style={[StyleSheet.absoluteFill, { borderRadius: 20 }]}
        />
        <View pointerEvents="none" className="h-10 flex-row items-center gap-x-2 px-4">
          <Flag size={15} color={theme.tint} strokeWidth={2.2} />
          <Text variant="subheadline" emphasized tone="tint">
            Report Wrong Menu
          </Text>
        </View>
      </Pressable>
    </View>
  );
};

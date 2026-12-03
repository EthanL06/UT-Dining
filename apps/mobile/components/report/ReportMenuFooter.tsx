import { Flag } from 'lucide-react-native';
import { View } from 'react-native';
import { SheetManager } from 'react-native-actions-sheet';
import { GroupedRow, GroupedSection, IconSquare } from '~/components/ui/Grouped';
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
    <View className="pt-6">
      <GroupedSection>
        <GroupedRow
          isFirst
          testID="report-menu-button"
          separatorInset={58}
          leading={<IconSquare Icon={Flag} color={theme.tint} />}
          title="Report Wrong Menu"
          showChevron
          onPress={() => {
            void SheetManager.show('report-wrong-info', {
              payload: { location, start: 'menu', date, meal: meal ?? undefined },
            });
          }}
        />
      </GroupedSection>
    </View>
  );
};

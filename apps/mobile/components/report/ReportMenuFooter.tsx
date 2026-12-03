import { Flag } from 'lucide-react-native';
import { View } from 'react-native';
import { openReport } from '~/components/report/openReport';
import { GroupedRow, GroupedSection, IconSquare } from '~/components/ui/Grouped';
import { withSectionBoundary } from '~/components/ui/SectionBoundary';
import { useTheme } from '~/utils/theme';

const ReportMenuFooterContent = ({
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
            openReport({ location, start: 'menu', date, meal: meal ?? undefined });
          }}
        />
      </GroupedSection>
    </View>
  );
};

export const ReportMenuFooter = withSectionBoundary('report-menu-footer', ReportMenuFooterContent);

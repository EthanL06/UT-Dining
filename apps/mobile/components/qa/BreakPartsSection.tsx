import { Unplug } from 'lucide-react-native';
import { GroupedRow, GroupedSection, IconSquare } from '~/components/ui/Grouped';
import { Switch } from '~/components/ui/Switch';
import { useQaBreakStore } from '~/store/useQaBreakStore';
import { haptics } from '~/utils/haptics';
import { QA_BREAK_PART_IDS, QA_BREAK_PARTS } from '~/utils/qaBreak';
import { COLORS, ROW_INSET } from './shared';

export const BreakPartsSection = () => {
  const broken = useQaBreakStore((state) => state.broken);
  const toggle = useQaBreakStore((state) => state.toggle);

  return (
    <GroupedSection
      header="Break a Part"
      footer="Breaks one part on purpose. It should disappear while menus and everything else keep working. Notifications and About Download applies on the next pull to refresh."
    >
      {QA_BREAK_PART_IDS.map((part, index) => {
        const title = QA_BREAK_PARTS[part].title;
        return (
          <GroupedRow
            key={part}
            isFirst={index === 0}
            separatorInset={ROW_INSET}
            leading={<IconSquare Icon={Unplug} color={COLORS.red} />}
            title={title}
            trailing={
              <Switch
                testID={`qa-break-${part}`}
                accessibilityLabel={`Break ${title}`}
                value={broken.includes(part)}
                onValueChange={(on) => {
                  haptics.selection();
                  toggle(part, on);
                }}
              />
            }
          />
        );
      })}
    </GroupedSection>
  );
};

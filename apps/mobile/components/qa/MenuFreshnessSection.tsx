import { Check, CircleAlert, Clock, Wifi, WifiOff } from 'lucide-react-native';
import { GroupedRow, GroupedSection, IconSquare } from '~/components/ui/Grouped';
import { useQaMenuFreshnessStore } from '~/store/useQaMenuFreshnessStore';
import { haptics } from '~/utils/haptics';
import type { MenuFreshnessOverride } from '~/utils/menuFreshness';
import { useTheme } from '~/utils/theme';
import { COLORS, ROW_INSET } from './shared';

const OPTIONS: {
  override: MenuFreshnessOverride;
  title: string;
  Icon: typeof Check;
  color: string;
}[] = [
  { override: 'live', title: 'Real Connection', Icon: Wifi, color: COLORS.gray },
  { override: 'offline', title: 'Simulate Offline', Icon: WifiOff, color: COLORS.gray },
  {
    override: 'failed',
    title: "Simulate Couldn't Update",
    Icon: CircleAlert,
    color: COLORS.yellow,
  },
  { override: 'yesterday', title: 'Last Update Was Yesterday', Icon: Clock, color: COLORS.yellow },
];

export const MenuFreshnessSection = () => {
  const theme = useTheme();
  const override = useQaMenuFreshnessStore((state) => state.override);
  const setOverride = useQaMenuFreshnessStore((state) => state.setOverride);

  return (
    <GroupedSection
      header="Offline and Old Menus"
      footer="Shows the offline or out-of-date toast on menus and Search, and the note on Home. Retry clears Last Update Was Yesterday when it works."
    >
      {OPTIONS.map((option, index) => (
        <GroupedRow
          key={option.override}
          isFirst={index === 0}
          separatorInset={ROW_INSET}
          testID={`qa-menu-freshness-${option.override}`}
          leading={<IconSquare Icon={option.Icon} color={option.color} />}
          title={option.title}
          selected={override === option.override}
          trailing={override === option.override ? <Check size={18} color={theme.tint} /> : null}
          onPress={() => {
            if (override === option.override) return;
            haptics.selection();
            setOverride(option.override);
          }}
        />
      ))}
    </GroupedSection>
  );
};

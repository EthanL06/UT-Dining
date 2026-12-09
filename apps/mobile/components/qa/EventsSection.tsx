import { CalendarDays } from 'lucide-react-native';
import { GroupedRow, GroupedSection, IconSquare } from '~/components/ui/Grouped';
import { Switch } from '~/components/ui/Switch';
import { useQaEventsStore } from '~/store/useQaEventsStore';
import { haptics } from '~/utils/haptics';
import { COLORS, ROW_INSET } from './shared';

export const EventsSection = () => {
  const sample = useQaEventsStore((state) => state.sample);
  const setSample = useQaEventsStore((state) => state.setSample);

  return (
    <GroupedSection
      header="Events"
      footer="Shows five sample events on this phone: one happening now, one tonight, one tomorrow, one without a photo and a three-day event."
    >
      <GroupedRow
        isFirst
        separatorInset={ROW_INSET}
        leading={<IconSquare Icon={CalendarDays} color={COLORS.purple} />}
        title="Sample Events"
        trailing={
          <Switch
            testID="qa-sample-events"
            accessibilityLabel="Sample Events"
            value={sample}
            onValueChange={(on) => {
              haptics.selection();
              setSample(on);
            }}
          />
        }
      />
    </GroupedSection>
  );
};

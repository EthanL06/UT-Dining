import { CalendarDays } from 'lucide-react-native';
import { GroupedSection, IconToggleRow } from '~/components/ui/Grouped';
import { useQaEventsStore } from '~/store/useQaEventsStore';
import { haptics } from '~/utils/haptics';
import { COLORS } from './shared';

export const EventsSection = () => {
  const sample = useQaEventsStore((state) => state.sample);
  const setSample = useQaEventsStore((state) => state.setSample);

  return (
    <GroupedSection
      header="Events"
      footer="Shows five sample events on this phone: one happening now, one tonight, one tomorrow, one without a photo and a three-day event."
    >
      <IconToggleRow
        isFirst
        Icon={CalendarDays}
        color={COLORS.purple}
        title="Sample Events"
        switchTestID="qa-sample-events"
        value={sample}
        onValueChange={(on) => {
          haptics.selection();
          setSample(on);
        }}
      />
    </GroupedSection>
  );
};

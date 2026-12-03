import { Timer, TimerOff } from 'lucide-react-native';
import { Alert } from 'react-native';
import { GroupedSection } from '~/components/ui/Grouped';
import { placeLink } from '~/hooks/useClosingActivity';
import {
  endClosingActivities,
  startClosingActivity,
} from '~/services/liveActivity/closingActivity';
import { useClosingActivityStore } from '~/store/useClosingActivityStore';
import { qaClosingActivityProps } from '~/utils/closingActivity';
import { ActionRow, COLORS, useActionStatus } from './shared';

const PLACE = 'J2 Dining';

export const LiveActivitySection = () => {
  const setTracked = useClosingActivityStore((state) => state.setTracked);
  const { run, detail } = useActionStatus();

  const start = (minutes: number) =>
    run(`closes-${minutes}`, async () => {
      const props = qaClosingActivityProps(PLACE, new Date(), minutes);
      const result = await startClosingActivity(props, placeLink(PLACE), new Date(props.closesAt));
      switch (result) {
        case 'started':
          setTracked({ location: PLACE, closesAt: props.closesAt });
          return;
        case 'blocked':
          Alert.alert('Live Activities are off', 'Turn them on for UT Dining (Dev) in Settings.');
          throw new Error('Live Activities are off');
        case 'unsupported':
          throw new Error('This build has no Live Activities');
      }
    });

  return (
    <GroupedSection
      header="Live Activity"
      footer="Starts the closing countdown for J2 Dining on the real clock, whatever its hours. Lock the phone to see it, and wait for it to switch to Closed."
    >
      <ActionRow
        isFirst
        testID="qa-live-activity-2"
        title="Closes in 2 Minutes"
        Icon={Timer}
        color={COLORS.orange}
        detail={detail('closes-2')}
        onPress={() => void start(2)}
      />
      <ActionRow
        testID="qa-live-activity-75"
        title="Closes in 75 Minutes"
        Icon={Timer}
        color={COLORS.orange}
        detail={detail('closes-75')}
        onPress={() => void start(75)}
      />
      <ActionRow
        testID="qa-live-activity-stop"
        title="Stop Countdown"
        Icon={TimerOff}
        color={COLORS.gray}
        detail={detail('stop')}
        onPress={() =>
          void run('stop', async () => {
            await endClosingActivities();
            setTracked(null);
          })
        }
      />
    </GroupedSection>
  );
};

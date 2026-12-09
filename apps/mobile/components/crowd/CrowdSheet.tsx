import {
  CROWD_LEVELS,
  type CrowdNow,
  crowdLevelLabel,
  LINE_CHOICES,
  lineChoiceLabel,
  lineLabel,
  toCentralTime,
  WEEKDAYS,
} from '@ut-dining/core';
import { router } from 'expo-router';
import { Check } from 'lucide-react-native';
import { useReducer } from 'react';
import { View } from 'react-native';
import { SheetHeader } from '~/components/sheets/SheetParts';
import { Button } from '~/components/ui/Button';
import { Chip } from '~/components/ui/Chip';
import { GroupedRow, GroupedSection } from '~/components/ui/Grouped';
import { Notice } from '~/components/ui/Notice';
import { SkeletonBar, SkeletonPulse } from '~/components/ui/Skeleton';
import { Text } from '~/components/ui/Text';
import { useCrowdCurve, useCrowdNow, useRefreshCrowdNow } from '~/hooks/useCrowd';
import { useLocationDetails } from '~/hooks/useLocationDetails';
import { useLocationIdsWithMenus } from '~/hooks/useLocationIdsWithMenus';
import { useNow } from '~/hooks/useNow';
import { sendCrowdReport } from '~/services/crowd/crowd';
import { useSettingsStore } from '~/store/useSettingsStore';
import { canSendCrowdReport, crowdSheetReducer, initialCrowdStep } from '~/utils/crowdReportForm';
import { crowdSheetView } from '~/utils/crowdView';
import { getTodayInCentralTime } from '~/utils/date';
import { haptics } from '~/utils/haptics';
import { isLocationOpenNow } from '~/utils/locationStatus';
import { useLocationName } from '~/utils/locations';
import { useTheme } from '~/utils/theme';
import { CrowdBars } from './CrowdBars';
import { PopularTimesChart } from './PopularTimesChart';

const LiveSummary = ({ now, isOpen }: { now: CrowdNow; isOpen: boolean }) => {
  const theme = useTheme();
  if (now.kind === 'unknown') {
    return (
      <View testID="crowd-live" className="h-[32px] justify-center">
        <Text variant="title3" emphasized tone="secondary">
          {isOpen ? 'No one has said yet' : 'Closed now'}
        </Text>
      </View>
    );
  }
  return (
    <View testID="crowd-live" className="h-[32px] flex-row items-center gap-x-2.5">
      <CrowdBars level={now.level} />
      <Text variant="title3" emphasized color={theme.tint} className="flex-1">
        {crowdLevelLabel(now.level)}
      </Text>
      {now.kind === 'reports' && now.lineMinutes !== null && (
        <Text variant="subheadline" emphasized tone="secondary">
          {lineLabel(now.lineMinutes)}
        </Text>
      )}
    </View>
  );
};

const PopularTimesHeading = () => (
  <Text variant="headline" className="-mb-1">
    Popular Times
  </Text>
);

const Divider = () => {
  const theme = useTheme();
  return <View className="h-px" style={{ backgroundColor: theme.separator }} />;
};

const OverviewSkeleton = () => (
  <SkeletonPulse testID="crowd-loading" label="Loading how busy it is">
    <View className="gap-y-4">
      <View className="h-[32px] justify-center">
        <SkeletonBar width={140} height={24} radius={8} />
      </View>
      <Divider />
      <PopularTimesHeading />
      <SkeletonBar width="100%" height={32} />
      <SkeletonBar width="100%" height={170} radius={10} />
    </View>
  </SkeletonPulse>
);

export const CrowdSheet = ({ location }: { location: string }) => {
  const theme = useTheme();
  const { locationData } = useLocationDetails(location);
  const useColloquialNames = useSettingsStore((state) => state.useColloquialNames);
  const placeName = useLocationName(location, useColloquialNames);
  const clock = useNow();
  const withMenus = useLocationIdsWithMenus(getTodayInCentralTime());
  const isOpen = locationData ? isLocationOpenNow(locationData, withMenus, clock) : false;
  const locationId = locationData?.id ?? null;
  const { crowd } = useCrowdNow();
  const curve = useCrowdCurve(locationId);
  const refresh = useRefreshCrowdNow();
  const [step, dispatch] = useReducer(crowdSheetReducer, initialCrowdStep);
  const view = crowdSheetView({ isOpen, locationId, crowd, curve });
  const central = toCentralTime(clock);
  const today = WEEKDAYS.indexOf(central.day);
  const currentHour = Math.floor(central.time / 100);

  const send = async () => {
    if (step.kind !== 'report' || step.level === null || !locationId) return;
    dispatch({ type: 'submit' });
    const outcome = await sendCrowdReport(locationId, step.level, step.line);
    if (outcome === 'sent') {
      haptics.success();
      await refresh();
    } else if (outcome === 'limited') {
      haptics.warning();
    } else {
      haptics.error();
    }
    dispatch({ type: 'result', outcome });
  };

  if (step.kind === 'report') {
    const sending = step.send === 'sending';
    return (
      <View style={{ backgroundColor: theme.sheet }}>
        <View className="pt-5">
          <SheetHeader
            title="How Busy Is It?"
            subtitle={placeName}
            align="leading"
            dismiss={{
              kind: 'close',
              testID: 'crowd-report-close',
              onPress: () => dispatch({ type: 'cancel' }),
            }}
          />
        </View>
        <GroupedSection surface="sheet">
          {CROWD_LEVELS.map((level, index) => (
            <GroupedRow
              key={level}
              testID={`crowd-level-${level}`}
              isFirst={index === 0}
              separatorInset={52}
              leading={<CrowdBars level={level} />}
              title={crowdLevelLabel(level)}
              selected={step.level === level}
              disabled={sending}
              trailing={
                step.level === level ? (
                  <Check size={20} color={theme.tint} strokeWidth={2.6} />
                ) : undefined
              }
              onPress={() => {
                if (step.level !== level) haptics.selection();
                dispatch({ type: 'pickLevel', level });
              }}
            />
          ))}
        </GroupedSection>
        <View className="gap-y-2 px-4">
          <Text variant="footnote" tone="secondary" className="px-1">
            Line (optional)
          </Text>
          <View className="flex-row flex-wrap gap-2" accessibilityRole="radiogroup">
            {LINE_CHOICES.map((line) => (
              <Chip
                key={line}
                testID={`crowd-line-${line}`}
                label={lineChoiceLabel(line)}
                size="md"
                surface="sheet"
                role="radio"
                selected={step.line === line}
                disabled={sending}
                onPress={() => dispatch({ type: 'pickLine', line })}
              />
            ))}
          </View>
        </View>
        <View className="gap-y-3 px-4 pt-5 pb-6">
          {step.send === 'limited' && (
            <Notice
              testID="crowd-limited"
              tone="warning"
              title="You've sent a lot of reports today"
              body="Thanks for the help. You can send more tomorrow."
            />
          )}
          {step.send === 'failed' && (
            <Notice
              testID="crowd-failed"
              tone="danger"
              title="We couldn't send your report"
              body="Check your connection and try again."
            />
          )}
          <Button
            testID="crowd-send-button"
            label={sending ? 'Sending…' : 'Send Report'}
            size="xl"
            fullWidth
            disabled={!canSendCrowdReport(step)}
            busy={sending}
            onPress={() => {
              void send();
            }}
          />
        </View>
      </View>
    );
  }

  return (
    <View style={{ backgroundColor: theme.sheet }}>
      <View className="pt-5">
        <SheetHeader
          title="How Busy"
          subtitle={placeName}
          align="leading"
          dismiss={{ kind: 'close', testID: 'crowd-close', onPress: () => router.back() }}
        />
      </View>
      <View
        className="mx-4 gap-y-4 p-4"
        style={{ backgroundColor: theme.sheetCard, borderRadius: 26, borderCurve: 'continuous' }}
      >
        {(() => {
          switch (view.kind) {
            case 'loading':
              return <OverviewSkeleton />;
            case 'ready':
              return (
                <>
                  <LiveSummary now={view.now} isOpen={isOpen} />
                  <Divider />
                  <PopularTimesHeading />
                  {view.times.kind === 'ready' ? (
                    <PopularTimesChart
                      days={view.times.days}
                      today={today}
                      currentHour={currentHour}
                    />
                  ) : (
                    <Text variant="subheadline" tone="secondary" testID="crowd-times-empty">
                      We don't know the usual busy times here yet. Check back in a few weeks.
                    </Text>
                  )}
                </>
              );
          }
        })()}
      </View>
      <View className="px-4 pt-4 pb-2">
        {view.kind === 'ready' && view.canReport && (
          <Button
            testID="crowd-report-button"
            label={step.justSent ? 'Update Your Report' : 'How Busy Is It?'}
            size="xl"
            fullWidth
            variant={step.justSent ? 'secondary' : 'primary'}
            onPress={() => dispatch({ type: 'startReport' })}
          />
        )}
      </View>
    </View>
  );
};

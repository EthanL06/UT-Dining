import { formatCentralDateKey } from '@ut-dining/core';
import {
  Clock,
  Ellipsis,
  type LucideIcon,
  MapPin,
  Store,
  UtensilsCrossed,
  X,
} from 'lucide-react-native';
import { useReducer, useRef, useState } from 'react';
import { Keyboard, type ScrollViewInstance, View } from 'react-native';
import ActionSheet, { ScrollView, type SheetProps, useSheetRef } from 'react-native-actions-sheet';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GlassButton } from '~/components/ui/Glass';
import { OverflowScrollView } from '~/components/ui/OverflowScrollView';
import { PressableScale } from '~/components/ui/PressableScale';
import { Text, TextInput } from '~/components/ui/Text';
import { useLocationDetails } from '~/hooks/useLocationDetails';
import { submitReport } from '~/services/reports/reports';
import { useReportToastStore } from '~/store/useReportToastStore';
import { useSettingsStore } from '~/store/useSettingsStore';
import { haptics } from '~/utils/haptics';
import { useLocationName } from '~/utils/locations';
import {
  canSend,
  detailChoices,
  initialReportForm,
  NOTE_LIMIT,
  type ReportKind,
  type ReportStart,
  reportFormReducer,
  reportHeading,
  reportKinds,
  reportPayload,
} from '~/utils/reportForm';
import { useTheme } from '~/utils/theme';

const KIND_ICONS: Record<ReportKind, LucideIcon> = {
  hours: Clock,
  menu: UtensilsCrossed,
  open_closed: Store,
  place: MapPin,
  other: Ellipsis,
};

const subtitleFor = (
  start: ReportStart,
  placeName: string,
  payload: { foodName?: string; date?: string; meal?: string },
) => {
  switch (start) {
    case 'place':
      return "Pick one. We'll take a look.";
    case 'dish':
      return [payload.foodName, placeName].filter(Boolean).join(' · ');
    case 'menu': {
      const parts = [placeName];
      if (payload.meal) parts.push(payload.meal);
      if (payload.date)
        parts.push(
          formatCentralDateKey(payload.date, { weekday: 'short', month: 'short', day: 'numeric' }),
        );
      return parts.join(' · ');
    }
  }
};

const notePlaceholder = (start: ReportStart, report: ReportKind) => {
  if (start === 'dish') return 'For example, the label says it has nuts.';
  switch (report) {
    case 'hours':
    case 'open_closed':
      return 'For example, the sign on the door says 07:00 PM.';
    case 'menu':
      return "For example, there's no tofu bowl at lunch.";
    case 'place':
      return 'For example, the entrance is on 21st Street.';
    case 'other':
      return 'Tell us what you saw.';
  }
};

const Chip = ({
  testID,
  label,
  Icon,
  selected,
  disabled,
  onPress,
}: {
  testID: string;
  label: string;
  Icon?: LucideIcon;
  selected: boolean;
  disabled: boolean;
  onPress: () => void;
}) => {
  const theme = useTheme();
  const color = selected ? '#FFFFFF' : theme.label;

  return (
    <PressableScale
      testID={testID}
      accessibilityRole="radio"
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      className="h-11 flex-row items-center gap-x-2 rounded-full px-4"
      style={{ backgroundColor: selected ? theme.tint : theme.fill }}
    >
      {Icon && <Icon size={17} color={color} strokeWidth={2.2} />}
      <Text variant="subheadline" emphasized={selected} color={color}>
        {label}
      </Text>
    </PressableScale>
  );
};

const ReportSheet = ({ sheetId, payload }: SheetProps<'report-wrong-info'>) => {
  const insets = useSafeAreaInsets();
  const sheetRef = useSheetRef();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const theme = useTheme();
  const start = payload?.start ?? 'place';
  const [form, dispatch] = useReducer(reportFormReducer, start, initialReportForm);
  const { locationData } = useLocationDetails(payload?.location ?? '');
  const useColloquialNames = useSettingsStore((state) => state.useColloquialNames);
  const placeName = useLocationName(payload?.location ?? '', useColloquialNames);
  const showToast = useReportToastStore((state) => state.show);
  const [isGlassRevealed, setIsGlassRevealed] = useState(false);
  const { step } = form;
  const sendable = canSend(form) && locationData !== null;
  const sending = step.kind === 'editing' && step.send === 'sending';

  const revealNote = () => {
    const subscription = Keyboard.addListener('keyboardDidShow', () => {
      subscription.remove();
      scrollRef.current?.scrollToEnd({ animated: true });
    });
  };

  const send = async () => {
    const body = reportPayload(form);
    if (!sendable || !body || !locationData) return;
    dispatch({ type: 'submit' });
    const outcome = await submitReport({
      locationId: locationData.id,
      ...body,
      foodName: payload?.foodName,
      menuDate: body.kind === 'menu' ? payload?.date : undefined,
      meal: body.kind === 'menu' ? payload?.meal : undefined,
    });
    dispatch({ type: 'result', outcome });
    switch (outcome) {
      case 'sent':
      case 'duplicate':
        haptics.success();
        showToast();
        sheetRef.current?.hide();
        return;
      case 'limited':
        haptics.warning();
        return;
      case 'failed':
        haptics.error();
        return;
    }
  };

  return (
    <ActionSheet
      id={sheetId}
      defaultOverlayOpacity={0.3}
      containerStyle={{ backgroundColor: 'transparent' }}
      disableElevation
      CustomHeaderComponent={<View />}
      gestureEnabled
      safeAreaInsets={insets}
      useBottomSafeAreaPadding={false}
      onChange={(position) => {
        if (position >= 95) setIsGlassRevealed(true);
      }}
    >
      <View
        style={{
          backgroundColor: theme.sheetCard,
          borderRadius: 36,
          borderCurve: 'continuous',
          marginHorizontal: 8,
          marginBottom: Math.max(insets.bottom - 26, 8),
          boxShadow: '0 10px 40px rgba(0, 0, 0, 0.2)',
        }}
      >
        <View className="flex-row items-start gap-x-3 px-5 pt-5 pb-4">
          <View className="flex-1">
            <Text variant="title2" accessibilityRole="header" lineBreakStrategyIOS="standard">
              {reportHeading(start, placeName)}
            </Text>
            <Text variant="subheadline" tone="secondary" numberOfLines={1} className="mt-0.5">
              {subtitleFor(start, placeName, payload ?? {})}
            </Text>
          </View>
          <GlassButton
            testID="report-close-button"
            accessibilityLabel="Close"
            size={36}
            fallbackColor={theme.fill}
            isRevealed={isGlassRevealed}
            onPress={() => sheetRef.current?.hide()}
          >
            <X size={16} color={theme.label} strokeWidth={2.6} />
          </GlassButton>
        </View>

        {step.kind === 'editing' && (
          <>
            <OverflowScrollView
              as={ScrollView}
              ref={scrollRef}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              style={{ maxHeight: 460 }}
            >
              <View className="gap-y-4 px-5 pb-4">
                {start === 'place' && (
                  <View className="flex-row flex-wrap gap-2" accessibilityRole="radiogroup">
                    {reportKinds(locationData?.has_menus ?? false).map((choice) => {
                      const kind = choice.id as ReportKind;
                      return (
                        <Chip
                          key={kind}
                          testID={`report-kind-${kind}`}
                          label={choice.label}
                          Icon={KIND_ICONS[kind]}
                          selected={step.report === kind}
                          disabled={sending}
                          onPress={() => {
                            if (step.report !== kind) haptics.selection();
                            dispatch({ type: 'pickKind', report: kind });
                          }}
                        />
                      );
                    })}
                  </View>
                )}

                {step.report !== null && detailChoices(step.report, start).length > 0 && (
                  <View className="gap-y-2">
                    <Text variant="footnote" tone="secondary" className="px-1">
                      What did you see?
                    </Text>
                    <View className="flex-row flex-wrap gap-2" accessibilityRole="radiogroup">
                      {detailChoices(step.report, start).map((choice) => (
                        <Chip
                          key={choice.id}
                          testID={`report-detail-${choice.id}`}
                          label={choice.label}
                          selected={step.detail === choice.id}
                          disabled={sending}
                          onPress={() => {
                            if (step.detail !== choice.id) haptics.selection();
                            dispatch({ type: 'pickDetail', detail: choice.id });
                          }}
                        />
                      ))}
                    </View>
                  </View>
                )}

                {step.report !== null && (
                  <View className="gap-y-2">
                    <Text variant="footnote" tone="secondary" className="px-1">
                      {step.report === 'other' ? 'What did you see?' : 'Add a note (optional)'}
                    </Text>
                    <TextInput
                      testID="report-note-input"
                      accessibilityLabel="Note"
                      multiline
                      maxLength={NOTE_LIMIT}
                      value={step.note}
                      editable={!sending}
                      onFocus={revealNote}
                      onChangeText={(note) => dispatch({ type: 'editNote', note })}
                      placeholder={notePlaceholder(start, step.report)}
                      style={{
                        minHeight: 48,
                        backgroundColor: theme.fill,
                        borderRadius: 24,
                        borderCurve: 'continuous',
                        paddingHorizontal: 16,
                        paddingTop: 13,
                        paddingBottom: 13,
                        textAlignVertical: 'top',
                      }}
                    />
                  </View>
                )}
              </View>
            </OverflowScrollView>

            <View className="px-5 pt-1 pb-5">
              {step.send === 'limited' && (
                <View
                  testID="report-limited"
                  accessibilityLiveRegion="polite"
                  className="mb-3 px-4 py-3"
                  style={{
                    backgroundColor: theme.warningSoft,
                    borderRadius: 20,
                    borderCurve: 'continuous',
                  }}
                >
                  <Text variant="subheadline" emphasized color={theme.warning}>
                    You've sent a lot of reports today
                  </Text>
                  <Text variant="footnote" tone="secondary" className="mt-0.5">
                    Thanks for the help. You can send more tomorrow.
                  </Text>
                </View>
              )}
              {step.send === 'failed' && (
                <View
                  testID="report-failed"
                  accessibilityLiveRegion="polite"
                  className="mb-3 px-4 py-3"
                  style={{
                    backgroundColor: theme.dangerSoft,
                    borderRadius: 20,
                    borderCurve: 'continuous',
                  }}
                >
                  <Text variant="subheadline" emphasized color={theme.danger}>
                    We couldn't send your report
                  </Text>
                  <Text variant="footnote" tone="secondary" className="mt-0.5">
                    Check your connection and try again.
                  </Text>
                </View>
              )}
              <PressableScale
                testID="report-send-button"
                accessibilityRole="button"
                accessibilityState={{ disabled: !sendable, busy: sending }}
                disabled={!sendable}
                onPress={() => {
                  void send();
                }}
                className="h-[52px] items-center justify-center rounded-full"
                style={{
                  backgroundColor: theme.tint,
                  opacity: sendable || sending ? 1 : 0.4,
                  boxShadow: sendable ? '0 8px 20px rgba(191, 87, 0, 0.3)' : undefined,
                }}
              >
                <Text variant="headline" color="#FFFFFF">
                  {sending ? 'Sending…' : 'Send Report'}
                </Text>
              </PressableScale>
            </View>
          </>
        )}
      </View>
    </ActionSheet>
  );
};

export default ReportSheet;

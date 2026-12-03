import { formatCentralDateKey } from '@ut-dining/core';
import { Check, ChevronLeft, X } from 'lucide-react-native';
import { useReducer, useRef, useState } from 'react';
import { Keyboard, Pressable, type ScrollViewInstance, StyleSheet, View } from 'react-native';
import ActionSheet, { ScrollView, type SheetProps, useSheetRef } from 'react-native-actions-sheet';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GlassButton, GlassSurface } from '~/components/ui/Glass';
import { GroupedRow, GroupedSection } from '~/components/ui/Grouped';
import { OverflowScrollView } from '~/components/ui/OverflowScrollView';
import { Text, TextInput } from '~/components/ui/Text';
import { useLocationDetails } from '~/hooks/useLocationDetails';
import { useNow } from '~/hooks/useNow';
import { submitReport } from '~/services/reports/reports';
import { useReportToastStore } from '~/store/useReportToastStore';
import { useSettingsStore } from '~/store/useSettingsStore';
import { haptics } from '~/utils/haptics';
import { useLocationName } from '~/utils/locations';
import {
  canGoBack,
  canSend,
  detailChoices,
  initialReportForm,
  NOTE_LIMIT,
  type ReportKind,
  reportFormReducer,
  reportKinds,
  reportPayload,
  reportTitle,
} from '~/utils/reportForm';
import { useTheme } from '~/utils/theme';
import { ReportContextCard } from './ReportContextCard';

const subtitleFor = (
  placeName: string,
  payload: { foodName?: string; date?: string; meal?: string },
  report: ReportKind | null,
) => {
  if (payload.foodName) return `${payload.foodName} · ${placeName}`;
  if (report !== 'menu') return placeName;
  const parts = [placeName];
  if (payload.meal) parts.push(payload.meal);
  if (payload.date)
    parts.push(
      formatCentralDateKey(payload.date, { weekday: 'short', month: 'short', day: 'numeric' }),
    );
  return parts.join(' · ');
};

const ReportSheet = ({ sheetId, payload }: SheetProps<'report-wrong-info'>) => {
  const insets = useSafeAreaInsets();
  const sheetRef = useSheetRef();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const [glassKey, setGlassKey] = useState(0);

  const revealNote = () => {
    const subscription = Keyboard.addListener('keyboardDidShow', () => {
      subscription.remove();
      scrollRef.current?.scrollToEnd({ animated: true });
    });
  };
  const theme = useTheme();
  const now = useNow();
  const start = payload?.start ?? 'place';
  const [form, dispatch] = useReducer(reportFormReducer, start, initialReportForm);
  const { locationData } = useLocationDetails(payload?.location ?? '');
  const useColloquialNames = useSettingsStore((state) => state.useColloquialNames);
  const placeName = useLocationName(payload?.location ?? '', useColloquialNames);
  const showToast = useReportToastStore((state) => state.show);
  const { step } = form;
  const report = step.kind === 'editing' ? step.report : null;
  const sendable = canSend(form) && locationData !== null;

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

  const title = report === null ? "What's wrong?" : reportTitle(report, start);
  const sending = step.kind === 'editing' && step.send === 'sending';

  return (
    <ActionSheet
      id={sheetId}
      defaultOverlayOpacity={0.3}
      containerStyle={{
        backgroundColor: theme.background,
        borderTopLeftRadius: 34,
        borderTopRightRadius: 34,
      }}
      indicatorStyle={{ backgroundColor: theme.tertiaryLabel, width: 36 }}
      gestureEnabled
      safeAreaInsets={insets}
      useBottomSafeAreaPadding
      onOpen={() => setGlassKey((key) => key + 1)}
    >
      <View className="px-4 pt-1 pb-3">
        <View className="mb-3 flex-row">
          {canGoBack(form) ? (
            <GlassButton
              key={`back-${glassKey}`}
              testID="report-back-button"
              accessibilityLabel="Back"
              size={44}
              fallbackColor={theme.card}
              onPress={() => dispatch({ type: 'back' })}
            >
              <ChevronLeft size={22} color={theme.label} />
            </GlassButton>
          ) : (
            <GlassButton
              key={`close-${glassKey}`}
              testID="report-close-button"
              accessibilityLabel="Close"
              size={44}
              fallbackColor={theme.card}
              onPress={() => sheetRef.current?.hide()}
            >
              <X size={20} color={theme.label} />
            </GlassButton>
          )}
        </View>
        <Text variant="title1" className="px-1" accessibilityRole="header">
          {title}
        </Text>
        <Text variant="subheadline" tone="secondary" numberOfLines={1} className="mt-0.5 px-1">
          {subtitleFor(placeName, payload ?? {}, report)}
        </Text>
      </View>

      <OverflowScrollView
        as={ScrollView}
        showsVerticalScrollIndicator={false}
        ref={scrollRef}
        keyboardShouldPersistTaps="handled"
        style={{ maxHeight: 520 }}
      >
        {step.kind === 'choosing' && (
          <GroupedSection>
            {reportKinds(locationData?.has_menus ?? false).map((choice, index) => (
              <GroupedRow
                key={choice.id}
                testID={`report-kind-${choice.id}`}
                isFirst={index === 0}
                title={choice.label}
                showChevron
                onPress={() => {
                  haptics.selection();
                  dispatch({ type: 'pickKind', report: choice.id as ReportKind });
                }}
              />
            ))}
          </GroupedSection>
        )}

        {step.kind === 'editing' && (
          <>
            {locationData && start === 'place' && (
              <ReportContextCard report={step.report} place={locationData} now={now} />
            )}
            {detailChoices(step.report, start).length > 0 && (
              <GroupedSection header="What did you see?">
                {detailChoices(step.report, start).map((choice, index) => (
                  <GroupedRow
                    key={choice.id}
                    testID={`report-detail-${choice.id}`}
                    isFirst={index === 0}
                    title={choice.label}
                    selected={step.detail === choice.id}
                    onPress={() => {
                      if (step.detail !== choice.id) haptics.selection();
                      dispatch({ type: 'pickDetail', detail: choice.id });
                    }}
                    trailing={
                      step.detail === choice.id ? (
                        <Check size={20} color={theme.tint} strokeWidth={2.6} />
                      ) : undefined
                    }
                  />
                ))}
              </GroupedSection>
            )}
            <GroupedSection
              header={step.report === 'other' ? 'What did you see?' : 'Note (optional)'}
              footer="We also send your app version. No name or account."
            >
              <View className="px-4 pt-3 pb-2">
                <TextInput
                  testID="report-note-input"
                  accessibilityLabel="Note"
                  multiline
                  maxLength={NOTE_LIMIT}
                  value={step.note}
                  editable={!sending}
                  onFocus={revealNote}
                  onChangeText={(note) => dispatch({ type: 'editNote', note })}
                  placeholder={
                    start === 'dish'
                      ? 'For example, the label says it has nuts.'
                      : 'For example, the sign on the door says 07:00 PM.'
                  }
                  style={{ minHeight: 66, textAlignVertical: 'top', padding: 0 }}
                />
                <Text variant="caption" tone="secondary" className="mt-1 text-right">
                  {`${step.note.length}/${NOTE_LIMIT}`}
                </Text>
              </View>
            </GroupedSection>
          </>
        )}
      </OverflowScrollView>

      {step.kind === 'editing' && (
        <View className="px-4 pt-1 pb-2">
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
          <Pressable
            testID="report-send-button"
            accessibilityRole="button"
            accessibilityState={{ disabled: !sendable, busy: sending }}
            disabled={!sendable}
            onPress={() => {
              void send();
            }}
            style={{ height: 52, borderRadius: 26 }}
          >
            <GlassSurface
              key={`send-${glassKey}`}
              isInteractive={sendable}
              fallbackColor={sendable ? theme.tint : theme.fill}
              tintColor={sendable ? theme.tint : undefined}
              style={[StyleSheet.absoluteFill, { borderRadius: 26 }]}
            />
            <View pointerEvents="none" className="flex-1 items-center justify-center">
              <Text variant="headline" color={sendable ? '#FFFFFF' : theme.tertiaryLabel}>
                {sending ? 'Sending…' : 'Send Report'}
              </Text>
            </View>
          </Pressable>
        </View>
      )}
    </ActionSheet>
  );
};

export default ReportSheet;

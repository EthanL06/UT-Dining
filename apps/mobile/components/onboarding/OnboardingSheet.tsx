import { StyleSheet, View } from 'react-native';
import Reanimated, { Keyframe, LinearTransition } from 'react-native-reanimated';
import { AllergyPicker } from '~/components/allergies/AllergyPicker';
import { PressableScale } from '~/components/ui/PressableScale';
import { Text } from '~/components/ui/Text';
import { hasDecline, type OnboardingStep } from '~/utils/onboardingSteps';
import { cn } from '~/utils/utils';
import { IOS_EASE } from './OnboardingBackdrop';

const TEXT_IN = new Keyframe({
  0: { opacity: 0, transform: [{ translateY: 4 }] },
  100: { opacity: 1, transform: [{ translateY: 0 }] },
}).duration(300);

type Props = {
  step: OnboardingStep;
  isDarkMode: boolean;
  busy: boolean;
  onPrimary: () => void;
  onDecline: () => void;
  onHeight: (height: number) => void;
};

export const OnboardingSheet = ({
  step,
  isDarkMode,
  busy,
  onPrimary,
  onDecline,
  onHeight,
}: Props) => {
  const titleColor = isDarkMode ? '#FFFFFF' : '#111111';
  const bodyColor = isDarkMode ? '#D1D5DB' : '#3A3F48';

  return (
    <Reanimated.View
      layout={LinearTransition.duration(500).easing(IOS_EASE)}
      onLayout={(event) => onHeight(event.nativeEvent.layout.height)}
      style={[
        styles.sheet,
        isDarkMode
          ? { backgroundColor: '#262626', borderColor: '#404040', borderWidth: 1 }
          : { backgroundColor: '#FFFFFF' },
      ]}
    >
      <View style={[styles.grabber, { backgroundColor: isDarkMode ? '#525252' : '#D6D3CE' }]} />
      <Reanimated.View key={step.id} entering={TEXT_IN} style={styles.content}>
        <Text
          variant="title2"
          color={titleColor}
          testID="onboarding-title"
          accessibilityRole="header"
        >
          {step.title}
        </Text>
        <Text variant="subheadline" paragraph color={bodyColor} className="mt-1.5">
          {step.body}
        </Text>
        {step.action === 'allergies' && (
          <View className="mt-4">
            <AllergyPicker surface="fill" />
          </View>
        )}
        <View className="mt-[22px] flex-row gap-x-2.5">
          {hasDecline(step) && (
            <PressableScale
              testID="onboarding-not-now-button"
              accessibilityRole="button"
              disabled={busy}
              onPress={onDecline}
              containerStyle={styles.button}
              className={cn(
                'h-[52px] items-center justify-center rounded-full',
                isDarkMode ? 'bg-neutral-700' : 'bg-[#F1EFEC]',
              )}
            >
              <Text variant="headline" color={isDarkMode ? '#E5E7EB' : '#3A3F48'}>
                Not Now
              </Text>
            </PressableScale>
          )}
          <PressableScale
            testID="onboarding-next-button"
            accessibilityRole="button"
            disabled={busy}
            onPress={onPrimary}
            containerStyle={styles.button}
            className="bg-ut-burnt-orange h-[52px] items-center justify-center rounded-full"
          >
            <Text variant="headline" tone="onTint">
              {step.primary}
            </Text>
          </PressableScale>
        </View>
      </Reanimated.View>
    </Reanimated.View>
  );
};

const styles = StyleSheet.create({
  sheet: {
    borderRadius: 32,
    paddingHorizontal: 22,
    paddingTop: 10,
    paddingBottom: 20,
    overflow: 'hidden',
  },
  grabber: { width: 38, height: 5, borderRadius: 3, alignSelf: 'center' },
  content: { marginTop: 18 },
  button: { flex: 1 },
});

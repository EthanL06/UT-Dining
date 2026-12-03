import { type AllergenConflict, conflictText } from '@ut-dining/core';
import { Info, TriangleAlert } from 'lucide-react-native';
import { View } from 'react-native';
import { withSectionBoundary } from '~/components/ui/SectionBoundary';
import { Text } from '~/components/ui/Text';
import { useTheme } from '~/utils/theme';

const bannerBody = (conflict: AllergenConflict) => {
  switch (conflict.kind) {
    case 'none':
      return null;
    case 'unknown':
      return "UT didn't list allergens for this dish. Ask staff before you eat it.";
    case 'conflict':
      return conflict.allergens.length > 0
        ? "It's on your allergy list. Check with staff if you're not sure."
        : "It doesn't fit your diet. Check with staff if you're not sure.";
  }
};

const AllergyBannerContent = ({ conflict }: { conflict: AllergenConflict }) => {
  const theme = useTheme();
  const title = conflictText(conflict);
  const body = bannerBody(conflict);
  if (title === null || body === null) return null;
  const isMatch = conflict.kind === 'conflict';
  const accent = isMatch ? theme.danger : theme.secondaryLabel;
  const Icon = isMatch ? TriangleAlert : Info;
  return (
    <View
      accessible
      accessibilityLabel={`${title}. ${body}`}
      testID={isMatch ? 'allergy-banner' : 'allergy-banner-unknown'}
      className="mx-4 mb-2 flex-row gap-x-3 px-4 py-3.5"
      style={{
        backgroundColor: isMatch ? theme.dangerSoft : theme.card,
        borderRadius: 22,
        borderCurve: 'continuous',
      }}
    >
      <Icon size={20} color={accent} strokeWidth={2.2} />
      <View className="flex-1">
        <Text variant="headline" color={isMatch ? theme.danger : theme.label}>
          {title}
        </Text>
        <Text variant="subheadline" paragraph tone="secondary" className="mt-0.5">
          {body}
        </Text>
      </View>
    </View>
  );
};

export const AllergyBanner = withSectionBoundary('allergy-banner', AllergyBannerContent);

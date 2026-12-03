import { type AllergenConflict, conflictText } from '@ut-dining/core';
import { Info, TriangleAlert } from 'lucide-react-native';
import { View } from 'react-native';
import { withSectionBoundary } from '~/components/ui/SectionBoundary';
import { Text } from '~/components/ui/Text';
import { useTheme } from '~/utils/theme';

const AllergyWarningContent = ({ conflict }: { conflict: AllergenConflict }) => {
  const theme = useTheme();
  const text = conflictText(conflict);
  if (text === null) return null;
  const isMatch = conflict.kind === 'conflict';
  const color = isMatch ? theme.danger : theme.secondaryLabel;
  const Icon = isMatch ? TriangleAlert : Info;
  return (
    <View
      className="mt-0.5 flex-row items-center gap-x-1"
      testID={isMatch ? 'allergy-warning' : 'allergy-unknown'}
    >
      <Icon size={13} color={color} strokeWidth={2.4} />
      <Text variant="footnote" emphasized={isMatch} color={color} numberOfLines={1}>
        {text}
      </Text>
    </View>
  );
};

export const AllergyWarning = withSectionBoundary('allergy-warning', AllergyWarningContent);

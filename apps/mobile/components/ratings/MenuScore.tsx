import type { MenuScoreView } from '@ut-dining/core';
import { ThumbsUp } from 'lucide-react-native';
import { View } from 'react-native';
import { withSectionBoundary } from '~/components/ui/SectionBoundary';
import { Text } from '~/components/ui/Text';
import { useTheme } from '~/utils/theme';

const MenuScoreContent = ({ view }: { view: MenuScoreView }) => {
  const theme = useTheme();
  switch (view.kind) {
    case 'none':
      return null;
    case 'score':
      return (
        <View className="flex-row items-center gap-x-1" testID="menu-dish-score">
          <ThumbsUp size={14} color={theme.secondaryLabel} />
          <Text
            variant="subheadline"
            emphasized
            tone="secondary"
            style={{ fontVariant: ['tabular-nums'] }}
          >
            {view.percent}%
          </Text>
        </View>
      );
  }
};

export const menuScoreLabel = (view: MenuScoreView) => {
  switch (view.kind) {
    case 'none':
      return null;
    case 'score':
      return `${view.percent}% liked`;
  }
};

export const MenuScore = withSectionBoundary('menu-score', MenuScoreContent);

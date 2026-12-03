import type { MenuScoreView } from '@ut-dining/core';
import { ThumbsUp } from 'lucide-react-native';
import { View } from 'react-native';
import { Text } from '~/components/ui/Text';
import { useTheme } from '~/utils/theme';

export const FanFavoritePill = () => {
  const theme = useTheme();
  return (
    <View
      testID="fan-favorite-pill"
      className="h-5 justify-center rounded-full px-[7px]"
      style={{ backgroundColor: theme.tintSoft }}
    >
      <Text variant="caption" emphasized tone="tint">
        Fan Favorite
      </Text>
    </View>
  );
};

export const MenuScore = ({ view }: { view: MenuScoreView }) => {
  const theme = useTheme();
  switch (view.kind) {
    case 'none':
      return null;
    case 'score':
    case 'fanFavorite': {
      const color = view.kind === 'fanFavorite' ? theme.tint : theme.secondaryLabel;
      return (
        <View className="flex-row items-center gap-x-1" testID="menu-dish-score">
          <ThumbsUp
            size={14}
            color={color}
            fill={view.kind === 'fanFavorite' ? color : 'transparent'}
            strokeWidth={view.kind === 'fanFavorite' ? 1.5 : 2}
          />
          <Text
            variant="subheadline"
            emphasized
            color={color}
            style={{ fontVariant: ['tabular-nums'] }}
          >
            {view.percent}%
          </Text>
        </View>
      );
    }
  }
};

export const menuScoreLabel = (view: MenuScoreView) => {
  switch (view.kind) {
    case 'none':
      return null;
    case 'score':
      return `${view.percent}% liked`;
    case 'fanFavorite':
      return `Fan Favorite, ${view.percent}% liked`;
  }
};

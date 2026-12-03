import type { DishVote } from '@ut-dining/core';
import { ThumbsDown, ThumbsUp } from 'lucide-react-native';
import { PressableScale } from '~/components/ui/PressableScale';
import { useTheme } from '~/utils/theme';

export const VoteButton = ({
  value,
  vote,
  onVote,
  size = 48,
  testID,
}: {
  value: DishVote;
  vote: DishVote | null;
  onVote: (value: DishVote) => void;
  size?: number;
  testID: string;
}) => {
  const theme = useTheme();
  const selected = vote === value;
  const Icon = value === 1 ? ThumbsUp : ThumbsDown;
  const color = selected ? theme.tint : theme.label;
  return (
    <PressableScale
      testID={testID}
      accessibilityLabel={value === 1 ? 'Liked it' : 'Not for me'}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={() => onVote(value)}
      className="items-center justify-center rounded-full"
      style={{
        width: size,
        height: size,
        backgroundColor: selected ? theme.tintSoft : theme.fill,
      }}
    >
      <Icon
        size={size >= 48 ? 20 : 18}
        color={color}
        fill={selected ? color : 'transparent'}
        strokeWidth={selected ? 1.5 : 2}
      />
    </PressableScale>
  );
};

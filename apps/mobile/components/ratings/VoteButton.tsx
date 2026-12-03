import type { DishVote } from '@ut-dining/core';
import { ThumbsDown, ThumbsUp } from 'lucide-react-native';
import { IconButton, type IconButtonSize } from '~/components/ui/IconButton';
import { withSectionBoundary } from '~/components/ui/SectionBoundary';
import { useTheme } from '~/utils/theme';

const VoteButtonContent = ({
  value,
  vote,
  onVote,
  size = 'lg',
  testID,
}: {
  value: DishVote;
  vote: DishVote | null;
  onVote: (value: DishVote) => void;
  size?: IconButtonSize;
  testID: string;
}) => {
  const theme = useTheme();
  const selected = vote === value;
  const label = value === 1 ? 'Liked it' : 'Not for me';
  return (
    <IconButton
      icon={value === 1 ? ThumbsUp : ThumbsDown}
      testID={testID}
      accessibilityLabel={selected ? `${label}, selected` : label}
      onPress={() => onVote(value)}
      size={size}
      surface="fill"
      tintColor={selected ? theme.tintSoft : undefined}
      iconColor={selected ? theme.tint : theme.label}
      iconFill={selected ? theme.tint : undefined}
      strokeWidth={selected ? 1.5 : 2}
    />
  );
};

export const VoteButton = withSectionBoundary('vote-button', VoteButtonContent);

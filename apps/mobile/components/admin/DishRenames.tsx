import {
  type DishRenameCandidate,
  type LinkedDish,
  linkedLine,
  renameKey,
  renameScoreLine,
} from '@ut-dining/core';
import { ThumbsUp } from 'lucide-react-native';
import { View } from 'react-native';
import { Button } from '~/components/ui/Button';
import { GroupedRow, GroupedSection } from '~/components/ui/Grouped';
import { Text } from '~/components/ui/Text';
import { useTheme } from '~/utils/theme';

export type RenameDecision = { candidate: DishRenameCandidate; same: boolean };

const RenameCard = ({
  candidate,
  isFirst,
  busy,
  onDecide,
}: {
  candidate: DishRenameCandidate;
  isFirst: boolean;
  busy: boolean;
  onDecide: (decision: RenameDecision) => void;
}) => {
  const theme = useTheme();
  return (
    <View testID={`admin-rename-${candidate.dish_id}`}>
      {!isFirst && (
        <View className="ml-4" style={{ height: 0.5, backgroundColor: theme.separator }} />
      )}
      <View className="gap-y-3 p-4">
        <View className="gap-y-1">
          <Text variant="body">
            <Text variant="body" emphasized>
              {candidate.dish_name}
            </Text>
            {' might be '}
            <Text variant="body" emphasized>
              {candidate.other_name}
            </Text>
          </Text>
          <View className="flex-row items-center gap-x-1.5">
            <ThumbsUp size={14} color={theme.secondaryLabel} />
            <Text variant="subheadline" tone="secondary">
              {`${renameScoreLine(candidate)} · UT recipe ${candidate.recipe}`}
            </Text>
          </View>
        </View>
        <View className="flex-row gap-x-2">
          <View className="flex-1">
            <Button
              label="Different Dish"
              variant="secondary"
              fullWidth
              disabled={busy}
              testID={`admin-rename-different-${candidate.dish_id}`}
              onPress={() => onDecide({ candidate, same: false })}
            />
          </View>
          <View className="flex-1">
            <Button
              label="Same Dish"
              variant="brand"
              fullWidth
              disabled={busy}
              testID={`admin-rename-same-${candidate.dish_id}`}
              onPress={() => onDecide({ candidate, same: true })}
            />
          </View>
        </View>
      </View>
    </View>
  );
};

export const RenameCards = ({
  candidates,
  busy,
  onDecide,
}: {
  candidates: DishRenameCandidate[];
  busy: boolean;
  onDecide: (decision: RenameDecision) => void;
}) =>
  candidates.length === 0 ? null : (
    <GroupedSection header="Possible Renames" footer="Same UT recipe, new name.">
      {candidates.map((candidate, index) => (
        <RenameCard
          key={renameKey(candidate)}
          candidate={candidate}
          isFirst={index === 0}
          busy={busy}
          onDecide={onDecide}
        />
      ))}
    </GroupedSection>
  );

export const LinkedNames = ({
  dishes,
  busy,
  onUnlink,
}: {
  dishes: LinkedDish[];
  busy: boolean;
  onUnlink: (dish: LinkedDish) => void;
}) =>
  dishes.length === 0 ? null : (
    <GroupedSection header="Linked Names">
      {dishes.map((dish, index) => (
        <GroupedRow
          key={dish.dish_id}
          isFirst={index === 0}
          testID={`admin-linked-${dish.dish_id}`}
          title={dish.dish_name}
          subtitle={`Shows the score of ${dish.linked_to_name} · ${linkedLine(dish)}`}
          multilineSubtitle
          trailing={
            <Button
              label="Unlink"
              size="sm"
              variant="secondary"
              disabled={busy}
              onPress={() => onUnlink(dish)}
            />
          }
        />
      ))}
    </GroupedSection>
  );

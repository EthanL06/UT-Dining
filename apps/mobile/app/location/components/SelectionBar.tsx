import { ChefHat, Heart } from 'lucide-react-native';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '~/components/ui/Button';
import { IconButton } from '~/components/ui/IconButton';
import { useTheme } from '~/utils/theme';
import { displayNutrient } from '~/utils/utils';

type Props = {
  count: number;
  calories: number;
  canMealPlan: boolean;
  onFavorite: () => void;
  onAddToMealPlan: () => void;
};

const SelectionBar = ({ count, calories, canMealPlan, onFavorite, onAddToMealPlan }: Props) => {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const empty = count === 0;

  return (
    <View
      className="absolute right-4 left-4 flex-row items-center gap-x-2 rounded-full p-2"
      style={{
        bottom: insets.bottom + 8,
        backgroundColor: theme.card,
        shadowColor: '#000',
        shadowOpacity: 0.15,
        shadowRadius: 16,
        shadowOffset: { width: 0, height: 6 },
      }}
    >
      {canMealPlan ? (
        <>
          <IconButton
            testID="select-favorite-button"
            icon={Heart}
            accessibilityLabel="Add selected to favorites"
            size="lg"
            iconColor={theme.label}
            disabled={empty}
            onPress={onFavorite}
          />
          <Button
            testID="select-add-meal-plan-button"
            label={
              empty
                ? 'Select items'
                : `Add ${count} to Meal Plan · ${displayNutrient(String(Math.round(calories)))} kcal`
            }
            icon={ChefHat}
            fullWidth
            disabled={empty}
            containerStyle={{ flex: 1 }}
            onPress={onAddToMealPlan}
          />
        </>
      ) : (
        <Button
          testID="select-favorite-button"
          label={empty ? 'Select items' : `Add ${count} to Favorites`}
          icon={Heart}
          fullWidth
          disabled={empty}
          containerStyle={{ flex: 1 }}
          onPress={onFavorite}
        />
      )}
    </View>
  );
};

export default SelectionBar;

import { type DishScore, menuScoreView } from '@ut-dining/core';
import { memo, useCallback, useMemo } from 'react';

import FoodComponent from '~/components/FoodComponent';
import { useFavoriteActions } from '~/hooks/useFavorites';
import type { FoodItem } from '~/services/database/database';
import type { FoodRow } from '~/utils/menuRows';

interface FoodItemRowProps {
  item: FoodRow;
  selectedMenu: string;
  location: string;
  date: string;
  isFavorite: boolean;
  dishScore: DishScore | undefined;
  canMealPlan: boolean;
  selecting: boolean;
  selected: boolean;
  onToggleSelect: (id: string) => void;
  onSelectMultiple: (id: string) => void;
}

const FoodItemRow = ({
  item,
  selectedMenu,
  location,
  date,
  isFavorite,
  dishScore,
  canMealPlan,
  selecting,
  selected,
  onToggleSelect,
  onSelectMultiple,
}: FoodItemRowProps) => {
  const favoriteActions = useFavoriteActions();
  const selection = useMemo(
    () => ({
      selecting,
      selected,
      onToggleSelect: () => onToggleSelect(item.id),
      onSelectMultiple: () => onSelectMultiple(item.id),
    }),
    [selecting, selected, onToggleSelect, onSelectMultiple, item.id],
  );
  const handleFavorite = useCallback(
    async (food: FoodItem) => {
      await favoriteActions.toggle(food, {
        location,
        menu: selectedMenu,
        category: item.categoryId,
      });
    },
    [favoriteActions, location, selectedMenu, item.categoryId],
  );
  const score = useMemo(() => menuScoreView(dishScore), [dishScore]);

  return (
    <FoodComponent
      food={item.data}
      selectedMenu={selectedMenu}
      categoryName={item.categoryId}
      location={location}
      date={date}
      position={item.position}
      canMealPlan={canMealPlan}
      selection={selection}
      onFavorite={handleFavorite}
      isFavorite={isFavorite}
      score={score}
    />
  );
};

export default memo(FoodItemRow);

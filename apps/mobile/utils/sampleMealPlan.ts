import type { MealPlanItem } from '~/store/useMealPlanStore';
import { mealPlanItemId } from '~/store/useMealPlanStore';

type SampleFood = Pick<MealPlanItem, 'name' | 'menuName' | 'categoryName' | 'quantity'> & {
  nutrition: NonNullable<MealPlanItem['nutrition']>;
  allergens: Record<string, boolean>;
};

const SAMPLE_FOODS: SampleFood[] = [
  {
    name: 'Scrambled Eggs',
    menuName: 'Breakfast',
    categoryName: 'Entrees',
    quantity: 1.5,
    nutrition: { calories: '180', protein: '12', total_carbohydrates: '2', total_fat: '13' },
    allergens: { eggs: true },
  },
  {
    name: 'Grilled Chicken Breast',
    menuName: 'Lunch',
    categoryName: 'Entrees',
    quantity: 1,
    nutrition: { calories: '210', protein: '38', total_carbohydrates: '0', total_fat: '5' },
    allergens: {},
  },
  {
    name: 'Mac and Cheese',
    menuName: 'Lunch',
    categoryName: 'Sides',
    quantity: 0.5,
    nutrition: { calories: '420', protein: '16', total_carbohydrates: '44', total_fat: '20' },
    allergens: { milk: true, wheat: true },
  },
];

export const sampleMealPlanItems = (locationName: string): MealPlanItem[] =>
  SAMPLE_FOODS.map((food) => {
    const ref = { ...food, locationName };
    return { ...ref, id: mealPlanItemId(ref), addedAt: 0 };
  });

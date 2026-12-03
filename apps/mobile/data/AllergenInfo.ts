import type { AllergenKey as CoreAllergenKey, DietKey } from '@ut-dining/core';

const BeefIcon = require('@ut-dining/food-icons/Beef.webp');
const EggIcon = require('@ut-dining/food-icons/Eggs.webp');
const FishIcon = require('@ut-dining/food-icons/Fish.webp');
const HalalIcon = require('@ut-dining/food-icons/Halal.webp');
const MilkIcon = require('@ut-dining/food-icons/Milk.webp');
const PeanutsIcon = require('@ut-dining/food-icons/Peanuts.webp');
const PorkIcon = require('@ut-dining/food-icons/Pork.webp');
const SesameSeedsIcon = require('@ut-dining/food-icons/Sesame.webp');
const ShellfishIcon = require('@ut-dining/food-icons/Shellfish.webp');
const SoyIcon = require('@ut-dining/food-icons/Soy.webp');
const TreeNutsIcon = require('@ut-dining/food-icons/Tree_Nuts.webp');
const VeganIcon = require('@ut-dining/food-icons/Vegan.webp');
const VegetarianIcon = require('@ut-dining/food-icons/Veggie.webp');
const WheatIcon = require('@ut-dining/food-icons/Wheat.webp');

export type FoodFlagKey = CoreAllergenKey | DietKey;

const ALLERGEN_ICONS: Record<FoodFlagKey, number> = {
  beef: BeefIcon,
  egg: EggIcon,
  fish: FishIcon,
  milk: MilkIcon,
  peanuts: PeanutsIcon,
  pork: PorkIcon,
  shellfish: ShellfishIcon,
  soy: SoyIcon,
  tree_nuts: TreeNutsIcon,
  wheat: WheatIcon,
  sesame_seeds: SesameSeedsIcon,
  vegan: VeganIcon,
  vegetarian: VegetarianIcon,
  halal: HalalIcon,
};

const NUTRITION_ORDER = [
  'Calories',
  'Total Fat',
  'Saturated Fat',
  'Trans Fat',
  'Cholesterol',
  'Sodium',
  'Total Carbohydrates',
  'Dietary Fiber',
  'Total Sugars',
  'Protein',
  'Vitamin D',
  'Calcium',
  'Iron',
  'Potassium',
];

const DAILY_VALUES: Record<string, number> = {
  Calories: 2000,
  'Total Fat': 78,
  'Saturated Fat': 20,
  Cholesterol: 300,
  Sodium: 2300,
  'Total Carbohydrates': 275,
  'Dietary Fiber': 28,
  'Total Sugars': 50,
  'Vitamin D': 20,
  Calcium: 1300,
  Iron: 18,
  Potassium: 4700,
};

const INDENTED_NUTRITION = new Set(['Saturated Fat', 'Trans Fat', 'Dietary Fiber', 'Total Sugars']);
const ALLERGEN_EXCEPTIONS = new Set(['halal', 'vegan', 'vegetarian']);

const FOOD_FLAG_ICONS = Object.entries(ALLERGEN_ICONS) as [FoodFlagKey, number][];

export {
  ALLERGEN_EXCEPTIONS,
  ALLERGEN_ICONS,
  DAILY_VALUES,
  FOOD_FLAG_ICONS,
  INDENTED_NUTRITION,
  NUTRITION_ORDER,
};

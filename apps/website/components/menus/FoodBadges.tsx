import {
  ALLERGEN_LABELS,
  type AllergenKey,
  DIET_KEYS,
  DIET_LABELS,
  type FoodFlags,
} from '@ut-dining/core';
import { FoodFlagIcon } from '@/components/ui/FoodFlagIcon';

const ALLERGEN_ORDER = Object.keys(ALLERGEN_LABELS) as AllergenKey[];

function badgesFor(flags: FoodFlags | null) {
  if (!flags) return [];
  const diets = DIET_KEYS.filter((key) => flags[key] && !(key === 'vegetarian' && flags.vegan)).map(
    (key) => ({ key, label: DIET_LABELS[key] }),
  );
  const allergens = ALLERGEN_ORDER.filter((key) => flags[key]).map((key) => ({
    key,
    label: `Contains ${ALLERGEN_LABELS[key]}`,
  }));
  return [...diets, ...allergens];
}

export function FoodBadges({ flags, pop = false }: { flags: FoodFlags | null; pop?: boolean }) {
  const badges = badgesFor(flags);
  if (badges.length === 0) return null;
  return (
    <span className="flex shrink-0 flex-wrap justify-end gap-1">
      {badges.map((badge) => (
        <FoodFlagIcon
          key={badge.key}
          flag={badge.key}
          label={badge.label}
          className={pop ? 'animate-pop-in size-5' : 'size-5'}
        />
      ))}
    </span>
  );
}

import type { AllergenKey, DietKey, FoodFlags } from '@ut-dining/core';

export const DIET_LABELS: Record<DietKey, string> = {
  vegan: 'Vegan',
  vegetarian: 'Vegetarian',
  halal: 'Halal',
};

export const ALLERGEN_LABELS: Record<AllergenKey, string> = {
  milk: 'Milk',
  egg: 'Eggs',
  wheat: 'Wheat',
  soy: 'Soy',
  peanuts: 'Peanuts',
  tree_nuts: 'Tree Nuts',
  sesame_seeds: 'Sesame',
  fish: 'Fish',
  shellfish: 'Shellfish',
  beef: 'Beef',
  pork: 'Pork',
};

const DIET_BADGES: { key: DietKey; text: string; className: string }[] = [
  { key: 'vegan', text: 'V', className: 'bg-[#0b7fa8] text-white' },
  { key: 'vegetarian', text: 'VG', className: 'bg-[#3f8a1f] text-white' },
  { key: 'halal', text: 'H', className: 'bg-[#d0342c] text-white' },
];

const ALLERGEN_BADGES: { key: AllergenKey; text: string }[] = [
  { key: 'milk', text: 'M' },
  { key: 'egg', text: 'E' },
  { key: 'wheat', text: 'W' },
  { key: 'soy', text: 'S' },
  { key: 'peanuts', text: 'P' },
  { key: 'tree_nuts', text: 'N' },
  { key: 'sesame_seeds', text: 'Se' },
  { key: 'fish', text: 'F' },
  { key: 'shellfish', text: 'Sh' },
  { key: 'beef', text: 'B' },
  { key: 'pork', text: 'Pk' },
];

export function badgesFor(flags: FoodFlags | null) {
  if (!flags) return [];
  const diets = DIET_BADGES.filter(
    (badge) => flags[badge.key] && !(badge.key === 'vegetarian' && flags.vegan),
  ).map((badge) => ({ ...badge, label: DIET_LABELS[badge.key] }));
  const allergens = ALLERGEN_BADGES.filter((badge) => flags[badge.key]).map((badge) => ({
    ...badge,
    label: `Contains ${ALLERGEN_LABELS[badge.key]}`,
    className: 'bg-bg text-muted ring-1 ring-line',
  }));
  return [...diets, ...allergens];
}

export function FoodBadges({ flags }: { flags: FoodFlags | null }) {
  const badges = badgesFor(flags);
  if (badges.length === 0) return null;
  return (
    <span className="flex shrink-0 flex-wrap justify-end gap-0.75">
      {badges.map((badge) => (
        <span
          key={badge.key}
          title={badge.label}
          className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[10.5px] font-bold ${badge.className}`}
        >
          <span aria-hidden>{badge.text}</span>
          <span className="sr-only">{badge.label}</span>
        </span>
      ))}
    </span>
  );
}

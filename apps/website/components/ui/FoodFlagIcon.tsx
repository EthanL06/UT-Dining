import type { AllergenKey, DietKey } from '@ut-dining/core';
import beef from '@ut-dining/food-icons/Beef.webp';
import egg from '@ut-dining/food-icons/Eggs.webp';
import fish from '@ut-dining/food-icons/Fish.webp';
import halal from '@ut-dining/food-icons/Halal.webp';
import milk from '@ut-dining/food-icons/Milk.webp';
import peanuts from '@ut-dining/food-icons/Peanuts.webp';
import pork from '@ut-dining/food-icons/Pork.webp';
import sesame from '@ut-dining/food-icons/Sesame.webp';
import shellfish from '@ut-dining/food-icons/Shellfish.webp';
import soy from '@ut-dining/food-icons/Soy.webp';
import treeNuts from '@ut-dining/food-icons/Tree_Nuts.webp';
import vegan from '@ut-dining/food-icons/Vegan.webp';
import vegetarian from '@ut-dining/food-icons/Veggie.webp';
import wheat from '@ut-dining/food-icons/Wheat.webp';
import Image, { type StaticImageData } from 'next/image';

type FoodFlagKey = AllergenKey | DietKey;

const ICONS: Record<FoodFlagKey, StaticImageData> = {
  beef,
  egg,
  fish,
  halal,
  milk,
  peanuts,
  pork,
  sesame_seeds: sesame,
  shellfish,
  soy,
  tree_nuts: treeNuts,
  vegan,
  vegetarian,
  wheat,
};

export function FoodFlagIcon({
  flag,
  label,
  className = 'size-5',
}: {
  flag: FoodFlagKey;
  label?: string;
  className?: string;
}) {
  return (
    <Image
      src={ICONS[flag]}
      alt={label ?? ''}
      title={label}
      width={20}
      height={20}
      unoptimized
      className={`shrink-0 rounded-full ${className}`}
    />
  );
}

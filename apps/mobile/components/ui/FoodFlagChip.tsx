import { foodFlagLabel } from '@ut-dining/core';
import { memo } from 'react';
import { ALLERGEN_ICONS, type FoodFlagKey } from '~/data/AllergenInfo';
import { Chip, type ChipRole, type ChipSurface } from './Chip';
import { Image } from './Image';

type FoodFlagChipProps = {
  flag: FoodFlagKey;
  selected: boolean;
  onToggle: (flag: FoodFlagKey) => void;
  surface?: ChipSurface;
  role?: ChipRole;
  testID?: string;
};

export const FoodFlagChip = memo(
  ({ flag, selected, onToggle, surface = 'sheet', role = 'button', testID }: FoodFlagChipProps) => (
    <Chip
      testID={testID}
      label={foodFlagLabel(flag)}
      selected={selected}
      size="md"
      surface={surface}
      role={role}
      leadingCircle
      leading={
        <Image source={ALLERGEN_ICONS[flag]} className="size-7 rounded-full" contentFit="contain" />
      }
      onPress={() => onToggle(flag)}
    />
  ),
);

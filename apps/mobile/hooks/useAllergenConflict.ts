import { type FoodFlagSource, getAllergenConflicts } from '@ut-dining/core';
import { useAllergyProfile } from '~/store/useAllergyProfileStore';

export const useAllergenConflict = (flags: FoodFlagSource | null | undefined) =>
  getAllergenConflicts(flags, useAllergyProfile());

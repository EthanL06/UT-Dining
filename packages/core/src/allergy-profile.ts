import {
  ALLERGEN_KEYS,
  ALLERGEN_LABELS,
  type AllergenKey,
  DIET_KEYS,
  DIET_LABELS,
  type DietKey,
} from './menu-view.ts';

export interface AllergyProfile {
  avoid: AllergenKey[];
  diets: DietKey[];
  hideMatches: boolean;
}

export const EMPTY_ALLERGY_PROFILE: AllergyProfile = { avoid: [], diets: [], hideMatches: false };

export type FoodFlagSource = Readonly<Partial<Record<AllergenKey | DietKey, boolean | null>>>;

export type AllergenConflict =
  | { kind: 'none' }
  | { kind: 'unknown' }
  | { kind: 'conflict'; allergens: AllergenKey[]; diets: DietKey[] };

const NONE: AllergenConflict = { kind: 'none' };
const UNKNOWN: AllergenConflict = { kind: 'unknown' };

export const hasAllergyProfile = (profile: AllergyProfile): boolean =>
  profile.avoid.length > 0 || profile.diets.length > 0;

export const isHidingAllergies = (profile: AllergyProfile): boolean =>
  profile.hideMatches && hasAllergyProfile(profile);

const hasAnyFlagData = (flags: FoodFlagSource) =>
  [...ALLERGEN_KEYS, ...DIET_KEYS].some((key) => typeof flags[key] === 'boolean');

const meetsDiet = (flags: FoodFlagSource, diet: DietKey) =>
  flags[diet] === true || (diet === 'vegetarian' && flags.vegan === true);

export const getAllergenConflicts = (
  flags: FoodFlagSource | null | undefined,
  profile: AllergyProfile,
): AllergenConflict => {
  if (!hasAllergyProfile(profile)) return NONE;
  if (!flags || !hasAnyFlagData(flags)) return UNKNOWN;
  const allergens = ALLERGEN_KEYS.filter(
    (key) => profile.avoid.includes(key) && flags[key] === true,
  );
  const diets = DIET_KEYS.filter((diet) => profile.diets.includes(diet) && !meetsDiet(flags, diet));
  if (allergens.length === 0 && diets.length === 0) return NONE;
  return { kind: 'conflict', allergens, diets };
};

export const isHiddenByProfile = (
  flags: FoodFlagSource | null | undefined,
  profile: AllergyProfile,
): boolean => profile.hideMatches && getAllergenConflicts(flags, profile).kind === 'conflict';

const joinWords = (words: string[]) => {
  if (words.length <= 1) return words.join('');
  if (words.length === 2) return `${words[0]} and ${words[1]}`;
  return `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
};

export const allergenWord = (key: AllergenKey): string => ALLERGEN_LABELS[key].toLowerCase();

export const conflictText = (conflict: AllergenConflict): string | null => {
  switch (conflict.kind) {
    case 'none':
      return null;
    case 'unknown':
      return 'No allergen info';
    case 'conflict': {
      const parts: string[] = [];
      if (conflict.allergens.length > 0) {
        parts.push(`Contains ${joinWords(conflict.allergens.map(allergenWord))}`);
      }
      if (conflict.diets.length > 0) {
        const diets = joinWords(conflict.diets.map((diet) => DIET_LABELS[diet].toLowerCase()));
        parts.push(parts.length > 0 ? `not marked ${diets}` : `Not marked ${diets}`);
      }
      return parts.join(', ');
    }
  }
};

export const allergyProfileSummary = (profile: AllergyProfile): string => {
  const labels = [
    ...ALLERGEN_KEYS.filter((key) => profile.avoid.includes(key)).map(
      (key) => ALLERGEN_LABELS[key],
    ),
    ...DIET_KEYS.filter((diet) => profile.diets.includes(diet)).map((diet) => DIET_LABELS[diet]),
  ];
  if (labels.length === 0) return 'None';
  if (labels.length <= 2) return labels.join(', ');
  return `${labels.slice(0, 2).join(', ')} +${labels.length - 2}`;
};

const pickKeys = <K extends string>(value: unknown, allowed: readonly K[]): K[] => {
  if (!Array.isArray(value)) return [];
  return allowed.filter((key) => value.includes(key));
};

export const parseAllergyProfile = (value: unknown): AllergyProfile => {
  if (typeof value !== 'object' || value === null) return EMPTY_ALLERGY_PROFILE;
  const record = value as Record<string, unknown>;
  return {
    avoid: pickKeys(record.avoid, ALLERGEN_KEYS),
    diets: pickKeys(record.diets, DIET_KEYS),
    hideMatches: record.hideMatches === true,
  };
};

export const toggleProfileKey = <K extends string>(keys: readonly K[], key: K): K[] =>
  keys.includes(key) ? keys.filter((existing) => existing !== key) : [...keys, key];

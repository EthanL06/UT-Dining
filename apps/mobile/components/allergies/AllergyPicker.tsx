import { ALLERGEN_KEYS, type AllergenKey, DIET_KEYS, type DietKey } from '@ut-dining/core';
import { View } from 'react-native';
import type { ChipSurface } from '~/components/ui/Chip';
import { FoodFlagChip } from '~/components/ui/FoodFlagChip';
import { Text } from '~/components/ui/Text';
import { useAllergyProfileStore } from '~/store/useAllergyProfileStore';

const isAllergen = (key: string): key is AllergenKey =>
  (ALLERGEN_KEYS as readonly string[]).includes(key);

const isDiet = (key: string): key is DietKey => (DIET_KEYS as readonly string[]).includes(key);

type Props = {
  surface: ChipSurface;
  labelColor?: string;
};

export const AllergyPicker = ({ surface, labelColor }: Props) => {
  const profile = useAllergyProfileStore((state) => state.profile);
  const toggleAllergen = useAllergyProfileStore((state) => state.toggleAllergen);
  const toggleDiet = useAllergyProfileStore((state) => state.toggleDiet);

  const onToggle = (key: string) => {
    if (isAllergen(key)) toggleAllergen(key);
    else if (isDiet(key)) toggleDiet(key);
  };

  return (
    <View testID="allergy-picker">
      <Text variant="footnote" emphasized tone="secondary" color={labelColor} className="mb-2">
        Allergies
      </Text>
      <View className="flex-row flex-wrap gap-2">
        {ALLERGEN_KEYS.map((key) => (
          <FoodFlagChip
            key={key}
            flag={key}
            role="switch"
            surface={surface}
            testID={`allergy-${key}`}
            selected={profile.avoid.includes(key)}
            onToggle={onToggle}
          />
        ))}
      </View>
      <Text variant="footnote" emphasized tone="secondary" color={labelColor} className="mt-4 mb-2">
        Diet
      </Text>
      <View className="flex-row flex-wrap gap-2">
        {DIET_KEYS.map((key) => (
          <FoodFlagChip
            key={key}
            flag={key}
            role="switch"
            surface={surface}
            testID={`allergy-diet-${key}`}
            selected={profile.diets.includes(key)}
            onToggle={onToggle}
          />
        ))}
      </View>
    </View>
  );
};

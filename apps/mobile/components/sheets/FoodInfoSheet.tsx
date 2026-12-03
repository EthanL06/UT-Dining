import { View } from 'react-native';
import { type SheetProps, useSheetRef } from 'react-native-actions-sheet';
import { Chip } from '~/components/ui/Chip';
import { Image } from '~/components/ui/Image';
import { Text } from '~/components/ui/Text';
import { ALLERGEN_EXCEPTIONS, ALLERGEN_ICONS } from '~/data/AllergenInfo';
import { AppSheet, SheetHeader, SheetScroll, SheetSectionTitle } from './SheetParts';

const displayName = (key: string) =>
  key
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');

const entries = Object.entries(ALLERGEN_ICONS);
const ALLERGENS = entries.filter(([key]) => !ALLERGEN_EXCEPTIONS.has(key));
const DIETARY = entries.filter(([key]) => ALLERGEN_EXCEPTIONS.has(key));

const Section = ({
  title,
  subtitle,
  items,
}: {
  title: string;
  subtitle: string;
  items: typeof entries;
}) => {
  return (
    <View>
      <SheetSectionTitle title={title} subtitle={subtitle} />
      <View className="flex-row flex-wrap gap-2">
        {items.map(([key, icon]) => (
          <Chip
            key={key}
            label={displayName(key)}
            size="md"
            surface="sheet"
            emphasized={false}
            leadingCircle
            leading={<Image source={icon} className="size-7 rounded-full" contentFit="contain" />}
          />
        ))}
      </View>
    </View>
  );
};

const FoodInfoSheet = ({ sheetId }: SheetProps<'food-info'>) => {
  const sheetRef = useSheetRef();

  return (
    <AppSheet id={sheetId}>
      <SheetHeader
        title="Food Legend"
        align="center"
        dismiss={{
          kind: 'done',
          testID: 'food-info-done-button',
          onPress: () => sheetRef.current?.hide(),
        }}
      />
      <SheetScroll>
        <View className="px-4 pb-6">
          <Section
            title="Allergens"
            subtitle="Foods that contain these allergens show this icon."
            items={ALLERGENS}
          />
          <Section
            title="Dietary preferences"
            subtitle="Foods that meet these preferences show this icon."
            items={DIETARY}
          />
          <Text variant="caption" paragraph tone="secondary" className="mt-6">
            Allergen and dietary data comes from University Housing and Dining and may not always be
            accurate. Use discretion when making dietary choices.
          </Text>
        </View>
      </SheetScroll>
    </AppSheet>
  );
};

export default FoodInfoSheet;

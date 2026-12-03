import { Switch, View } from 'react-native';
import { type SheetProps, useSheetRef } from 'react-native-actions-sheet';
import { AllergyPicker } from '~/components/allergies/AllergyPicker';
import { Text } from '~/components/ui/Text';
import { useAllergyProfileStore } from '~/store/useAllergyProfileStore';
import { useTheme } from '~/utils/theme';
import { AppSheet, SheetHeader, SheetScroll } from './SheetParts';

const AllergiesSheet = ({ sheetId }: SheetProps<'allergies'>) => {
  const sheetRef = useSheetRef();
  const theme = useTheme();
  const hideMatches = useAllergyProfileStore((state) => state.profile.hideMatches);
  const setHideMatches = useAllergyProfileStore((state) => state.setHideMatches);

  return (
    <AppSheet id={sheetId}>
      <SheetHeader
        title="Allergies"
        align="leading"
        dismiss={{
          kind: 'close',
          testID: 'allergies-close-button',
          onPress: () => sheetRef.current?.hide(),
        }}
      />
      <SheetScroll maxHeight={null}>
        <View className="px-4 pb-6">
          <AllergyPicker surface="sheet" />
          <View
            className="mt-6 min-h-[52px] flex-row items-center px-4"
            style={{
              backgroundColor: theme.sheetCard,
              borderRadius: 18,
              borderCurve: 'continuous',
            }}
          >
            <Text className="flex-1">Hide Dishes With These</Text>
            <Switch
              testID="allergies-hide-switch"
              accessibilityLabel="Hide Dishes With These"
              value={hideMatches}
              onValueChange={setHideMatches}
              trackColor={{ true: theme.tint }}
            />
          </View>
          <Text variant="footnote" tone="secondary" paragraph className="mx-4 mt-2">
            UT's allergen info can be incomplete. Always check with staff.
          </Text>
        </View>
      </SheetScroll>
    </AppSheet>
  );
};

export default AllergiesSheet;

import { Switch, View } from 'react-native';
import { type SheetProps, useSheetRef } from 'react-native-actions-sheet';
import { AllergyPicker } from '~/components/allergies/AllergyPicker';
import { GroupedRow, GroupedSection } from '~/components/ui/Grouped';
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
        </View>
        <GroupedSection
          surface="sheet"
          footer="UT's allergen info can be incomplete. Always check with staff."
        >
          <GroupedRow
            isFirst
            title="Hide Dishes With These"
            trailing={
              <Switch
                testID="allergies-hide-switch"
                accessibilityLabel="Hide Dishes With These"
                value={hideMatches}
                onValueChange={setHideMatches}
                trackColor={{ true: theme.tint }}
              />
            }
          />
        </GroupedSection>
      </SheetScroll>
    </AppSheet>
  );
};

export default AllergiesSheet;

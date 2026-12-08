import { Sparkles } from 'lucide-react-native';
import { GroupedRow, GroupedSection, IconSquare } from '~/components/ui/Grouped';
import { Switch } from '~/components/ui/Switch';
import { useQaYearInFoodStore } from '~/store/useQaYearInFoodStore';
import { haptics } from '~/utils/haptics';
import { COLORS, ROW_INSET } from './shared';

export const YearInFoodSection = () => {
  const preview = useQaYearInFoodStore((state) => state.preview);
  const setPreview = useQaYearInFoodStore((state) => state.setPreview);

  return (
    <GroupedSection
      header="Year in Food"
      footer="Shows the Year in Food card on Home on this phone, even while the Year in Food switch is off."
    >
      <GroupedRow
        isFirst
        separatorInset={ROW_INSET}
        leading={<IconSquare Icon={Sparkles} color={COLORS.orange} />}
        title="Preview Year in Food"
        trailing={
          <Switch
            testID="qa-year-in-food"
            accessibilityLabel="Preview Year in Food"
            value={preview}
            onValueChange={(on) => {
              haptics.selection();
              setPreview(on);
            }}
          />
        }
      />
    </GroupedSection>
  );
};

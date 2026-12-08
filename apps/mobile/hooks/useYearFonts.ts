import { useFonts } from 'expo-font';
import { YEAR_FONTS } from '~/utils/yearFonts';

export type YearFontsState = 'loading' | 'ready';

export const useYearFonts = (): YearFontsState => {
  const [loaded, error] = useFonts({
    [YEAR_FONTS.big]: require('@ut-dining/fonts/RobotoFlex-YearBig.ttf'),
    [YEAR_FONTS.head]: require('@ut-dining/fonts/RobotoFlex-YearHead.ttf'),
    [YEAR_FONTS.body]: require('@ut-dining/fonts/RobotoFlex-YearBody.ttf'),
    [YEAR_FONTS.bold]: require('@ut-dining/fonts/RobotoFlex-YearBold.ttf'),
    [YEAR_FONTS.row]: require('@ut-dining/fonts/RobotoFlex-YearRow.ttf'),
    [YEAR_FONTS.card]: require('@ut-dining/fonts/RobotoFlex-YearCard.ttf'),
    [YEAR_FONTS.question]: require('@ut-dining/fonts/RobotoFlex-YearQuestion.ttf'),
  });
  return loaded || error ? 'ready' : 'loading';
};

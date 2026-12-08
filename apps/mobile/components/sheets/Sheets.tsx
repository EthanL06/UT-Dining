import { registerSheet, type SheetDefinition } from 'react-native-actions-sheet';
import type { Location } from '~/services/database/schema';

import type { ShareContent } from '~/utils/shareContent';
import AllergiesSheet from './AllergiesSheet';
import FiltersSheet from './FiltersSheet';
import FoodInfoSheet from './FoodInfoSheet';
import LocationAboutSheet from './LocationAboutSheet';
import ShareSheet from './ShareSheet';

registerSheet('location-about', LocationAboutSheet);
registerSheet('food-info', FoodInfoSheet, 'food');
registerSheet('filters', FiltersSheet);
registerSheet('filters', FiltersSheet, 'settings');
registerSheet('allergies', AllergiesSheet);
registerSheet('allergies', AllergiesSheet, 'settings');
registerSheet('share', ShareSheet);
registerSheet('share', ShareSheet, 'food');
registerSheet('share', ShareSheet, 'year');

declare module 'react-native-actions-sheet' {
  interface Sheets {
    'location-about': SheetDefinition<{
      payload: {
        location: Location;
      };
    }>;
    'food-info': SheetDefinition;
    filters: SheetDefinition;
    allergies: SheetDefinition;
    share: SheetDefinition<{
      payload: {
        content: ShareContent;
      };
    }>;
    settings: SheetDefinition;
  }
}

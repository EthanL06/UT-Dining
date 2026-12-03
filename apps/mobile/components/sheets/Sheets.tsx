import { registerSheet, type SheetDefinition } from 'react-native-actions-sheet';
import ReportSheet from '~/components/report/ReportSheet';
import type { Location } from '~/services/database/schema';

import type { ReportStart } from '~/utils/reportForm';
import type { ShareContent } from '~/utils/shareContent';
import FiltersSheet from './FiltersSheet';
import FoodInfoSheet from './FoodInfoSheet';
import LocationAboutSheet from './LocationAboutSheet';
import ShareSheet from './ShareSheet';

registerSheet('location-about', LocationAboutSheet);
registerSheet('food-info', FoodInfoSheet, 'food');
registerSheet('filters', FiltersSheet);
registerSheet('filters', FiltersSheet, 'settings');
registerSheet('report-wrong-info', ReportSheet);
registerSheet('report-wrong-info', ReportSheet, 'food');
registerSheet('report-wrong-info', ReportSheet, 'place');
registerSheet('share', ShareSheet);
registerSheet('share', ShareSheet, 'food');

declare module 'react-native-actions-sheet' {
  interface Sheets {
    'location-about': SheetDefinition<{
      payload: {
        location: Location;
      };
    }>;
    'food-info': SheetDefinition;
    'report-wrong-info': SheetDefinition<{
      payload: {
        location: string;
        start: ReportStart;
        foodName?: string;
        date?: string;
        meal?: string;
      };
    }>;
    filters: SheetDefinition;
    share: SheetDefinition<{
      payload: {
        content: ShareContent;
      };
    }>;
    settings: SheetDefinition;
  }
}

import { useEffect } from 'react';
import { Linking } from 'react-native';
import { SheetManager } from 'react-native-actions-sheet';

const SHARE_SHEET_CONTEXTS = ['global', 'food'] as const;

const closeShareSheets = () => {
  for (const context of SHARE_SHEET_CONTEXTS) {
    if (SheetManager.getActiveSheets('share').some((sheet) => sheet.context === context)) {
      void SheetManager.hide('share', { context });
    }
  }
};

export const useCloseShareSheetOnLink = () => {
  useEffect(() => {
    const subscription = Linking.addEventListener('url', closeShareSheets);
    return () => subscription.remove();
  }, []);
};

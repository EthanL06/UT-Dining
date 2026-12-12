import { useMemo } from 'react';
import { useCachedMenuData } from './useCachedMenuData';

export interface EventPlace {
  id: string;
  name: string;
  hasMenus: boolean;
}

export const useEventPlaces = (): EventPlace[] => {
  const { data } = useCachedMenuData();
  const locations = data?.locations;
  return useMemo(
    () =>
      (locations ?? []).flatMap((row) =>
        row.name ? [{ id: row.id, name: row.name, hasMenus: row.has_menus }] : [],
      ),
    [locations],
  );
};

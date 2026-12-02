import { miscStorage } from '~/store/misc-storage';
import { log } from '~/utils/log';
import { supabase } from '~/utils/supabase';

const UPLOADED_KEY = 'favorite-alerts-uploaded';

export interface SharedFavorite {
  name: string;
  location: string;
}

const signature = (deviceId: string, favorites: SharedFavorite[]) =>
  JSON.stringify([
    deviceId,
    favorites.map((favorite) => `${favorite.location}\u001f${favorite.name}`).sort(),
  ]);

export const shareFavoritesForAlerts = async (deviceId: string, favorites: SharedFavorite[]) => {
  const next = signature(deviceId, favorites);
  if (miscStorage.getString(UPLOADED_KEY) === next) return;
  const { error } = await supabase.rpc('set_device_favorites', {
    p_device_id: deviceId,
    p_favorites: favorites.map(({ name, location }) => ({ name, location })),
  });
  if (error) {
    log.warn('Could not share favorites for alerts', { error });
    return;
  }
  miscStorage.set(UPLOADED_KEY, next);
};

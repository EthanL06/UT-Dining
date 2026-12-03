import * as Location from 'expo-location';
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import type { UserPosition } from '~/utils/homeList';
import { log } from '~/utils/log';

const toCoordinates = (position: Location.LocationObject) => ({
  latitude: position.coords.latitude,
  longitude: position.coords.longitude,
});

export function useUserPosition(enabled: boolean): UserPosition {
  const [position, setPosition] = useState<UserPosition>({ kind: 'idle' });

  const locate = useCallback(async () => {
    setPosition((current) => (current.kind === 'found' ? current : { kind: 'locating' }));
    try {
      const last = await Location.getLastKnownPositionAsync({ maxAge: 5 * 60_000 });
      if (last) setPosition({ kind: 'found', coordinates: toCoordinates(last) });
      const fresh = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      setPosition({ kind: 'found', coordinates: toCoordinates(fresh) });
    } catch (error) {
      log.warn('Could not find the current position', { error });
      setPosition((current) => (current.kind === 'found' ? current : { kind: 'unavailable' }));
    }
  }, []);

  useEffect(() => {
    if (!enabled) {
      setPosition({ kind: 'idle' });
      return;
    }
    void locate();
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') void locate();
    });
    return () => subscription.remove();
  }, [enabled, locate]);

  return position;
}

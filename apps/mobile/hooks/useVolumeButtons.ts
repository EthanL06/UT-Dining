import { useEffect, useRef } from 'react';
import { NativeModules } from 'react-native';
import { log } from '~/utils/log';

const volumeButtonsAvailable = () => Boolean(NativeModules.VolumeManager);

export const useVolumeButtons = (onPress: () => void, enabled: boolean) => {
  const press = useRef(onPress);
  press.current = onPress;

  useEffect(() => {
    if (!enabled || !volumeButtonsAvailable()) return;
    let cancelled = false;
    let listener: { remove: () => void } | null = null;
    import('react-native-volume-manager')
      .then(({ addVolumeListener }) => {
        if (cancelled) return;
        listener = addVolumeListener(() => press.current());
      })
      .catch((error: unknown) => log.error('volume buttons failed', error));
    return () => {
      cancelled = true;
      listener?.remove();
    };
  }, [enabled]);
};

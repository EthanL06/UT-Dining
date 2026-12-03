import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import MapView, { PROVIDER_DEFAULT } from 'react-native-maps';
import { useSettingsStore } from '~/store/useSettingsStore';
import { CAMPUS_REGION } from '~/utils/mapPlaces';

const START_AFTER_MS = 1500;
const KEEP_AFTER_READY_MS = 2500;

type Warmup =
  | { status: 'waiting' }
  | { status: 'drawing' }
  | { status: 'ready' }
  | { status: 'done' };

export const MapWarmup = () => {
  const isDarkMode = useSettingsStore((state) => state.isDarkMode);
  const [warmup, setWarmup] = useState<Warmup>({ status: 'waiting' });

  useEffect(() => {
    if (warmup.status === 'waiting') {
      const timer = setTimeout(() => setWarmup({ status: 'drawing' }), START_AFTER_MS);
      return () => clearTimeout(timer);
    }
    if (warmup.status === 'ready') {
      const timer = setTimeout(() => setWarmup({ status: 'done' }), KEEP_AFTER_READY_MS);
      return () => clearTimeout(timer);
    }
  }, [warmup.status]);

  if (warmup.status === 'waiting' || warmup.status === 'done') return null;
  return (
    <View
      pointerEvents="none"
      style={styles.hidden}
      importantForAccessibility="no-hide-descendants"
    >
      <MapView
        style={StyleSheet.absoluteFill}
        provider={PROVIDER_DEFAULT}
        initialRegion={CAMPUS_REGION}
        showsPointsOfInterests={false}
        userInterfaceStyle={isDarkMode ? 'dark' : 'light'}
        accessibilityElementsHidden
        onMapReady={() => setWarmup({ status: 'ready' })}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  hidden: { ...StyleSheet.absoluteFill, opacity: 0.01, zIndex: -1 },
});

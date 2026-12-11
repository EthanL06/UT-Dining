import { formatHhmm } from '@ut-dining/core';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { type ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { StatusDot } from '~/components/ui/Grouped';
import { CloseButton } from '~/components/ui/IconButton';
import { Text } from '~/components/ui/Text';
import { useCachedMenuData } from '~/hooks/useCachedMenuData';
import { useLocationIdsWithMenus } from '~/hooks/useLocationIdsWithMenus';
import { useNow } from '~/hooks/useNow';
import type { Location as LocationRow } from '~/services/database/schema';
import { useMealStripStore } from '~/store/useMealStripStore';
import { useSettingsStore } from '~/store/useSettingsStore';
import { useTabAccessoryStore } from '~/store/useTabAccessoryStore';
import { getTodayInCentralTime } from '~/utils/date';
import { haptics } from '~/utils/haptics';
import { displayLocationName } from '~/utils/locationName';
import { isLocationOpenNow } from '~/utils/locationStatus';
import { getCurrentMeal } from '~/utils/time';

type Coords = { latitude: number; longitude: number };

const distanceSquared = (a: Coords, b: LocationRow) =>
  b.latitude === null || b.longitude === null
    ? Number.POSITIVE_INFINITY
    : (a.latitude - b.latitude) ** 2 + (a.longitude - b.longitude) ** 2;

const useLastKnownCoords = () => {
  const [coords, setCoords] = useState<Coords | null>(null);
  useEffect(() => {
    Location.getForegroundPermissionsAsync()
      .then(({ granted }) => (granted ? Location.getLastKnownPositionAsync() : null))
      .then((position) => position && setCoords(position.coords))
      .catch(() => {});
  }, []);
  return coords;
};

export const useCurrentMealStrip = () => {
  const now = useNow();
  const coords = useLastKnownCoords();
  const lastOpenedLocation = useMealStripStore((state) => state.lastOpenedLocation);
  const dismissedMeal = useMealStripStore((state) => state.dismissedMeal);
  const { data } = useCachedMenuData();
  const today = getTodayInCentralTime();
  const withMenus = useLocationIdsWithMenus(today);

  return useMemo(() => {
    if (!data) return null;
    const candidates = data.locations.flatMap((location) => {
      if (location.type !== 'Dining Hall' || !isLocationOpenNow(location, withMenus, now)) {
        return [];
      }
      const meal = getCurrentMeal(location, now);
      return meal ? [{ location, meal }] : [];
    });
    if (candidates.length === 0) return null;

    const chosen =
      candidates.find((candidate) => candidate.location.name === lastOpenedLocation) ??
      (coords
        ? [...candidates].sort(
            (a, b) => distanceSquared(coords, a.location) - distanceSquared(coords, b.location),
          )[0]
        : candidates[0]);

    const mealKey = `${today}|${chosen.meal.name}`;
    if (mealKey === dismissedMeal) return null;

    return { location: chosen.location, meal: chosen.meal, mealKey };
  }, [data, withMenus, today, now, coords, lastOpenedLocation, dismissedMeal]);
};

const ACCESSORY_SETTLE_MS = 1000;

export const MealStrip = ({
  strip,
}: {
  strip: NonNullable<ReturnType<typeof useCurrentMealStrip>>;
}) => {
  const useColloquialNames = useSettingsStore((state) => state.useColloquialNames);
  const dismissMeal = useMealStripStore((state) => state.dismissMeal);
  const setAccessoryTop = useTabAccessoryStore((state) => state.setAccessoryTop);
  const stripRef = useRef<ComponentRef<typeof View>>(null);
  const frameRef = useRef<number | null>(null);
  const locationName = strip.location.name ?? '';
  const displayName = displayLocationName(strip.location, useColloquialNames);

  const stopTracking = () => {
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    frameRef.current = null;
  };

  const trackTop = () => {
    stopTracking();
    const endsAt = performance.now() + ACCESSORY_SETTLE_MS;
    let lastY: number | null = null;
    let stableFrames = 0;
    const measure = () => {
      stripRef.current?.measureInWindow((_x, y, _width, height) => {
        if (height > 0) {
          if (y !== lastY) {
            setAccessoryTop(y);
            lastY = y;
            stableFrames = 0;
          } else {
            stableFrames += 1;
          }
        }
      });
      frameRef.current =
        stableFrames < 3 && performance.now() < endsAt ? requestAnimationFrame(measure) : null;
    };
    measure();
  };

  useEffect(
    () => () => {
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    },
    [],
  );

  return (
    <View
      ref={stripRef}
      onLayout={trackTop}
      className="h-full flex-row items-center gap-x-2.5 pr-2"
    >
      <Pressable
        testID="meal-strip"
        accessibilityRole="button"
        accessibilityLabel={`${strip.meal.name} at ${displayName}, until ${formatHhmm(strip.meal.end_time)}. Open menu.`}
        onPress={() => {
          router.push({ pathname: '/location/[location]', params: { location: locationName } });
        }}
        className="h-full flex-1 flex-row items-center gap-x-2.5 pl-4"
      >
        <StatusDot open />
        <Text variant="subheadline" emphasized numberOfLines={1} className="flex-1">
          {strip.meal.name} at {displayName}
        </Text>
        <Text variant="subheadline" tone="secondary">
          until {formatHhmm(strip.meal.end_time)}
        </Text>
      </Pressable>
      <CloseButton
        testID="meal-strip-dismiss"
        accessibilityLabel="Hide until the next meal"
        size="sm"
        onPress={() => {
          haptics.tap();
          dismissMeal(strip.mealKey);
        }}
      />
    </View>
  );
};

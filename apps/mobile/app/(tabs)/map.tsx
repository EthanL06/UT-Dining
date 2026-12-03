import * as Location from 'expo-location';
import { useFocusEffect } from 'expo-router';
import { LocateFixed } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Keyboard, StyleSheet, useWindowDimensions, View } from 'react-native';
import type { Region } from 'react-native-maps';
import MapView, { Marker, PROVIDER_DEFAULT } from 'react-native-maps';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { BrowseList } from '~/components/map/BrowseList';
import { MapCover, useMapCover } from '~/components/map/MapCover';
import { ClosedDot, ClusterPin, IconPin, LabelPin } from '~/components/map/MapPins';
import { MapSheet, type MapSheetHandle, SHEET_HALF_FRACTION } from '~/components/map/MapSheet';
import { PlaceCard } from '~/components/map/PlaceCard';
import type { MapFilterId } from '~/components/map/placeStyle';
import { SearchPanel } from '~/components/map/SearchPanel';
import { SheetLayer } from '~/components/map/SheetLayer';
import { TabSwipe } from '~/components/TabSwipe';
import { IconButton } from '~/components/ui/IconButton';
import { MICROWAVE_LOCATIONS } from '~/data/MicrowaveLocations';
import { useCachedMenuData } from '~/hooks/useCachedMenuData';
import { useLocationIdsWithMenus } from '~/hooks/useLocationIdsWithMenus';
import { useMapSearch } from '~/hooks/useMapSearch';
import { useNow } from '~/hooks/useNow';
import { useDataSyncStore } from '~/store/useDataSyncStore';
import { useSettingsStore } from '~/store/useSettingsStore';
import { getTodayInCentralTime } from '~/utils/date';
import { haptics } from '~/utils/haptics';
import { displayLocationName } from '~/utils/locationName';
import { isLocationOpenNow } from '~/utils/locationStatus';
import { log } from '~/utils/log';
import { filterPlaces, type PayWith, paymentMethodsOf } from '~/utils/mapFilters';
import {
  CLUSTER_ZOOM_DELTA,
  type Coordinates,
  isPinned,
  mapMarkers,
  type PinnedPlace,
  type Place,
  regionAround,
  showsLabel,
  zoomLevelFor,
} from '~/utils/mapPlaces';
import { searchPlaces } from '~/utils/mapSearch';
import { useTheme } from '~/utils/theme';
import { getLocationStatusText } from '~/utils/time';

const INITIAL_REGION: Region = {
  latitude: 30.285548,
  longitude: -97.737384,
  latitudeDelta: 0.012,
  longitudeDelta: 0.012,
};

const TAB_BAR_CLEARANCE = 92;
const LAST_KNOWN_MAX_AGE_MS = 5 * 60_000;
const MAP_ATTRIBUTION_GAP = 10;
const MAP_ATTRIBUTION_INSET = 4;

const coordinatesMatch = (a: Coordinates | null, b: Coordinates) =>
  a !== null &&
  Math.abs(a.latitude - b.latitude) < 1e-6 &&
  Math.abs(a.longitude - b.longitude) < 1e-6;

type LocationAccess =
  | { status: 'unknown' }
  | { status: 'denied' }
  | { status: 'granted'; coordinates: Coordinates | null };

const NativeBottomInset = ({ onChange }: { onChange: (bottom: number) => void }) => {
  const { bottom } = useSafeAreaInsets();
  useEffect(() => onChange(bottom), [bottom, onChange]);
  return null;
};

const MapPage = () => {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const isDarkMode = useSettingsStore((state) => state.isDarkMode);
  const useColloquialNames = useSettingsStore((state) => state.useColloquialNames);
  const mapRef = useRef<MapView>(null);
  const mapCover = useMapCover(isDarkMode);
  const [region, setRegion] = useState<Region>(INITIAL_REGION);
  const [locationAccess, setLocationAccess] = useState<LocationAccess>({ status: 'unknown' });
  const hasLocationPermission = locationAccess.status === 'granted';
  const userCoordinates = locationAccess.status === 'granted' ? locationAccess.coordinates : null;
  const [filters, setFilters] = useState<Set<MapFilterId>>(new Set());
  const [payWith, setPayWith] = useState<PayWith>('any');
  const [sheetHeight, setSheetHeight] = useState(0);
  const [mapSafeAreaBottom, setMapSafeAreaBottom] = useState(0);
  const bottomOffset = TAB_BAR_CLEARANCE + insets.bottom - 34;

  const lastSyncedAt = useDataSyncStore((state) => state.lastSupabaseQueryTime);
  const now = useNow();

  const { data } = useCachedMenuData();
  const withMenus = useLocationIdsWithMenus(getTodayInCentralTime());

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      let subscription: Location.LocationSubscription | null = null;
      (async () => {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (cancelled) return;
        if (status !== 'granted') {
          setLocationAccess({ status: 'denied' });
          return;
        }
        setLocationAccess((current) =>
          current.status === 'granted' ? current : { status: 'granted', coordinates: null },
        );
        const lastKnown = await Location.getLastKnownPositionAsync({
          maxAge: LAST_KNOWN_MAX_AGE_MS,
        });
        if (cancelled) return;
        if (lastKnown) {
          setLocationAccess((current) =>
            current.status === 'granted' && current.coordinates !== null
              ? current
              : { status: 'granted', coordinates: lastKnown.coords },
          );
        }
        const sub = await Location.watchPositionAsync(
          { accuracy: Location.Accuracy.Balanced, timeInterval: 10000, distanceInterval: 10 },
          (location) => setLocationAccess({ status: 'granted', coordinates: location.coords }),
        );
        if (cancelled) sub.remove();
        else subscription = sub;
      })().catch((error) => log.warn('Location watch failed', { error }));
      return () => {
        cancelled = true;
        subscription?.remove();
      };
    }, []),
  );

  const places: Place[] = useMemo(() => {
    const dining = (data?.locations ?? []).map((location): Place => {
      const isOpen = isLocationOpenNow(location, withMenus, now);
      return {
        name: displayLocationName(location, useColloquialNames),
        locationName: location.name ?? '',
        address: location.address,
        description: location.description,
        coordinates:
          location.latitude !== null && location.longitude !== null
            ? { latitude: Number(location.latitude), longitude: Number(location.longitude) }
            : null,
        type: location.type,
        hasMenu: location.has_menus,
        paymentMethods: paymentMethodsOf(location.methods_of_payment),
        isOpen,
        status: getLocationStatusText(location, isOpen, now),
      };
    });
    const microwaves = MICROWAVE_LOCATIONS.filter(
      (microwave) =>
        !dining.some((place) => coordinatesMatch(place.coordinates, microwave.coordinates)),
    ).map((microwave) => ({
      ...microwave,
      type: 'microwave',
      hasMenu: false,
      paymentMethods: [],
      isOpen: true,
      status: 'Microwave',
    }));
    return [...dining, ...microwaves];
  }, [data, withMenus, useColloquialNames, now]);

  const isLoaded = data !== undefined && (data.locations.length > 0 || lastSyncedAt !== null);
  const mapSearch = useMapSearch(places);
  const { search, selectedPlace } = mapSearch;

  const filteredPlaces = useMemo(
    () => filterPlaces(places, { chips: filters, payWith }),
    [places, filters, payWith],
  );

  const searchQuery = search.status === 'place' ? search.query : mapSearch.query.trim() || null;
  const pinnedPlaces = useMemo(() => {
    const shown =
      searchQuery === null
        ? filteredPlaces
        : [
            ...mapSearch.results.map((match) => match.place),
            ...mapSearch.menuMatches.map((match) => match.place),
          ];
    const withSelected =
      selectedPlace && !shown.includes(selectedPlace) ? [...shown, selectedPlace] : shown;
    return [...new Set(withSelected)].filter(isPinned);
  }, [searchQuery, filteredPlaces, mapSearch.results, mapSearch.menuMatches, selectedPlace]);

  const hasFitCampus = useRef(false);
  const fitCampus = useCallback(() => {
    const dining = places.filter((place) => place.type !== 'microwave').filter(isPinned);
    if (dining.length === 0) return false;
    mapRef.current?.fitToCoordinates(
      dining.map((place) => place.coordinates),
      {
        edgePadding: { top: insets.top + 24, right: 32, bottom: 32, left: 32 },
        animated: false,
      },
    );
    return true;
  }, [places, insets.top]);

  const readRegion = useCallback(async () => {
    const bounds = await mapRef.current?.getMapBoundaries();
    if (!bounds) return;
    setRegion({
      latitude: (bounds.northEast.latitude + bounds.southWest.latitude) / 2,
      longitude: (bounds.northEast.longitude + bounds.southWest.longitude) / 2,
      latitudeDelta: bounds.northEast.latitude - bounds.southWest.latitude,
      longitudeDelta: bounds.northEast.longitude - bounds.southWest.longitude,
    });
  }, []);

  const hasRendered = useRef(false);
  useEffect(() => {
    if (hasFitCampus.current || sheetHeight === 0) return;
    if (!fitCampus()) return;
    hasFitCampus.current = true;
    if (hasRendered.current) {
      readRegion().catch((error) => log.warn('Map region read failed', { error }));
    }
  }, [fitCampus, readRegion, sheetHeight]);

  const onMapReady = () => {
    mapCover.reveal();
    if (hasRendered.current) return;
    hasRendered.current = true;
    if (hasFitCampus.current) fitCampus();
    readRegion().catch((error) => log.warn('Map region read failed', { error }));
  };

  const zoom = zoomLevelFor(region);
  const screen = useWindowDimensions();
  const halfSheetHeight = Math.round(screen.height * SHEET_HALF_FRACTION);
  const mapControlsHeight = Math.min(sheetHeight, halfSheetHeight);
  const isSheetAboveHalf = sheetHeight > halfSheetHeight;
  const markers = useMemo(
    () => mapMarkers(pinnedPlaces, region, screen.width),
    [pinnedPlaces, region, screen.width],
  );

  const sheetRef = useRef<MapSheetHandle>(null);

  const focusPlace = (place: Place, foods?: string[]) => {
    haptics.tap();
    Keyboard.dismiss();
    mapSearch.pick(place, foods);
    if (place.coordinates) {
      mapRef.current?.animateToRegion(
        { ...place.coordinates, latitudeDelta: 0.003, longitudeDelta: 0.003 },
        450,
      );
    }
  };

  const fitTo = (targets: PinnedPlace[]) => {
    if (targets.length === 1) {
      mapRef.current?.animateToRegion(
        { ...targets[0].coordinates, latitudeDelta: 0.004, longitudeDelta: 0.004 },
        450,
      );
    } else if (targets.length > 1) {
      mapRef.current?.fitToCoordinates(
        targets.map((place) => place.coordinates),
        { edgePadding: { top: 48, right: 48, bottom: 48, left: 48 }, animated: true },
      );
    }
  };

  const runQuery = (next: string) => {
    Keyboard.dismiss();
    sheetRef.current?.snapTo('half');
    mapSearch.submit(next);
    fitTo(
      searchPlaces(places, next)
        .map((match) => match.place)
        .filter(isPinned),
    );
  };

  const toggleFilter = useCallback((id: MapFilterId) => {
    setFilters((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const renderPlace = (place: PinnedPlace, coordinate: Coordinates = place.coordinates) => {
    const selected = selectedPlace?.name === place.name;
    const showLabel = zoom === 'labels' && showsLabel(place);
    const showDot = !place.isOpen && !selected;
    return (
      <Marker
        key={`${place.name}-${showLabel ? 'label' : showDot ? 'dot' : 'pin'}-${selected}`}
        coordinate={coordinate}
        tracksViewChanges={false}
        anchor={showLabel ? { x: 0.1, y: 0.5 } : { x: 0.5, y: 0.5 }}
        onPress={() => focusPlace(place)}
        accessibilityLabel={`Map pin, ${place.name}`}
      >
        {showLabel && !selected ? (
          <LabelPin place={place} />
        ) : showDot ? (
          <ClosedDot />
        ) : (
          <IconPin place={place} selected={selected} />
        )}
      </Marker>
    );
  };

  return (
    <TabSwipe
      tab="map"
      area={{ kind: 'edges', top: insets.top, bottom: sheetHeight + bottomOffset }}
    >
      <View style={{ flex: 1, backgroundColor: theme.background }}>
        <SafeAreaProvider style={StyleSheet.absoluteFill} pointerEvents="none">
          <NativeBottomInset onChange={setMapSafeAreaBottom} />
        </SafeAreaProvider>
        <MapView
          ref={mapRef}
          style={{ flex: 1 }}
          provider={PROVIDER_DEFAULT}
          initialRegion={INITIAL_REGION}
          showsUserLocation={hasLocationPermission}
          showsPointsOfInterests={false}
          onRegionChangeComplete={setRegion}
          onMapReady={onMapReady}
          userInterfaceStyle={isDarkMode ? 'dark' : 'light'}
          mapPadding={{
            top: insets.top,
            right: 0,
            bottom: Math.max(
              0,
              mapControlsHeight + bottomOffset + MAP_ATTRIBUTION_GAP - mapSafeAreaBottom,
            ),
            left: MAP_ATTRIBUTION_INSET,
          }}
          loadingEnabled
          loadingBackgroundColor={theme.background}
        >
          {markers.map((marker) =>
            marker.kind === 'place' ? (
              renderPlace(marker.place, marker.coordinates)
            ) : (
              <Marker
                key={`cluster-${marker.cluster.id}-${marker.cluster.places.length}`}
                coordinate={marker.cluster.coordinates}
                tracksViewChanges={false}
                accessibilityLabel={`${marker.cluster.places.length} places`}
                onPress={() => {
                  haptics.tap();
                  mapRef.current?.animateToRegion(
                    regionAround(
                      marker.cluster.places,
                      zoom === 'labels' ? CLUSTER_ZOOM_DELTA : undefined,
                    ),
                    450,
                  );
                }}
              >
                <ClusterPin cluster={marker.cluster} />
              </Marker>
            ),
          )}
        </MapView>
        <MapCover opacity={mapCover.opacity} />

        {hasLocationPermission && userCoordinates && !isSheetAboveHalf && (
          <IconButton
            icon={LocateFixed}
            testID="map-locate-button"
            accessibilityLabel="Show my location"
            size="lg"
            surface="glass"
            iconColor={theme.tint}
            onPress={() => {
              haptics.tap();
              mapRef.current?.animateToRegion(
                { ...userCoordinates, latitudeDelta: 0.005, longitudeDelta: 0.005 },
                450,
              );
            }}
            elevated
            style={{
              position: 'absolute',
              right: 16,
              bottom: bottomOffset + mapControlsHeight + 12,
            }}
          />
        )}

        <MapSheet
          ref={sheetRef}
          mode={selectedPlace ? 'place' : search.status === 'searching' ? 'search' : 'browse'}
          placeKey={selectedPlace?.name ?? null}
          query={mapSearch.query}
          onQueryChange={mapSearch.setQuery}
          onFocusSearch={mapSearch.focus}
          onCancelSearch={mapSearch.cancel}
          onSubmitSearch={() => runQuery(mapSearch.query)}
          bottomOffset={bottomOffset}
          onHeightChange={setSheetHeight}
        >
          <SheetLayer layerKey={selectedPlace ? `place-${selectedPlace.name}` : 'list'}>
            {selectedPlace ? (
              <PlaceCard
                place={selectedPlace}
                userCoordinates={userCoordinates}
                foods={mapSearch.selectedFoods}
                onClose={mapSearch.back}
              />
            ) : search.status === 'searching' ? (
              <SearchPanel
                query={mapSearch.query}
                searchedQuery={mapSearch.searchedQuery}
                isLoaded={isLoaded}
                results={mapSearch.results}
                buildings={mapSearch.buildings}
                menuMatches={mapSearch.menuMatches}
                recents={mapSearch.recents}
                userCoordinates={userCoordinates}
                onPickPlace={focusPlace}
                onRunQuery={runQuery}
                onClearQuery={() => mapSearch.setQuery('')}
                onClearRecents={mapSearch.clearRecents}
              />
            ) : (
              <BrowseList
                places={filteredPlaces}
                isLoaded={isLoaded}
                filters={filters}
                payWith={payWith}
                userCoordinates={userCoordinates}
                onToggleFilter={toggleFilter}
                onChangePayWith={setPayWith}
                onClearFilters={() => {
                  setFilters(new Set());
                  setPayWith('any');
                }}
                onSelectPlace={focusPlace}
              />
            )}
          </SheetLayer>
        </MapSheet>
      </View>
    </TabSwipe>
  );
};

export default MapPage;

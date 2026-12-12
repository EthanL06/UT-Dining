import type { PaymentMethod } from '@ut-dining/core';
import type { Region } from 'react-native-maps';

export type Coordinates = { latitude: number; longitude: number };

export type Place = {
  name: string;
  locationName?: string;
  address: string;
  description: string;
  coordinates: Coordinates | null;
  type: string;
  hasMenu: boolean;
  paymentMethods: PaymentMethod[];
  note?: string;
  isOpen: boolean;
  status: string;
};

export type PinnedPlace = Place & { coordinates: Coordinates };

export const isPinned = (place: Place): place is PinnedPlace => place.coordinates !== null;

export type Cluster = { id: string; coordinates: Coordinates; places: PinnedPlace[] };

export const CAMPUS_REGION: Region = {
  latitude: 30.285548,
  longitude: -97.737384,
  latitudeDelta: 0.012,
  longitudeDelta: 0.012,
};

export type ZoomLevel = 'pins' | 'labels';

const LABELS_BELOW_DELTA = 0.0055;
const WALKING_METERS_PER_MINUTE = 80;
const WALKING_DETOUR = 1.25;

export const zoomLevelFor = (region: Region): ZoomLevel =>
  region.latitudeDelta < LABELS_BELOW_DELTA ? 'labels' : 'pins';

const CLUSTER_DISTANCE_POINTS = 50;
const MARKER_CLUSTER_DISTANCE_POINTS = 30;
const MAX_STACKED_LABELS = 3;
const STACK_ALL_BELOW_DELTA = 0.0015;
export const CLUSTER_ZOOM_DELTA = 0.0012;

const centerOf = (places: PinnedPlace[]): Coordinates => ({
  latitude: places.reduce((sum, p) => sum + p.coordinates.latitude, 0) / places.length,
  longitude: places.reduce((sum, p) => sum + p.coordinates.longitude, 0) / places.length,
});

export const clusterPlaces = (
  places: PinnedPlace[],
  region: Region,
  screenWidth: number,
  clusterDistance = CLUSTER_DISTANCE_POINTS,
): Cluster[] => {
  const pointsPerLng = screenWidth / region.longitudeDelta;
  const pointsPerLat = pointsPerLng / Math.cos((region.latitude * Math.PI) / 180);
  const thresholdSq = clusterDistance * clusterDistance;

  type MutableCluster = {
    id: string;
    lat: number;
    lng: number;
    sumLat: number;
    sumLng: number;
    places: PinnedPlace[];
  };

  let clusters: MutableCluster[] = places.map((place) => ({
    id: place.name,
    lat: place.coordinates.latitude,
    lng: place.coordinates.longitude,
    sumLat: place.coordinates.latitude,
    sumLng: place.coordinates.longitude,
    places: [place],
  }));

  let merged = true;
  while (merged) {
    merged = false;
    const next: MutableCluster[] = [];
    for (const cluster of clusters) {
      let near: MutableCluster | undefined;
      for (const other of next) {
        const dx = (other.lng - cluster.lng) * pointsPerLng;
        const dy = (other.lat - cluster.lat) * pointsPerLat;
        if (dx * dx + dy * dy < thresholdSq) {
          near = other;
          break;
        }
      }
      if (near) {
        for (const p of cluster.places) near.places.push(p);
        near.sumLat += cluster.sumLat;
        near.sumLng += cluster.sumLng;
        const count = near.places.length;
        near.lat = near.sumLat / count;
        near.lng = near.sumLng / count;
        merged = true;
      } else {
        next.push(cluster);
      }
    }
    clusters = next;
  }
  return clusters.map((c) => ({
    id: c.id,
    coordinates: { latitude: c.lat, longitude: c.lng },
    places: c.places,
  }));
};

const STACK_ROW_POINTS = 40;
const STACK_OVERLAP_X_POINTS = 140;

export type PlacedPin = { place: PinnedPlace; coordinates: Coordinates };

const overlapGroups = (
  places: PinnedPlace[],
  region: Region,
  screenWidth: number,
): PinnedPlace[][] => {
  const n = places.length;
  if (n <= 1) return n === 0 ? [] : [[places[0]]];
  const pointsPerLng = screenWidth / region.longitudeDelta;
  const pointsPerLat = pointsPerLng / Math.cos((region.latitude * Math.PI) / 180);
  const maxDLng = STACK_OVERLAP_X_POINTS / pointsPerLng;
  const maxDLat = STACK_ROW_POINTS / pointsPerLat;

  const stacks: {
    places: PinnedPlace[];
    minLat: number;
    maxLat: number;
    minLng: number;
    maxLng: number;
  }[] = [];

  for (const place of places) {
    const { latitude: lat, longitude: lng } = place.coordinates;
    let targetIdx = -1;
    for (let s = 0; s < stacks.length; s += 1) {
      const stack = stacks[s];
      if (
        lng + maxDLng <= stack.minLng ||
        lng - maxDLng >= stack.maxLng ||
        lat + maxDLat <= stack.minLat ||
        lat - maxDLat >= stack.maxLat
      ) {
        continue;
      }
      let touches = false;
      for (const other of stack.places) {
        if (
          Math.abs(other.coordinates.longitude - lng) < maxDLng &&
          Math.abs(other.coordinates.latitude - lat) < maxDLat
        ) {
          touches = true;
          break;
        }
      }
      if (!touches) continue;
      if (targetIdx === -1) {
        targetIdx = s;
        stack.places.push(place);
        if (lat < stack.minLat) stack.minLat = lat;
        if (lat > stack.maxLat) stack.maxLat = lat;
        if (lng < stack.minLng) stack.minLng = lng;
        if (lng > stack.maxLng) stack.maxLng = lng;
      } else {
        const target = stacks[targetIdx];
        for (const p of stack.places) target.places.push(p);
        if (stack.minLat < target.minLat) target.minLat = stack.minLat;
        if (stack.maxLat > target.maxLat) target.maxLat = stack.maxLat;
        if (stack.minLng < target.minLng) target.minLng = stack.minLng;
        if (stack.maxLng > target.maxLng) target.maxLng = stack.maxLng;
        stacks.splice(s, 1);
        s -= 1;
      }
    }
    if (targetIdx === -1) {
      stacks.push({
        places: [place],
        minLat: lat,
        maxLat: lat,
        minLng: lng,
        maxLng: lng,
      });
    }
  }
  return stacks.map((stack) => stack.places);
};

const stackPositions = (stack: PinnedPlace[], region: Region, screenWidth: number): PlacedPin[] => {
  if (stack.length === 1) return [{ place: stack[0], coordinates: stack[0].coordinates }];
  const pointsPerLng = screenWidth / region.longitudeDelta;
  const pointsPerLat = pointsPerLng / Math.cos((region.latitude * Math.PI) / 180);
  const center = centerOf(stack);
  const rowDegrees = STACK_ROW_POINTS / pointsPerLat;
  return [...stack]
    .sort((a, b) => b.coordinates.latitude - a.coordinates.latitude || a.name.localeCompare(b.name))
    .map((place, index) => ({
      place,
      coordinates: {
        latitude: center.latitude + ((stack.length - 1) / 2 - index) * rowDegrees,
        longitude: center.longitude,
      },
    }));
};

export const stackOverlappingPins = (
  places: PinnedPlace[],
  region: Region,
  screenWidth: number,
): PlacedPin[] =>
  overlapGroups(places, region, screenWidth).flatMap((stack) =>
    stackPositions(stack, region, screenWidth),
  );

export const showsLabel = (place: Place) => place.isOpen && place.type !== 'microwave';

export type MapMarker =
  | { kind: 'place'; place: PinnedPlace; coordinates: Coordinates }
  | { kind: 'cluster'; cluster: Cluster };

const clusterMarkers = (clusters: Cluster[]): MapMarker[] =>
  clusters.map((cluster) =>
    cluster.places.length === 1
      ? { kind: 'place', place: cluster.places[0], coordinates: cluster.places[0].coordinates }
      : { kind: 'cluster', cluster },
  );

const labelZoomMarkers = (
  places: PinnedPlace[],
  region: Region,
  screenWidth: number,
): MapMarker[] => {
  if (region.latitudeDelta < STACK_ALL_BELOW_DELTA) {
    return stackOverlappingPins(places, region, screenWidth).map((pin) => ({
      kind: 'place',
      ...pin,
    }));
  }
  const labels = overlapGroups(places.filter(showsLabel), region, screenWidth).flatMap(
    (stack): MapMarker[] =>
      stack.length > MAX_STACKED_LABELS
        ? [
            {
              kind: 'cluster',
              cluster: { id: stack[0].name, coordinates: centerOf(stack), places: stack },
            },
          ]
        : stackPositions(stack, region, screenWidth).map((pin) => ({ kind: 'place', ...pin })),
  );
  const others = places.filter((place) => !showsLabel(place));
  return [
    ...labels,
    ...clusterMarkers(clusterPlaces(others, region, screenWidth, MARKER_CLUSTER_DISTANCE_POINTS)),
  ];
};

export const mapMarkers = (
  places: PinnedPlace[],
  region: Region,
  screenWidth: number,
): MapMarker[] =>
  zoomLevelFor(region) === 'labels'
    ? labelZoomMarkers(places, region, screenWidth)
    : clusterMarkers(clusterPlaces(places, region, screenWidth));

export const regionAround = (places: PinnedPlace[], minDelta = 0.004): Region => {
  const lats = places.map((p) => p.coordinates.latitude);
  const lngs = places.map((p) => p.coordinates.longitude);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);
  return {
    latitude: (minLat + maxLat) / 2,
    longitude: (minLng + maxLng) / 2,
    latitudeDelta: Math.max((maxLat - minLat) * 1.8, minDelta),
    longitudeDelta: Math.max((maxLng - minLng) * 1.8, minDelta),
  };
};

const toRadians = (degrees: number) => (degrees * Math.PI) / 180;

export const walkingMinutes = (from: Coordinates, to: Coordinates) => {
  const earthRadius = 6_371_000;
  const dLat = toRadians(to.latitude - from.latitude);
  const dLng = toRadians(to.longitude - from.longitude);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(from.latitude)) * Math.cos(toRadians(to.latitude)) * Math.sin(dLng / 2) ** 2;
  const meters = 2 * earthRadius * Math.asin(Math.sqrt(a));
  return Math.max(1, Math.round((meters * WALKING_DETOUR) / WALKING_METERS_PER_MINUTE));
};

export const walkFrom = (from: Coordinates | null, place: Place) =>
  from && place.coordinates ? walkingMinutes(from, place.coordinates) : null;

const MAX_WALK_MINUTES = 45;
const METERS_PER_MILE = 1609.344;

export const walkLabel = (minutes: number) => {
  if (minutes <= MAX_WALK_MINUTES) return `${minutes} min walk`;
  const miles = (minutes * WALKING_METERS_PER_MINUTE) / WALKING_DETOUR / METERS_PER_MILE;
  return miles < 10 ? `${miles.toFixed(1)} mi away` : `${Math.round(miles)} mi away`;
};

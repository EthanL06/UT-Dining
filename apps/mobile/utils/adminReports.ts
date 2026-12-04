import { groupReports, type ReportGroup, type ReportRow } from '@ut-dining/core';

export interface PlaceReports {
  locationName: string;
  groups: ReportGroup[];
  count: number;
}

export const reportsByPlace = (reports: ReportRow[]): PlaceReports[] => {
  const places = new Map<string, PlaceReports>();
  for (const group of groupReports(reports)) {
    const place = places.get(group.locationName) ?? {
      locationName: group.locationName,
      groups: [],
      count: 0,
    };
    place.groups.push(group);
    place.count += group.reports.length;
    places.set(group.locationName, place);
  }
  return [...places.values()].sort(
    (a, b) => b.count - a.count || a.locationName.localeCompare(b.locationName),
  );
};

export const findReportGroup = (reports: ReportRow[], key: string): ReportGroup | null =>
  groupReports(reports).find((group) => group.key === key) ?? null;

export const peopleLabel = (people: number) => (people === 1 ? '1 person' : `${people} people`);

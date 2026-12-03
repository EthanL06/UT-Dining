import { ALERT_REPORTS_PER_DAY, type DataReportCount } from '@ut-dining/core';

export type PlaceProblemKind = 'layout' | 'unreachable' | 'vendor' | 'new' | 'gone' | 'missing';

export interface PlaceProblem {
  kind: PlaceProblemKind;
  detail: string;
  url?: string;
}

export interface PlaceChange {
  location: string;
  fields: string[];
  detail: string[];
}

export interface PlacesReport {
  checkedAt: string;
  today: string;
  synced: number;
  changes: PlaceChange[];
  problems: PlaceProblem[];
  userReports: DataReportCount[];
  healthy: boolean;
  failed: boolean;
}

const TITLES: Record<PlaceProblemKind, string> = {
  layout: 'Pages the scraper could not read',
  unreachable: 'Pages that failed to load after retries',
  vendor: 'Vendor sites the scraper could not read (hours kept as they are)',
  new: 'New on UT’s sites, not synced yet',
  gone: 'No longer listed by UT',
  missing: 'Synced places missing from the app',
};

const ADVICE: Partial<Record<PlaceProblemKind, string>> = {
  vendor:
    'Check the page by hand. If the vendor stopped posting hours there, remove its line from `apps/scraper/src/places/sources.ts` and set the hours in the dashboard.',
  new: 'Add each one with `pnpm -s admin locations create --file <place.json>` and a line in `apps/scraper/src/places/sources.ts`.',
  gone: 'Check whether the place closed. If it did, remove it from the app and from `apps/scraper/src/places/sources.ts`.',
  missing:
    'The name in `sources.ts` matches no location in the database. Add the location, or fix the name in `sources.ts`.',
};

export const buildPlacesReport = ({
  today,
  synced,
  changes,
  problems,
  userReports = [],
  checkedAt = new Date().toISOString(),
}: {
  today: string;
  synced: number;
  changes: PlaceChange[];
  problems: PlaceProblem[];
  userReports?: DataReportCount[];
  checkedAt?: string;
}): PlacesReport => ({
  checkedAt,
  today,
  synced,
  changes,
  problems,
  userReports,
  healthy:
    problems.length === 0 && !userReports.some((report) => report.count >= ALERT_REPORTS_PER_DAY),
  failed: problems.some((problem) => problem.kind === 'layout' || problem.kind === 'unreachable'),
});

const link = (url?: string) =>
  url ? ` ([page](${url.replaceAll('(', '%28').replaceAll(')', '%29')}))` : '';

const REPORTS_URL = 'https://dashboard.utdining.app/dashboard/reports';

export const formatPlacesReport = (report: PlacesReport, runUrl?: string): string => {
  const lines = [
    report.healthy
      ? `The scraper read UT's restaurant, café, market and food truck pages without problems for the week of ${report.today}.`
      : `The scraper found ${report.problems.length} thing${report.problems.length === 1 ? '' : 's'} to check on UT's restaurant, café, market and food truck pages for the week of ${report.today}.`,
    '',
    `- Places synced: ${report.synced}`,
    `- Places whose hours or payment methods changed this run: ${report.changes.length}`,
  ];
  if (runUrl) lines.push(`- Run: ${runUrl}`);
  for (const kind of Object.keys(TITLES) as PlaceProblemKind[]) {
    const matching = report.problems.filter((problem) => problem.kind === kind);
    if (matching.length === 0) continue;
    lines.push('', `### ${TITLES[kind]}`, '');
    for (const problem of matching.slice(0, 40))
      lines.push(`- ${problem.detail}${link(problem.url)}`);
    if (matching.length > 40) lines.push(`- and ${matching.length - 40} more`);
    const advice = ADVICE[kind];
    if (advice) lines.push('', advice);
  }
  if (report.userReports.length > 0) {
    lines.push('', '### Reported in the app', '');
    for (const entry of report.userReports) lines.push(`- ${entry.line}`);
    lines.push(
      '',
      `Check them on the [Reports page](${REPORTS_URL}), fix what is wrong, then resolve them there.`,
    );
  }
  return lines.join('\n');
};

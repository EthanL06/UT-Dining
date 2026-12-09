export const HOUR_MS = 60 * 60 * 1000;
export const FINAL_HOURS = 48;
export const HALFWAY_HOURS = 24;
export const WATCH_HOURS = 72;
export const MIN_USERS = 50;
export const MIN_ERRORS = 10;
export const FLAG_RATIO = 1.5;
export const APP_NAMESPACE = 'com.ethanl06.ut-dining';
export const POSTHOG_PROJECT = '193923';
export const HEALTH_LABEL = 'release-health';

export type Release =
  | { kind: 'store'; version: string; previous: string | null; releasedAt: string }
  | {
      kind: 'ota';
      source: 'eas' | 'self';
      version: string;
      group: string;
      updateId: string;
      message: string;
      releasedAt: string;
    };

export interface CohortStats {
  users: number;
  errors: number;
  crashes: number;
}

export interface ErrorIssue {
  id: string;
  title: string;
  count: number;
}

export interface Comparison {
  current: CohortStats;
  previous: CohortStats;
  newIssues: ErrorIssue[];
}

export type Verdict =
  | { status: 'healthy'; ratio: number | null }
  | { status: 'flagged'; ratio: number | null }
  | { status: 'too-early' };

export type Checkpoint = 'update' | 'halfway' | 'final';

type Row = unknown[];

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const num = (value: unknown) => {
  const parsed = typeof value === 'string' ? Number(value) : value;
  return typeof parsed === 'number' && Number.isFinite(parsed) ? parsed : 0;
};

const quote = (value: string) => `'${value.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;

export const releaseKey = (release: Release) =>
  release.kind === 'store' ? `store-${release.version}` : `ota-${release.group}`;

export const releaseName = (release: Release) =>
  release.kind === 'store'
    ? `App Store ${release.version}`
    : `OTA update ${release.group.slice(0, 8)} on ${release.version}`;

export const hoursSince = (iso: string, now: number) => (now - Date.parse(iso)) / HOUR_MS;

export const compareVersions = (a: string, b: string) =>
  a.localeCompare(b, 'en', { numeric: true, sensitivity: 'base' });

export const previousVersion = (runtimes: string[], version: string) =>
  runtimes
    .filter((runtime) => compareVersions(runtime, version) < 0)
    .sort((a, b) => compareVersions(b, a))[0] ?? null;

export const storeRelease = (lookup: unknown, runtimes: string[]): Release | null => {
  const results = isRecord(lookup) ? lookup.results : undefined;
  const first = Array.isArray(results) ? results[0] : undefined;
  if (!isRecord(first)) return null;
  const { version, currentVersionReleaseDate } = first;
  if (typeof version !== 'string' || typeof currentVersionReleaseDate !== 'string') return null;
  return {
    kind: 'store',
    version,
    previous: previousVersion(runtimes, version),
    releasedAt: currentVersionReleaseDate,
  };
};

export const otaRelease = (updates: unknown): Release | null => {
  if (!Array.isArray(updates)) return null;
  const ios = updates
    .filter(isRecord)
    .filter((update) => update.platform === 'ios')
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))[0];
  if (!ios) return null;
  const { id, group, runtimeVersion, createdAt, message } = ios;
  if (
    typeof id !== 'string' ||
    typeof group !== 'string' ||
    typeof runtimeVersion !== 'string' ||
    typeof createdAt !== 'string'
  )
    return null;
  return {
    kind: 'ota',
    source: 'eas',
    version: runtimeVersion,
    group,
    updateId: id,
    message: typeof message === 'string' ? (message.split('\n')[0] ?? '') : '',
    releasedAt: createdAt,
  };
};

export const selfHostedRelease = (summary: unknown): Release | null => {
  if (!isRecord(summary)) return null;
  const { kind, id, runtimeVersion, createdAt, message, platform } = summary;
  if (
    kind !== 'update' ||
    platform !== 'ios' ||
    typeof id !== 'string' ||
    typeof runtimeVersion !== 'string' ||
    typeof createdAt !== 'string'
  )
    return null;
  return {
    kind: 'ota',
    source: 'self',
    version: runtimeVersion,
    group: id,
    updateId: id,
    message: typeof message === 'string' ? (message.split('\n')[0] ?? '') : '',
    releasedAt: createdAt,
  };
};

const cohortExpression = (release: Release) =>
  release.kind === 'store'
    ? `if(properties.$app_version = ${quote(release.version)}, 'current', 'previous')`
    : `if(properties.update_id = ${quote(release.updateId)}, 'current', 'previous')`;

const cohortFilter = (release: Release) =>
  release.kind === 'store'
    ? `properties.$app_version in (${[release.version, release.previous ?? release.version].map(quote).join(', ')})`
    : `properties.$app_version = ${quote(release.version)}`;

const baseFilter = (release: Release) =>
  `event = '$exception' and properties.$app_namespace = ${quote(APP_NAMESPACE)} and ${cohortFilter(release)}`;

const hogqlTime = (iso: string) =>
  quote(new Date(iso).toISOString().replace('T', ' ').slice(0, 19));

export const usersQuery = (release: Release) =>
  `select ${cohortExpression(release)} as cohort, count(distinct person_id) as users from events where properties.$app_namespace = ${quote(APP_NAMESPACE)} and ${cohortFilter(release)} and timestamp >= toDateTime(${hogqlTime(release.releasedAt)}) group by cohort`;

export const versionsQuery = () =>
  `select distinct properties.$app_version from events where properties.$app_namespace = ${quote(APP_NAMESPACE)} and timestamp >= now() - interval 30 day and isNotNull(properties.$app_version)`;

export const countsQuery = (release: Release) =>
  `select ${cohortExpression(release)} as cohort, count() as errors, countIf(properties.$exception_level = 'fatal') as crashes from events where ${baseFilter(release)} and timestamp >= toDateTime(${hogqlTime(release.releasedAt)}) group by cohort`;

export const issuesQuery = (release: Release) =>
  `select ${cohortExpression(release)} as cohort, properties.$exception_issue_id as issue, count() as n, any(properties.$exception_types) as types, any(properties.$exception_values) as vals from events where ${baseFilter(release)} and timestamp >= now() - interval 30 day and isNotNull(properties.$exception_issue_id) group by cohort, issue order by n desc limit 500`;

const rows = (body: unknown): Row[] => {
  const results = isRecord(body) ? body.results : undefined;
  return Array.isArray(results) ? results.filter(Array.isArray) : [];
};

export const parseCounts = (body: unknown) => {
  const counts = {
    current: { errors: 0, crashes: 0 },
    previous: { errors: 0, crashes: 0 },
  };
  for (const [cohort, errors, crashes] of rows(body)) {
    if (cohort === 'current' || cohort === 'previous') {
      counts[cohort] = { errors: num(errors), crashes: num(crashes) };
    }
  }
  return counts;
};

export const parseUsers = (body: unknown) => {
  const users = { current: 0, previous: 0 };
  for (const [cohort, count] of rows(body)) {
    if (cohort === 'current' || cohort === 'previous') users[cohort] = num(count);
  }
  return users;
};

export const parseVersions = (body: unknown) =>
  rows(body)
    .map(([version]) => version)
    .filter(
      (version): version is string => typeof version === 'string' && /^\d+(\.\d+)*$/.test(version),
    );

const firstText = (value: unknown): string => {
  if (Array.isArray(value)) return typeof value[0] === 'string' ? value[0] : '';
  if (typeof value !== 'string') return '';
  try {
    return firstText(JSON.parse(value));
  } catch {
    return value;
  }
};

export const issueTitle = (types: unknown, values: unknown) => {
  const type = firstText(types);
  const value = firstText(values).replace(/\s+/g, ' ').trim();
  const title = [type, value].filter(Boolean).join(': ') || 'Unknown error';
  return title.length > 100 ? `${title.slice(0, 99)}…` : title;
};

export const newIssues = (body: unknown, limit = 5): ErrorIssue[] => {
  const seenBefore = new Set<string>();
  const current: ErrorIssue[] = [];
  for (const [cohort, issue, count, types, values] of rows(body)) {
    if (typeof issue !== 'string' || !issue) continue;
    if (cohort === 'previous') seenBefore.add(issue);
    if (cohort === 'current')
      current.push({ id: issue, title: issueTitle(types, values), count: num(count) });
  }
  return current
    .filter((issue) => !seenBefore.has(issue.id))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
};

export const runtimeUsers = (body: unknown) => {
  const insights = [
    'data',
    'app',
    'byId',
    'updateChannelByName',
    'runtimeInsights',
  ].reduce<unknown>((value, key) => (isRecord(value) ? value[key] : undefined), body);
  const groups = new Map<string, number>();
  if (!isRecord(insights)) return { embedded: 0, groups };
  const updates = Array.isArray(insights.updates) ? insights.updates : [];
  for (const update of updates) {
    if (!isRecord(update) || typeof update.group !== 'string') continue;
    const users = isRecord(update.insights) ? num(update.insights.users) : 0;
    groups.set(update.group, (groups.get(update.group) ?? 0) + users);
  }
  return { embedded: num(insights.embedded), groups };
};

export type RuntimeUsers = ReturnType<typeof runtimeUsers>;

const total = (users: RuntimeUsers) =>
  users.embedded + [...users.groups.values()].reduce((sum, value) => sum + value, 0);

export const cohortUsers = (
  release: Release,
  current: RuntimeUsers,
  previous: RuntimeUsers | null,
) => {
  if (release.kind === 'store') {
    return { current: total(current), previous: previous ? total(previous) : 0 };
  }
  const onUpdate = current.groups.get(release.group) ?? 0;
  return { current: onUpdate, previous: total(current) - onUpdate };
};

const rate = (stats: CohortStats) => (stats.users > 0 ? stats.errors / stats.users : 0);

export const verdict = ({ current, previous }: Comparison): Verdict => {
  if (current.users < MIN_USERS) return { status: 'too-early' };
  const now = rate(current);
  const before = rate(previous);
  const ratio = before > 0 ? now / before : null;
  const worse = current.errors >= MIN_ERRORS && (ratio === null ? now > 0 : ratio >= FLAG_RATIO);
  return { status: worse ? 'flagged' : 'healthy', ratio };
};

export const checkpointFor = (hours: number, posted: Set<Checkpoint>): Checkpoint | null => {
  if (posted.has('final')) return null;
  if (hours >= FINAL_HOURS) return 'final';
  if (hours >= HALFWAY_HOURS && !posted.has('halfway')) return 'halfway';
  return 'update';
};

export const marker = (key: string) => `<!-- ${HEALTH_LABEL}:${key} -->`;
export const checkpointMarker = (checkpoint: Checkpoint) =>
  `<!-- ${HEALTH_LABEL}-checkpoint:${checkpoint} -->`;
export const flaggedMarker = `<!-- ${HEALTH_LABEL}-flagged -->`;

export const postedCheckpoints = (comments: string[]) => {
  const posted = new Set<Checkpoint>();
  for (const body of comments) {
    for (const checkpoint of ['update', 'halfway', 'final'] as const) {
      if (body.includes(checkpointMarker(checkpoint))) posted.add(checkpoint);
    }
  }
  return posted;
};

const perHundred = (stats: CohortStats) =>
  stats.users > 0 ? ((stats.errors / stats.users) * 100).toFixed(1) : 'n/a';

const share = (current: number, previous: number) =>
  current + previous > 0 ? `${Math.round((current / (current + previous)) * 100)}%` : 'n/a';

const verdictLine = (result: Verdict, release: Release) => {
  switch (result.status) {
    case 'too-early':
      return `Too early to tell: fewer than ${MIN_USERS} people have ${releaseName(release)} so far.`;
    case 'flagged':
      return result.ratio === null
        ? `Flagged: ${releaseName(release)} has errors where the previous version had none.`
        : `Flagged: ${releaseName(release)} has ${result.ratio.toFixed(1)}× the errors per user of the previous version.`;
    case 'healthy':
      return result.ratio === null
        ? `Healthy: no clear rise in errors per user.`
        : `Healthy: errors per user are ${result.ratio.toFixed(1)}× the previous version.`;
  }
};

const previousLabel = (release: Release) =>
  release.kind === 'store' ? (release.previous ?? 'previous') : 'Other updates and the build';

export const renderReport = (
  release: Release,
  comparison: Comparison,
  result: Verdict,
  hours: number,
  runUrl: string,
) => {
  const { current, previous } = comparison;
  const currentLabel = release.kind === 'store' ? release.version : 'This update';
  const lines = [
    `**${verdictLine(result, release)}**`,
    '',
    `${Math.floor(hours)} hours since release. ${share(current.users, previous.users)} of these users are on the new version.`,
    '',
    '| Version | Users | Errors | Crashes | Errors per 100 users |',
    '| --- | ---: | ---: | ---: | ---: |',
    `| ${currentLabel} | ${current.users} | ${current.errors} | ${current.crashes} | ${perHundred(current)} |`,
    `| ${previousLabel(release)} | ${previous.users} | ${previous.errors} | ${previous.crashes} | ${perHundred(previous)} |`,
  ];
  if (comparison.newIssues.length > 0) {
    lines.push('', 'Errors the previous version never had:', '');
    for (const issue of comparison.newIssues) {
      lines.push(
        `- [${issue.title}](https://us.posthog.com/project/${POSTHOG_PROJECT}/error_tracking/${issue.id}) (${issue.count})`,
      );
    }
  }
  lines.push(
    '',
    `Users come from EAS Insights and errors from PostHog error tracking, both counted since the release. Flagged at ${FLAG_RATIO}× the previous rate with at least ${MIN_USERS} users and ${MIN_ERRORS} errors.`,
    '',
    `- Run: ${runUrl}`,
  );
  return lines.join('\n');
};

export const issueTitleFor = (release: Release, flagged: boolean) =>
  `${flagged ? 'Flagged: ' : ''}Release health: ${releaseName(release)}`;

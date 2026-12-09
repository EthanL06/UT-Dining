#!/usr/bin/env node
import { parseArgs } from 'node:util';
import {
  APP_NAMESPACE,
  type Checkpoint,
  type Comparison,
  checkpointFor,
  checkpointMarker,
  cohortUsers,
  countsQuery,
  flaggedMarker,
  HEALTH_LABEL,
  hoursSince,
  issuesQuery,
  issueTitleFor,
  marker,
  newIssues,
  otaRelease,
  POSTHOG_PROJECT,
  parseCounts,
  parseUsers,
  parseVersions,
  postedCheckpoints,
  type Release,
  releaseKey,
  renderReport,
  runtimeUsers,
  selfHostedRelease,
  storeRelease,
  usersQuery,
  verdict,
  versionsQuery,
  WATCH_HOURS,
} from './health.ts';

const EXPO_PROJECT_ID = '005ee5ea-5ec3-4d96-af00-5d6203694b74';
const CHANNEL = 'production';
const UPDATES_URL = 'https://updates.utdining.app';
const ASSIGNEE = 'EthanL06';

const { values } = parseArgs({
  args: process.argv.slice(2),
  options: {
    'dry-run': { type: 'boolean', default: false },
    now: { type: 'string' },
  },
});

const dryRun = values['dry-run'] ?? false;
const now = values.now ? Date.parse(values.now) : Date.now();
const repo = process.env.GITHUB_REPOSITORY ?? 'EthanL06/UT-Dining';
const runUrl = process.env.GITHUB_RUN_ID
  ? `https://github.com/${repo}/actions/runs/${process.env.GITHUB_RUN_ID}`
  : 'local run';

const say = (line: string) => process.stdout.write(`${line}\n`);

const required = (name: string) => {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
};

const postJson = async (url: string, token: string, body: unknown) => {
  const response = await fetch(url, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  const json: unknown = await response.json().catch(() => null);
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  return json;
};

const expo = (query: string, variables: Record<string, unknown>) =>
  postJson('https://api.expo.dev/graphql', required('EXPO_TOKEN'), { query, variables });

const hogql = (query: string) =>
  postJson(
    `https://us.posthog.com/api/projects/${POSTHOG_PROJECT}/query/`,
    required('POSTHOG_PERSONAL_API_KEY'),
    { query: { kind: 'HogQLQuery', query } },
  );

const github = async (path: string, method = 'GET', body?: unknown) => {
  const response = await fetch(`https://api.github.com/repos/${repo}/${path}`, {
    method,
    headers: {
      accept: 'application/vnd.github+json',
      authorization: `Bearer ${required('GH_TOKEN')}`,
      'x-github-api-version': '2022-11-28',
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`GitHub ${method} ${path} answered ${response.status}`);
  return (await response.json()) as unknown;
};

const SOURCES_QUERY = `query ReleaseHealthSources($appId: String!, $channel: String!) {
  app { byId(appId: $appId) {
    builds(offset: 0, limit: 30, status: FINISHED, filter: { distribution: STORE }) { runtimeVersion }
    updateBranchByName(name: $channel) { updates(offset: 0, limit: 10) { id group platform createdAt runtimeVersion message } }
  } }
}`;

const USERS_QUERY = `query ReleaseHealthUsers($appId: String!, $channel: String!, $runtime: String!, $span: InsightsTimespan!) {
  app { byId(appId: $appId) { updateChannelByName(name: $channel) { runtimeInsights {
    embedded: embeddedUpdateTotalUniqueUsers(runtimeVersion: $runtime, timespan: $span)
    updates: mostPopularUpdates(runtimeVersion: $runtime, timespan: $span) { group insights { users: totalUniqueUsers(timespan: $span) } }
  } } } }
}`;

const dig = (value: unknown, ...path: string[]) =>
  path.reduce<unknown>(
    (current, key) =>
      typeof current === 'object' && current !== null
        ? (current as Record<string, unknown>)[key]
        : undefined,
    value,
  );

const findReleases = async (): Promise<Release[]> => {
  const sources = await expo(SOURCES_QUERY, { appId: EXPO_PROJECT_ID, channel: CHANNEL });
  const builds = dig(sources, 'data', 'app', 'byId', 'builds');
  const runtimes = [
    ...new Set([
      ...(Array.isArray(builds) ? builds : [])
        .map((build) => dig(build, 'runtimeVersion'))
        .filter((runtime): runtime is string => typeof runtime === 'string' && runtime !== ''),
      ...parseVersions(await hogql(versionsQuery())),
    ]),
  ];
  const summaryResponse = await fetch(`${UPDATES_URL}/channels/${CHANNEL}`);
  const summary: unknown = summaryResponse.ok ? await summaryResponse.json() : null;
  const lookupResponse = await fetch(
    `https://itunes.apple.com/lookup?bundleId=${APP_NAMESPACE}&country=us&t=${now}`,
  );
  const lookup: unknown = lookupResponse.ok ? await lookupResponse.json() : null;
  const releases = [
    storeRelease(lookup, runtimes),
    otaRelease(dig(sources, 'data', 'app', 'byId', 'updateBranchByName', 'updates')),
    selfHostedRelease(summary),
  ];
  return releases.filter(
    (release): release is Release =>
      release !== null && hoursSince(release.releasedAt, now) < WATCH_HOURS,
  );
};

const usersFor = async (runtime: string, since: string) =>
  runtimeUsers(
    await expo(USERS_QUERY, {
      appId: EXPO_PROJECT_ID,
      channel: CHANNEL,
      runtime,
      span: { start: new Date(since).toISOString(), end: new Date(now).toISOString() },
    }),
  );

const cohortsFor = async (release: Release) => {
  if (release.kind === 'ota' && release.source === 'eas') {
    return cohortUsers(release, await usersFor(release.version, release.releasedAt), null);
  }
  return parseUsers(await hogql(usersQuery(release)));
};

const compare = async (release: Release): Promise<Comparison> => {
  const [countsBody, issuesBody, users] = await Promise.all([
    hogql(countsQuery(release)),
    hogql(issuesQuery(release)),
    cohortsFor(release),
  ]);
  const counts = parseCounts(countsBody);
  return {
    current: { users: users.current, ...counts.current },
    previous: { users: users.previous, ...counts.previous },
    newIssues: newIssues(issuesBody),
  };
};

interface IssueRef {
  number: number;
  state: string;
  title: string;
}

const findIssue = async (key: string): Promise<IssueRef | null> => {
  const issues = await github(`issues?labels=${HEALTH_LABEL}&state=all&per_page=50`);
  const match = (Array.isArray(issues) ? issues : []).find((issue) =>
    String(dig(issue, 'body') ?? '').includes(marker(key)),
  );
  if (!match) return null;
  return {
    number: Number(dig(match, 'number')),
    state: String(dig(match, 'state')),
    title: String(dig(match, 'title')),
  };
};

const commentsOf = async (issue: number) => {
  const comments = await github(`issues/${issue}/comments?per_page=100`);
  return (Array.isArray(comments) ? comments : []).map((comment) => String(dig(comment, 'body')));
};

const checkpointHeading: Record<Checkpoint, string> = {
  update: 'Check',
  halfway: '24-hour check',
  final: '48-hour check',
};

const report = async (release: Release) => {
  const key = releaseKey(release);
  const hours = hoursSince(release.releasedAt, now);
  const comparison = await compare(release);
  const result = verdict(comparison);
  const body = renderReport(release, comparison, result, hours, runUrl);
  const flagged = result.status === 'flagged';
  say(`\n## ${issueTitleFor(release, flagged)}\n\n${body}`);
  if (dryRun) return;

  await github('labels', 'POST', {
    name: HEALTH_LABEL,
    color: '0e8a16',
    description: 'Error rates after an App Store release or production OTA',
  }).catch(() => undefined);

  const existing = await findIssue(key);
  const issueBody = `${marker(key)}\nWatching ${release.kind === 'store' ? 'App Store' : 'OTA'} release for 48 hours. Latest check:\n\n${body}`;
  const issue =
    existing ??
    ({
      number: Number(
        dig(
          await github('issues', 'POST', {
            title: issueTitleFor(release, flagged),
            body: issueBody,
            labels: [HEALTH_LABEL],
            ...(flagged ? { assignees: [ASSIGNEE] } : {}),
          }),
          'number',
        ),
      ),
      state: 'open',
      title: issueTitleFor(release, flagged),
    } satisfies IssueRef);

  const comments = existing ? await commentsOf(issue.number) : [];
  const checkpoint = checkpointFor(hours, postedCheckpoints(comments));
  if (checkpoint === null) {
    say(`#${issue.number}: 48-hour check already posted`);
    return;
  }
  const wasFlagged =
    issue.title.startsWith('Flagged') || comments.some((c) => c.includes(flaggedMarker));
  const nowFlagged = flagged || wasFlagged;

  await github(`issues/${issue.number}`, 'PATCH', {
    body: issueBody,
    title: issueTitleFor(release, nowFlagged),
    ...(flagged && !wasFlagged ? { assignees: [ASSIGNEE] } : {}),
  });

  const newlyFlagged = flagged && !wasFlagged && existing !== null;
  if (checkpoint !== 'update' || newlyFlagged) {
    const markers = [checkpointMarker(checkpoint), ...(flagged ? [flaggedMarker] : [])].join('\n');
    await github(`issues/${issue.number}/comments`, 'POST', {
      body: `${markers}\n### ${checkpointHeading[checkpoint]}\n\n${body}`,
    });
  }

  if (checkpoint === 'final' && !nowFlagged) {
    await github(`issues/${issue.number}`, 'PATCH', { state: 'closed', state_reason: 'completed' });
    say(`#${issue.number}: all clear, closed`);
  } else {
    say(`#${issue.number}: ${checkpoint} check posted`);
  }
};

const releases = await findReleases();
if (releases.length === 0) say('No App Store release or production OTA in the last 72 hours.');
for (const release of releases) {
  await report(release);
}

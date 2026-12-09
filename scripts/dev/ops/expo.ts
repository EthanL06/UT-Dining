import { env } from './github.ts';

export const EXPO_PROJECT_ID = '005ee5ea-5ec3-4d96-af00-5d6203694b74';
export const EXPO_ACCOUNT_URL = 'https://expo.dev/accounts/ethanl06/projects/ut-dining';

export type BuildStatus =
  | 'NEW'
  | 'IN_QUEUE'
  | 'IN_PROGRESS'
  | 'PENDING_CANCEL'
  | 'FINISHED'
  | 'ERRORED'
  | 'CANCELED';

export interface Build {
  id: string;
  status: BuildStatus;
  message: string | null;
  buildProfile: string | null;
  gitCommitHash: string | null;
  createdAt: string;
  completedAt: string | null;
  runtimeVersion: string | null;
  appBuildVersion: string | null;
  error: { message: string } | null;
}

export interface Update {
  id: string;
  url: string;
  gitCommitHash: string | null;
  createdAt: string;
  runtimeVersion: string;
  message: string | null;
}

export const DEV_UPDATES_URL = 'https://updates-dev.utdining.app';

export const RUNNING_BUILD: ReadonlySet<BuildStatus> = new Set([
  'NEW',
  'IN_QUEUE',
  'IN_PROGRESS',
  'PENDING_CANCEL',
]);

export const buildUrl = (id: string) => `${EXPO_ACCOUNT_URL}/builds/${id}`;
export const buildPr = (build: Build): number | null => {
  const match = /PR #(\d+)/.exec(build.message ?? '');
  return match ? Number(match[1]) : null;
};

const query = async <T>(text: string, variables: Record<string, unknown>): Promise<T> => {
  const token = env('EXPO_TOKEN');
  if (!token) throw new Error('EXPO_TOKEN is not set');
  const response = await fetch('https://api.expo.dev/graphql', {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ query: text, variables }),
  });
  const json = (await response.json()) as { data?: T; errors?: { message: string }[] };
  if (!response.ok || json.errors || !json.data)
    throw new Error(
      `Expo API: ${json.errors?.map((e) => e.message).join('; ') ?? `HTTP ${response.status}`}`,
    );
  return json.data;
};

export const fetchBuilds = async (buildLimit = 15): Promise<Build[]> => {
  const text = `query($id: String!, $limit: Int!) { app { byId(appId: $id) {
    builds(offset: 0, limit: $limit) {
      id status message buildProfile gitCommitHash createdAt completedAt runtimeVersion appBuildVersion error { message }
    }
  } } }`;
  const data = await query<{ app: { byId: { builds: Build[] } } }>(text, {
    id: EXPO_PROJECT_ID,
    limit: buildLimit,
  });
  return data.app.byId.builds;
};

interface ChannelSummary {
  kind: string;
  id: string | null;
  createdAt: string;
  runtimeVersion: string;
  message: string;
  gitCommit: string | null;
}

export const fetchChannelUpdate = async (channel: string): Promise<Update | null> => {
  const url = `${DEV_UPDATES_URL}/channels/${encodeURIComponent(channel)}`;
  const response = await fetch(url);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`update server: HTTP ${response.status} for ${channel}`);
  const summary = (await response.json()) as ChannelSummary;
  return {
    id: summary.id ?? summary.kind,
    url,
    gitCommitHash: summary.gitCommit,
    createdAt: summary.createdAt,
    runtimeVersion: summary.runtimeVersion,
    message: summary.message || null,
  };
};

export const fetchChannelUpdates = async (channels: string[]) => {
  const entries = await Promise.all(
    channels.map(async (channel) => [channel, await fetchChannelUpdate(channel)] as const),
  );
  return new Map<string, Update | null>(entries);
};

const EXPO_GRAPHQL_URL = 'https://api.expo.dev/graphql';
const DEFAULT_TIMEOUT_MS = 10_000;
const DEV_BUNDLE = 'com.ethanl06.ut-dining.dev';
const ACTIVE_BUILD_STATUSES = new Set(['FINISHED', 'IN_PROGRESS', 'IN_QUEUE', 'NEW']);

const ENV_VARS_QUERY = `
  query PreviewEnvVars($appId: String!, $environment: EnvironmentVariableEnvironment) {
    app {
      byId(appId: $appId) {
        id
        environmentVariablesIncludingSensitive(environment: $environment) {
          name
          value
        }
      }
    }
  }
`;

const BUILDS_QUERY = `
  query PreviewBuilds($appId: String!, $limit: Int!, $filter: BuildFilter) {
    app {
      byId(appId: $appId) {
        id
        builds(offset: 0, limit: $limit, filter: $filter) {
          id
          status
          distribution
          appIdentifier
        }
      }
    }
  }
`;

const postGraphql = async ({
  token,
  query,
  variables,
  fetcher = fetch,
  timeoutMs = DEFAULT_TIMEOUT_MS,
}) => {
  const response = await fetcher(EXPO_GRAPHQL_URL, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) {
    return { ok: false, error: `Expo GraphQL HTTP ${response.status}` };
  }
  const payload = await response.json();
  if (Array.isArray(payload?.errors) && payload.errors.length > 0) {
    const firstMessage = payload.errors[0]?.message ?? 'unknown GraphQL error';
    return { ok: false, error: `Expo GraphQL error: ${firstMessage}` };
  }
  if (!payload?.data) {
    return { ok: false, error: 'Expo GraphQL returned empty data' };
  }
  return { ok: true, data: payload.data };
};

export const selectMatchingBuild = (builds, bundle = DEV_BUNDLE) => {
  if (!Array.isArray(builds)) return null;
  const active = builds.filter(
    (item) =>
      item &&
      typeof item.id === 'string' &&
      item.distribution === 'INTERNAL' &&
      (item.appIdentifier ?? bundle) === bundle &&
      ACTIVE_BUILD_STATUSES.has(item.status),
  );
  const finished = active.find((item) => item.status === 'FINISHED');
  return finished ?? active[0] ?? null;
};

export const fetchPreviewEnv = async ({
  token,
  projectId,
  environment = 'preview',
  fetcher = fetch,
  timeoutMs = DEFAULT_TIMEOUT_MS,
}) => {
  if (!token || !projectId) {
    return { ok: false, error: 'missing token or projectId' };
  }
  try {
    const result = await postGraphql({
      token,
      query: ENV_VARS_QUERY,
      variables: { appId: projectId, environment },
      fetcher,
      timeoutMs,
    });
    if (!result.ok) return result;
    const rows = result.data?.app?.byId?.environmentVariablesIncludingSensitive;
    if (!Array.isArray(rows)) {
      return {
        ok: false,
        error: 'Expo GraphQL returned no environmentVariablesIncludingSensitive',
      };
    }
    const env = {};
    for (const row of rows) {
      if (
        row &&
        typeof row.name === 'string' &&
        typeof row.value === 'string' &&
        row.value.length > 0
      ) {
        env[row.name] = row.value;
      }
    }
    return { ok: true, env };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
};

export const findPreviewBuild = async ({
  token,
  projectId,
  fingerprint,
  bundle = DEV_BUNDLE,
  limit = 20,
  fetcher = fetch,
  timeoutMs = DEFAULT_TIMEOUT_MS,
}) => {
  if (!token || !projectId || !fingerprint) {
    return { ok: false, error: 'missing token, projectId, or fingerprint' };
  }
  try {
    const result = await postGraphql({
      token,
      query: BUILDS_QUERY,
      variables: {
        appId: projectId,
        limit,
        filter: {
          platform: 'IOS',
          fingerprintHash: fingerprint,
        },
      },
      fetcher,
      timeoutMs,
    });
    if (!result.ok) return result;
    const builds = result.data?.app?.byId?.builds;
    if (!Array.isArray(builds)) {
      return { ok: false, error: 'Expo GraphQL returned no builds list' };
    }
    return { ok: true, build: selectMatchingBuild(builds, bundle) };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
};

import assert from 'node:assert/strict';
import test from 'node:test';
import { fetchPreviewEnv, findPreviewBuild, selectMatchingBuild } from './eas-graphql.mjs';

const jsonResponse = (body, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => body,
});

test('selectMatchingBuild prefers FINISHED internal dev builds and ignores store/errored builds', () => {
  const result = selectMatchingBuild([
    {
      id: 'store-1',
      status: 'FINISHED',
      distribution: 'STORE',
      appIdentifier: 'com.ethanl06.ut-dining',
    },
    {
      id: 'err-1',
      status: 'ERRORED',
      distribution: 'INTERNAL',
      appIdentifier: 'com.ethanl06.ut-dining.dev',
    },
    {
      id: 'prog-1',
      status: 'IN_PROGRESS',
      distribution: 'INTERNAL',
      appIdentifier: 'com.ethanl06.ut-dining.dev',
    },
    {
      id: 'fin-1',
      status: 'FINISHED',
      distribution: 'INTERNAL',
      appIdentifier: null,
    },
  ]);
  assert.deepEqual(result, {
    id: 'fin-1',
    status: 'FINISHED',
    distribution: 'INTERNAL',
    appIdentifier: null,
  });

  const inFlight = selectMatchingBuild([
    { id: 'err-1', status: 'ERRORED', distribution: 'INTERNAL', appIdentifier: null },
    { id: 'q-1', status: 'IN_QUEUE', distribution: 'INTERNAL', appIdentifier: null },
  ]);
  assert.equal(inFlight?.id, 'q-1');

  assert.equal(
    selectMatchingBuild([
      { id: 'c-1', status: 'CANCELED', distribution: 'INTERNAL', appIdentifier: null },
    ]),
    null,
  );
});

test('fetchPreviewEnv extracts non-empty env vars and passes Bearer token', async () => {
  let seenAuth = '';
  let seenVars = null;
  const res = await fetchPreviewEnv({
    token: 'tok-123',
    projectId: 'proj-1',
    environment: 'preview',
    fetcher: async (_url, init) => {
      seenAuth = init.headers.authorization;
      seenVars = JSON.parse(init.body).variables;
      return jsonResponse({
        data: {
          app: {
            byId: {
              id: 'proj-1',
              environmentVariablesIncludingSensitive: [
                { name: 'EXPO_PUBLIC_SUPABASE_URL', value: 'https://dev.supabase.co' },
                { name: 'SECRET_EMPTY', value: null },
                { name: 'EXPO_PUBLIC_POSTHOG_API_KEY', value: 'phc_abc' },
              ],
            },
          },
        },
      });
    },
  });
  assert.equal(seenAuth, 'Bearer tok-123');
  assert.deepEqual(seenVars, { appId: 'proj-1', environment: 'preview' });
  assert.deepEqual(res, {
    ok: true,
    env: {
      EXPO_PUBLIC_SUPABASE_URL: 'https://dev.supabase.co',
      EXPO_PUBLIC_POSTHOG_API_KEY: 'phc_abc',
    },
  });
});

test('fetchPreviewEnv returns ok=false on HTTP, GraphQL, or network errors for safe CLI fallback', async () => {
  const httpErr = await fetchPreviewEnv({
    token: 't',
    projectId: 'p',
    fetcher: async () => jsonResponse({}, 500),
  });
  assert.equal(httpErr.ok, false);

  const gqlErr = await fetchPreviewEnv({
    token: 't',
    projectId: 'p',
    fetcher: async () => jsonResponse({ errors: [{ message: 'schema changed' }] }),
  });
  assert.equal(gqlErr.ok, false);

  const netErr = await fetchPreviewEnv({
    token: 't',
    projectId: 'p',
    fetcher: async () => {
      throw new Error('timeout');
    },
  });
  assert.equal(netErr.ok, false);
});

test('findPreviewBuild filters iOS builds by fingerprint and matches both EAS and GitHub-uploaded internal builds', async () => {
  let seenVars = null;
  const res = await findPreviewBuild({
    token: 'tok',
    projectId: 'proj-1',
    fingerprint: 'fp-abc',
    fetcher: async (_url, init) => {
      seenVars = JSON.parse(init.body).variables;
      return jsonResponse({
        data: {
          app: {
            byId: {
              id: 'proj-1',
              builds: [
                { id: 'b-1', status: 'IN_PROGRESS', distribution: 'INTERNAL', appIdentifier: null },
                {
                  id: 'b-2',
                  status: 'FINISHED',
                  distribution: 'INTERNAL',
                  appIdentifier: 'com.ethanl06.ut-dining.dev',
                },
              ],
            },
          },
        },
      });
    },
  });
  assert.deepEqual(seenVars, {
    appId: 'proj-1',
    limit: 20,
    filter: { platform: 'IOS', fingerprintHash: 'fp-abc' },
  });
  assert.equal(res.ok, true);
  assert.equal(res.build?.id, 'b-2');
});

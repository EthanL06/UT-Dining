import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { maskCommands, missingAppEnvVars } from './ios-app-env.mjs';
import {
  fetchEasBuildContext,
  graphqlRequest,
  incrementRemoteBuildNumber,
} from './ios-eas-creds.mjs';
import { mergeEntitlements, parseProvisioningProfilePlistXml } from './ios-entitlements.mjs';

const SCRIPT_PATH = fileURLToPath(new URL('./ios-eas-creds.mjs', import.meta.url));

const jsonResponse = (body, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => body,
  text: async () => JSON.stringify(body),
});

describe('graphqlRequest', () => {
  it('sends Bearer authorization and retries transient 5xx responses', async () => {
    let calls = 0;
    let seenAuth = '';
    const fetchImpl = async (_url, opts) => {
      calls += 1;
      seenAuth = opts.headers.Authorization;
      if (calls === 1) {
        return jsonResponse({ error: 'gateway' }, 502);
      }
      return jsonResponse({ data: { ok: true } });
    };

    const data = await graphqlRequest({
      token: 'secret-token',
      query: 'query { ok }',
      fetchImpl,
      retryDelayMs: 1,
    });
    assert.deepEqual(data, { ok: true });
    assert.equal(calls, 2);
    assert.equal(seenAuth, 'Bearer secret-token');
  });

  it('fails immediately on non-transient GraphQL errors', async () => {
    let calls = 0;
    const fetchImpl = async () => {
      calls += 1;
      return jsonResponse({ errors: [{ message: 'Invalid token' }] });
    };
    await assert.rejects(
      () =>
        graphqlRequest({
          token: 'bad-token',
          query: 'query { ok }',
          fetchImpl,
          retryDelayMs: 1,
        }),
      /Invalid token/,
    );
    assert.equal(calls, 1);
  });
});

describe('fetchEasBuildContext', () => {
  it('fetches AD_HOC credentials and EAS env vars for preview', async () => {
    const seenDistributionTypes = [];
    const fetchImpl = async (_url, opts) => {
      const { query, variables } = JSON.parse(opts.body);
      if (query.includes('EnvironmentVariablesIncludingSensitiveByAppId')) {
        assert.equal(variables.environment, 'preview');
        return jsonResponse({
          data: {
            app: {
              byId: {
                id: variables.appId,
                environmentVariablesIncludingSensitive: [
                  {
                    name: 'EXPO_PUBLIC_SUPABASE_URL',
                    value: 'https://dev.supabase.co',
                    visibility: 'PUBLIC',
                  },
                  {
                    name: 'EXPO_PUBLIC_SUPABASE_PROXY_URL',
                    value: 'https://proxy.example.com',
                    visibility: 'SENSITIVE',
                  },
                  { name: 'EMPTY_VAR', value: '', visibility: 'SECRET' },
                ],
              },
            },
          },
        });
      }
      if (query.includes('AppleAppIdentifierByBundleIdQuery')) {
        return jsonResponse({
          data: {
            account: {
              byName: {
                id: 'acc-1',
                appleAppIdentifiers: [
                  {
                    id: `id-${variables.bundleIdentifier}`,
                    bundleIdentifier: variables.bundleIdentifier,
                  },
                ],
              },
            },
          },
        });
      }
      if (query.includes('IosAppBuildCredentialsByAppleAppIdentifierAndDistributionQuery')) {
        seenDistributionTypes.push(variables.iosDistributionType);
        return jsonResponse({
          data: {
            app: {
              byFullName: {
                id: 'app-1',
                iosAppCredentials: [
                  {
                    id: 'cred-1',
                    iosAppBuildCredentialsList: [
                      {
                        id: 'build-cred-1',
                        iosDistributionType: variables.iosDistributionType,
                        distributionCertificate: {
                          id: 'cert-1',
                          certificateP12: Buffer.from('p12-bytes').toString('base64'),
                          certificatePassword: 'pw',
                          serialNumber: 'ABC123',
                        },
                        provisioningProfile: {
                          id: `prof-${variables.appleAppIdentifierId}`,
                          developerPortalIdentifier: 'PORTAL-1',
                          provisioningProfile: Buffer.from(
                            `profile-${variables.appleAppIdentifierId}`,
                          ).toString('base64'),
                          expiration: '2027-01-01T00:00:00Z',
                          status: 'ACTIVE',
                        },
                      },
                    ],
                  },
                ],
              },
            },
          },
        });
      }
      throw new Error(`Unexpected query: ${query}`);
    };

    const ctx = await fetchEasBuildContext({
      token: 'tok',
      owner: 'ethanl06',
      slug: 'ut-dining',
      projectId: 'proj-1',
      profile: 'preview',
      mainBundleId: 'com.ethanl06.ut-dining.dev',
      widgetBundleId: 'com.ethanl06.ut-dining.dev.widgets',
      fetchImpl,
    });

    assert.deepEqual(ctx.envVars, {
      EXPO_PUBLIC_SUPABASE_URL: 'https://dev.supabase.co',
      EXPO_PUBLIC_SUPABASE_PROXY_URL: 'https://proxy.example.com',
    });
    assert.deepEqual(ctx.secretValues, ['https://proxy.example.com']);
    assert.deepEqual(seenDistributionTypes, ['AD_HOC', 'AD_HOC']);
    assert.equal(ctx.certificate.password, 'pw');
    assert.equal(
      Buffer.from(ctx.profiles.main.base64, 'base64').toString('utf8'),
      'profile-id-com.ethanl06.ut-dining.dev',
    );
    assert.equal(
      Buffer.from(ctx.profiles.widgets.base64, 'base64').toString('utf8'),
      'profile-id-com.ethanl06.ut-dining.dev.widgets',
    );
  });
});

describe('app env checks', () => {
  it('names every required app setting that is missing or empty', () => {
    assert.deepEqual(
      missingAppEnvVars({
        EXPO_PUBLIC_SUPABASE_URL: 'https://x.supabase.co',
        EXPO_PUBLIC_POSTHOG_API_KEY: '',
      }),
      ['EXPO_PUBLIC_SUPABASE_ANON_KEY', 'EXPO_PUBLIC_POSTHOG_API_KEY'],
    );
    assert.deepEqual(
      missingAppEnvVars({
        EXPO_PUBLIC_SUPABASE_URL: 'u',
        EXPO_PUBLIC_SUPABASE_ANON_KEY: 'a',
        EXPO_PUBLIC_POSTHOG_API_KEY: 'p',
      }),
      [],
    );
  });

  it('masks every non-empty line of each secret value', () => {
    assert.equal(
      maskCommands(['one', 'two\nthree\r\n', '', '  ']),
      '::add-mask::one\n::add-mask::two\n::add-mask::three\n',
    );
  });
});

describe('incrementRemoteBuildNumber', () => {
  it('increments latest buildVersion and creates a new AppVersion', async () => {
    let createdInput = null;
    const fetchImpl = async (_url, opts) => {
      const { query, variables } = JSON.parse(opts.body);
      if (query.includes('LatestAppVersion')) {
        return jsonResponse({
          data: {
            app: {
              byId: {
                id: 'proj-1',
                latestAppVersionByPlatformAndApplicationIdentifier: {
                  id: 'ver-73',
                  storeVersion: '2.2.0',
                  buildVersion: '73',
                },
              },
            },
          },
        });
      }
      if (query.includes('CreateAppVersionMutation')) {
        createdInput = variables.appVersionInput;
        return jsonResponse({ data: { appVersion: { createAppVersion: { id: 'ver-74' } } } });
      }
      throw new Error(`Unexpected query: ${query}`);
    };

    const res = await incrementRemoteBuildNumber({
      token: 'tok',
      projectId: 'proj-1',
      bundleId: 'com.ethanl06.ut-dining.dev',
      storeVersion: '2.2.0',
      runtimeVersion: 'abc123',
      fetchImpl,
    });

    assert.deepEqual(res, { previousBuildNumber: '73', buildNumber: '74' });
    assert.deepEqual(createdInput, {
      appId: 'proj-1',
      platform: 'IOS',
      applicationIdentifier: 'com.ethanl06.ut-dining.dev',
      storeVersion: '2.2.0',
      buildVersion: '74',
      runtimeVersion: 'abc123',
    });
  });
});

describe('mergeEntitlements', () => {
  it('keeps target entitlements, applies signing keys, and ignores profile wildcards', () => {
    const mergedMain = mergeEntitlements(
      {
        'aps-environment': 'development',
        'com.apple.developer.associated-domains': ['applinks:utdining.app'],
        'com.apple.security.application-groups': ['group.com.ethanl06.ut-dining.dev'],
      },
      {
        'application-identifier': 'WFS5SA7MSF.com.ethanl06.ut-dining.dev',
        'com.apple.developer.team-identifier': 'WFS5SA7MSF',
        'get-task-allow': false,
        'aps-environment': 'production',
        'com.apple.developer.associated-domains': '*',
        'keychain-access-groups': ['WFS5SA7MSF.*'],
      },
    );

    assert.deepEqual(mergedMain, {
      'aps-environment': 'production',
      'com.apple.developer.associated-domains': ['applinks:utdining.app'],
      'com.apple.security.application-groups': ['group.com.ethanl06.ut-dining.dev'],
      'application-identifier': 'WFS5SA7MSF.com.ethanl06.ut-dining.dev',
      'com.apple.developer.team-identifier': 'WFS5SA7MSF',
      'get-task-allow': false,
    });

    const mergedWidget = mergeEntitlements(
      {
        'com.apple.security.application-groups': ['group.com.ethanl06.ut-dining'],
      },
      {
        'application-identifier': 'WFS5SA7MSF.com.ethanl06.ut-dining.widgets',
        'com.apple.developer.team-identifier': 'WFS5SA7MSF',
        'get-task-allow': false,
        'beta-reports-active': true,
        'aps-environment': 'production',
      },
    );

    assert.deepEqual(mergedWidget, {
      'com.apple.security.application-groups': ['group.com.ethanl06.ut-dining'],
      'application-identifier': 'WFS5SA7MSF.com.ethanl06.ut-dining.widgets',
      'com.apple.developer.team-identifier': 'WFS5SA7MSF',
      'get-task-allow': false,
      'beta-reports-active': true,
    });
  });

  it('writes a valid XML plist via merge-entitlements CLI on macOS', (t) => {
    if (process.platform !== 'darwin') {
      t.skip('plutil is macOS-only');
      return;
    }
    const dir = mkdtempSync(join(tmpdir(), 'ios-ent-'));
    try {
      const targetPlist = join(dir, 'main.entitlements');
      const profilesJson = join(dir, 'profiles.json');
      const outPlist = join(dir, 'out.plist');
      writeFileSync(
        targetPlist,
        `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>aps-environment</key><string>development</string>
  <key>com.apple.security.application-groups</key><array><string>group.com.ethanl06.ut-dining.dev</string></array>
</dict></plist>`,
      );
      writeFileSync(
        profilesJson,
        JSON.stringify({
          main: {
            entitlements: {
              'application-identifier': 'WFS5SA7MSF.com.ethanl06.ut-dining.dev',
              'com.apple.developer.team-identifier': 'WFS5SA7MSF',
              'get-task-allow': false,
              'aps-environment': 'production',
            },
          },
        }),
      );
      execFileSync(process.execPath, [
        SCRIPT_PATH,
        'merge-entitlements',
        '--target',
        targetPlist,
        '--profile-json',
        profilesJson,
        '--role',
        'main',
        '--out',
        outPlist,
      ]);
      const roundTripped = JSON.parse(
        execFileSync('plutil', ['-convert', 'json', '-o', '-', outPlist], { encoding: 'utf8' }),
      );
      assert.equal(roundTripped['application-identifier'], 'WFS5SA7MSF.com.ethanl06.ut-dining.dev');
      assert.equal(roundTripped['aps-environment'], 'production');
      assert.equal(roundTripped['get-task-allow'], false);
      assert.deepEqual(roundTripped['com.apple.security.application-groups'], [
        'group.com.ethanl06.ut-dining.dev',
      ]);
      assert.match(readFileSync(outPlist, 'utf8'), /<plist version="1.0">/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('parses provisioning profile XML containing date and data fields on macOS', (t) => {
    if (process.platform !== 'darwin') {
      t.skip('plutil is macOS-only');
      return;
    }
    const sampleXml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>CreationDate</key><date>2026-01-01T00:00:00Z</date>
  <key>DeveloperCertificates</key><array><data>AQIDBA==</data></array>
  <key>Name</key><string>*[expo] com.ethanl06.ut-dining.dev AdHoc</string>
  <key>TeamIdentifier</key><array><string>WFS5SA7MSF</string></array>
  <key>UUID</key><string>290776fe-a87d-460c-9196-5970c401a146</string>
  <key>Entitlements</key><dict>
    <key>application-identifier</key><string>WFS5SA7MSF.com.ethanl06.ut-dining.dev</string>
    <key>com.apple.developer.team-identifier</key><string>WFS5SA7MSF</string>
    <key>get-task-allow</key><false/>
    <key>aps-environment</key><string>production</string>
  </dict>
</dict></plist>`;
    const decoded = parseProvisioningProfilePlistXml(sampleXml);
    assert.equal(decoded.uuid, '290776fe-a87d-460c-9196-5970c401a146');
    assert.equal(decoded.teamId, 'WFS5SA7MSF');
    assert.equal(decoded.name, '*[expo] com.ethanl06.ut-dining.dev AdHoc');
    assert.equal(
      decoded.entitlements['application-identifier'],
      'WFS5SA7MSF.com.ethanl06.ut-dining.dev',
    );
    assert.equal(decoded.entitlements['get-task-allow'], false);
  });
});

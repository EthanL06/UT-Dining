import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { maskCommands, missingAppEnvVars } from './ios-app-env.mjs';
import { decodeProvisioningProfile, mergeEntitlementsFiles } from './ios-entitlements.mjs';

const EXPO_GRAPHQL_URL = 'https://api.expo.dev/graphql';
const MAX_ATTEMPTS = 3;

const readEnv = (key) => process.env[key];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const isTransientError = (errors) =>
  Array.isArray(errors) && errors.some((err) => err?.extensions?.isTransient === true);

export const graphqlRequest = async ({
  token,
  query,
  variables = {},
  fetchImpl = fetch,
  endpoint = EXPO_GRAPHQL_URL,
  retryDelayMs = 1500,
}) => {
  if (!token) {
    throw new Error('EXPO_TOKEN is required for Expo GraphQL requests.');
  }
  let lastError;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    try {
      const response = await fetchImpl(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ query, variables }),
      });
      if (!response.ok) {
        const text = await response.text().catch(() => '');
        const err = new Error(`Expo GraphQL HTTP ${response.status}: ${text.slice(0, 300)}`);
        if (response.status >= 500 && attempt < MAX_ATTEMPTS) {
          lastError = err;
          await sleep(retryDelayMs * attempt);
          continue;
        }
        throw err;
      }
      const payload = await response.json();
      if (Array.isArray(payload?.errors) && payload.errors.length > 0) {
        const msg = payload.errors.map((e) => e?.message ?? String(e)).join('; ');
        const err = new Error(`Expo GraphQL error: ${msg}`);
        if (isTransientError(payload.errors) && attempt < MAX_ATTEMPTS) {
          lastError = err;
          await sleep(retryDelayMs * attempt);
          continue;
        }
        throw err;
      }
      if (!payload?.data) {
        throw new Error('Expo GraphQL returned empty data.');
      }
      return payload.data;
    } catch (err) {
      lastError = err;
      if (attempt < MAX_ATTEMPTS && err instanceof TypeError) {
        await sleep(retryDelayMs * attempt);
        continue;
      }
      if (attempt >= MAX_ATTEMPTS) break;
      if (err instanceof Error && !err.message.startsWith('Expo GraphQL')) {
        await sleep(retryDelayMs * attempt);
        continue;
      }
      throw err;
    }
  }
  throw lastError ?? new Error('Expo GraphQL request failed.');
};

const ENV_VARS_QUERY = `
  query EnvironmentVariablesIncludingSensitiveByAppId(
    $appId: String!
    $environment: EnvironmentVariableEnvironment
  ) {
    app {
      byId(appId: $appId) {
        id
        environmentVariablesIncludingSensitive(environment: $environment) {
          id
          name
          value
          visibility
        }
      }
    }
  }
`;

const APP_IDENTIFIER_QUERY = `
  query AppleAppIdentifierByBundleIdQuery(
    $accountName: String!
    $bundleIdentifier: String!
  ) {
    account {
      byName(accountName: $accountName) {
        id
        appleAppIdentifiers(bundleIdentifier: $bundleIdentifier) {
          id
          bundleIdentifier
        }
      }
    }
  }
`;

const BUILD_CREDENTIALS_QUERY = `
  query IosAppBuildCredentialsByAppleAppIdentifierAndDistributionQuery(
    $projectFullName: String!
    $appleAppIdentifierId: String!
    $iosDistributionType: IosDistributionType!
  ) {
    app {
      byFullName(fullName: $projectFullName) {
        id
        iosAppCredentials(filter: { appleAppIdentifierId: $appleAppIdentifierId }) {
          id
          iosAppBuildCredentialsList(filter: { iosDistributionType: $iosDistributionType }) {
            id
            iosDistributionType
            distributionCertificate {
              id
              certificateP12
              certificatePassword
              serialNumber
            }
            provisioningProfile {
              id
              developerPortalIdentifier
              provisioningProfile
              expiration
              status
            }
          }
        }
      }
    }
  }
`;

const LATEST_APP_VERSION_QUERY = `
  query LatestAppVersion($appId: String!, $platform: AppPlatform!, $applicationIdentifier: String!) {
    app {
      byId(appId: $appId) {
        id
        latestAppVersionByPlatformAndApplicationIdentifier(
          platform: $platform
          applicationIdentifier: $applicationIdentifier
        ) {
          id
          storeVersion
          buildVersion
        }
      }
    }
  }
`;

const CREATE_APP_VERSION_MUTATION = `
  mutation CreateAppVersionMutation($appVersionInput: AppVersionInput!) {
    appVersion {
      createAppVersion(appVersionInput: $appVersionInput) {
        id
      }
    }
  }
`;

const lookupAppIdentifierId = async ({ token, accountName, bundleIdentifier, fetchImpl }) => {
  const data = await graphqlRequest({
    token,
    query: APP_IDENTIFIER_QUERY,
    variables: { accountName, bundleIdentifier },
    fetchImpl,
  });
  const match = data.account?.byName?.appleAppIdentifiers?.find(
    (item) => item.bundleIdentifier === bundleIdentifier,
  );
  if (!match?.id) {
    throw new Error(`No Apple App Identifier found on EAS for ${bundleIdentifier}.`);
  }
  return match.id;
};

const lookupBuildCredentials = async ({
  token,
  projectFullName,
  appleAppIdentifierId,
  iosDistributionType,
  bundleIdentifier,
  fetchImpl,
}) => {
  const data = await graphqlRequest({
    token,
    query: BUILD_CREDENTIALS_QUERY,
    variables: { projectFullName, appleAppIdentifierId, iosDistributionType },
    fetchImpl,
  });
  const creds = data.app?.byFullName?.iosAppCredentials?.[0]?.iosAppBuildCredentialsList?.[0];
  if (!creds?.distributionCertificate?.certificateP12) {
    throw new Error(
      `Missing iOS distribution certificate on EAS for ${bundleIdentifier} (${iosDistributionType}).`,
    );
  }
  if (!creds?.provisioningProfile?.provisioningProfile) {
    throw new Error(
      `Missing iOS provisioning profile on EAS for ${bundleIdentifier} (${iosDistributionType}).`,
    );
  }
  return creds;
};

export const fetchEasBuildContext = async ({
  token,
  owner,
  slug,
  projectId,
  profile,
  mainBundleId,
  widgetBundleId,
  fetchImpl = fetch,
}) => {
  const iosDistributionType = profile === 'preview' ? 'AD_HOC' : 'APP_STORE';
  const projectFullName = `@${owner}/${slug}`;

  const [envData, mainIdentifierId, widgetIdentifierId] = await Promise.all([
    graphqlRequest({
      token,
      query: ENV_VARS_QUERY,
      variables: { appId: projectId, environment: profile },
      fetchImpl,
    }),
    lookupAppIdentifierId({ token, accountName: owner, bundleIdentifier: mainBundleId, fetchImpl }),
    widgetBundleId
      ? lookupAppIdentifierId({
          token,
          accountName: owner,
          bundleIdentifier: widgetBundleId,
          fetchImpl,
        })
      : Promise.resolve(null),
  ]);

  const rawEnvVars = envData.app?.byId?.environmentVariablesIncludingSensitive ?? [];
  const envVars = Object.fromEntries(
    rawEnvVars
      .filter((item) => item?.name && typeof item?.value === 'string' && item.value.length > 0)
      .map((item) => [item.name, item.value]),
  );
  const secretValues = rawEnvVars
    .filter(
      (item) =>
        item?.visibility &&
        item.visibility !== 'PUBLIC' &&
        typeof item?.value === 'string' &&
        item.value.length > 0,
    )
    .map((item) => item.value);

  const [mainCreds, widgetCreds] = await Promise.all([
    lookupBuildCredentials({
      token,
      projectFullName,
      appleAppIdentifierId: mainIdentifierId,
      iosDistributionType,
      bundleIdentifier: mainBundleId,
      fetchImpl,
    }),
    widgetIdentifierId
      ? lookupBuildCredentials({
          token,
          projectFullName,
          appleAppIdentifierId: widgetIdentifierId,
          iosDistributionType,
          bundleIdentifier: widgetBundleId,
          fetchImpl,
        })
      : Promise.resolve(null),
  ]);

  return {
    envVars,
    secretValues,
    certificate: {
      p12Base64: mainCreds.distributionCertificate.certificateP12,
      password: mainCreds.distributionCertificate.certificatePassword ?? '',
      serialNumber: mainCreds.distributionCertificate.serialNumber ?? '',
    },
    profiles: {
      main: {
        bundleIdentifier: mainBundleId,
        base64: mainCreds.provisioningProfile.provisioningProfile,
        developerPortalIdentifier: mainCreds.provisioningProfile.developerPortalIdentifier ?? '',
        expiration: mainCreds.provisioningProfile.expiration ?? '',
        status: mainCreds.provisioningProfile.status ?? '',
      },
      widgets: widgetCreds
        ? {
            bundleIdentifier: widgetBundleId,
            base64: widgetCreds.provisioningProfile.provisioningProfile,
            developerPortalIdentifier:
              widgetCreds.provisioningProfile.developerPortalIdentifier ?? '',
            expiration: widgetCreds.provisioningProfile.expiration ?? '',
            status: widgetCreds.provisioningProfile.status ?? '',
          }
        : null,
    },
  };
};

export const incrementRemoteBuildNumber = async ({
  token,
  projectId,
  bundleId,
  storeVersion,
  runtimeVersion,
  fetchImpl = fetch,
}) => {
  const latestData = await graphqlRequest({
    token,
    query: LATEST_APP_VERSION_QUERY,
    variables: { appId: projectId, platform: 'IOS', applicationIdentifier: bundleId },
    fetchImpl,
  });
  const latest = latestData.app?.byId?.latestAppVersionByPlatformAndApplicationIdentifier;
  const previous = latest?.buildVersion ? Number.parseInt(String(latest.buildVersion), 10) : 0;
  const nextBuildNumber = String((Number.isFinite(previous) && previous > 0 ? previous : 0) + 1);

  const appVersionInput = {
    appId: projectId,
    platform: 'IOS',
    applicationIdentifier: bundleId,
    storeVersion: storeVersion || '1.0.0',
    buildVersion: nextBuildNumber,
    ...(runtimeVersion ? { runtimeVersion } : {}),
  };

  await graphqlRequest({
    token,
    query: CREATE_APP_VERSION_MUTATION,
    variables: { appVersionInput },
    fetchImpl,
  });

  return {
    previousBuildNumber: latest?.buildVersion ? String(latest.buildVersion) : null,
    buildNumber: nextBuildNumber,
  };
};

const parseFlags = (args) => {
  const flags = {};
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg.startsWith('--')) {
      flags[arg.slice(2)] = args[i + 1] ?? '';
      i += 1;
    }
  }
  return flags;
};

const runCli = async () => {
  const [command, ...rest] = process.argv.slice(2);
  const flags = parseFlags(rest);

  if (command === 'fetch') {
    const token = readEnv('EXPO_TOKEN');
    const outDir = flags.out;
    const profile = flags.profile;
    if (
      !outDir ||
      !profile ||
      !flags.owner ||
      !flags.slug ||
      !flags['project-id'] ||
      !flags['main-bundle']
    ) {
      process.stderr.write(
        'Usage: node scripts/ci/ios-eas-creds.mjs fetch --profile <preview|production> --out <dir> --owner <owner> --slug <slug> --project-id <id> --main-bundle <id> [--widget-bundle <id>]\n',
      );
      process.exit(2);
    }
    mkdirSync(outDir, { recursive: true, mode: 0o700 });
    const ctx = await fetchEasBuildContext({
      token,
      owner: flags.owner,
      slug: flags.slug,
      projectId: flags['project-id'],
      profile,
      mainBundleId: flags['main-bundle'],
      widgetBundleId: flags['widget-bundle'] || undefined,
    });

    if (readEnv('GITHUB_ACTIONS') === 'true') {
      process.stdout.write(maskCommands([...ctx.secretValues, ctx.certificate.password]));
    }
    const missing = missingAppEnvVars(ctx.envVars);
    if (missing.length > 0) {
      process.stderr.write(
        `EAS ${profile} environment is missing ${missing.join(', ')}. Add them on expo.dev (Project > Environment variables > ${profile}) and run the build again.\n`,
      );
      process.exit(1);
    }
    writeFileSync(join(outDir, 'env.json'), JSON.stringify(ctx.envVars), { mode: 0o600 });
    writeFileSync(join(outDir, 'dist.p12'), Buffer.from(ctx.certificate.p12Base64, 'base64'), {
      mode: 0o600,
    });
    writeFileSync(join(outDir, 'dist.password'), ctx.certificate.password, { mode: 0o600 });

    const mainProfilePath = join(outDir, 'main.mobileprovision');
    writeFileSync(mainProfilePath, Buffer.from(ctx.profiles.main.base64, 'base64'), {
      mode: 0o600,
    });
    const decodedProfiles = {
      main: decodeProvisioningProfile(mainProfilePath),
      widgets: null,
    };

    if (ctx.profiles.widgets) {
      const widgetProfilePath = join(outDir, 'widgets.mobileprovision');
      writeFileSync(widgetProfilePath, Buffer.from(ctx.profiles.widgets.base64, 'base64'), {
        mode: 0o600,
      });
      decodedProfiles.widgets = decodeProvisioningProfile(widgetProfilePath);
    }

    writeFileSync(join(outDir, 'profiles.json'), JSON.stringify(decodedProfiles), { mode: 0o600 });
    const envNames = Object.keys(ctx.envVars).sort().join(', ');
    process.stdout.write(
      `Loaded EAS ${profile} signing credentials (${decodedProfiles.main.teamId}) and env vars: ${envNames || 'none'}\n`,
    );
    return;
  }

  if (command === 'bump-build-number') {
    const token = readEnv('EXPO_TOKEN');
    if (!flags['project-id'] || !flags.bundle || !flags.version) {
      process.stderr.write(
        'Usage: node scripts/ci/ios-eas-creds.mjs bump-build-number --project-id <id> --bundle <id> --version <shortVersion> [--runtime <rt>]\n',
      );
      process.exit(2);
    }
    const result = await incrementRemoteBuildNumber({
      token,
      projectId: flags['project-id'],
      bundleId: flags.bundle,
      storeVersion: flags.version,
      runtimeVersion: flags.runtime || undefined,
    });
    process.stderr.write(
      `Incremented EAS buildNumber for ${flags.bundle} from ${result.previousBuildNumber ?? '0'} to ${result.buildNumber}\n`,
    );
    process.stdout.write(`${result.buildNumber}\n`);
    return;
  }

  if (command === 'merge-entitlements') {
    const { target, 'profile-json': profileJson, role, out } = flags;
    if (!profileJson || !role || !out) {
      process.stderr.write(
        'Usage: node scripts/ci/ios-eas-creds.mjs merge-entitlements [--target <plist>] --profile-json <profiles.json> --role <main|widgets> --out <plist>\n',
      );
      process.exit(2);
    }
    mergeEntitlementsFiles({ target, profileJson, role, out });
    return;
  }

  process.stderr.write(
    'Usage: node scripts/ci/ios-eas-creds.mjs <fetch|bump-build-number|merge-entitlements> ...\n',
  );
  process.exit(2);
};

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  runCli().catch((err) => {
    process.stderr.write(`${err instanceof Error ? err.message : String(err)}\n`);
    process.exit(1);
  });
}

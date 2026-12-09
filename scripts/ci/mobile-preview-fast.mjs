import { execFile, execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdtempSync, readFileSync, rmSync, unlinkSync } from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { createClient, UPDATES_URLS } from '../../apps/updates/src/client.ts';
import {
  buildManifest,
  fileFacts,
  parseExportMetadata,
  signBody,
} from '../../apps/updates/src/manifest.ts';
import { isSafeSegment } from '../../apps/updates/src/protocol.ts';
import { fetchPreviewEnv, findPreviewBuild } from './eas-graphql.mjs';
import {
  dispatchGithubBuild,
  findExistingCommentId,
  findRunningGithubBuild,
  formatPreviewComment,
  listBuildsViaCli,
  startBuildViaCli,
  upsertPrComment,
} from './mobile-preview-github.mjs';
import { fetchOpenPrNumbers, updatePreviewIndex } from './preview-index-fast.mjs';

const execFileAsync = promisify(execFile);

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const MOBILE_DIR = path.join(ROOT, 'apps/mobile');
const ACCOUNT_URL = 'https://expo.dev/accounts/ethanl06/projects/ut-dining';
const ENVIRONMENT = 'preview';
const DEV_REFRESH_DAYS = 20;
const UPLOAD_CONCURRENCY = 4;
const FALLBACK_EXIT_CODE = 42;

const envMap = new Map(Object.entries(process.env));
const readEnv = (key, fallback = '') => envMap.get(key) ?? fallback;

const fail = (message) => {
  process.stderr.write(`mobile-preview: ${message}\n`);
  process.exit(1);
};

const fallbackToCli = (reason) => {
  process.stderr.write(`mobile-preview-fast: falling back to eas-cli (${reason})\n`);
  process.exit(FALLBACK_EXIT_CODE);
};

const git = (args, cwd = MOBILE_DIR) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();

const isStagingMerge = () => {
  try {
    const commitObj = git(['cat-file', '-p', 'HEAD']);
    const parents = commitObj.split('\n').filter((line) => line.startsWith('parent ')).length;
    if (parents <= 1) return false;
    const subject = git(['log', '-1', '--format=%s']);
    return /^Merge (remote-tracking )?branch '(origin\/)?staging'/.test(subject);
  } catch {
    return false;
  }
};

const resolvePrivateKey = () => {
  const inline = readEnv('OTA_PRIVATE_KEY_DEV');
  if (inline) return inline;
  const keyPath = readEnv('OTA_PRIVATE_KEY_DEV_PATH');
  if (keyPath) return readFileSync(keyPath, 'utf8');
  return fail('OTA_PRIVATE_KEY_DEV is not set (make ota-setup ENV=dev)');
};

const loadMobileTooling = () => {
  try {
    const mobileReq = createRequire(path.join(MOBILE_DIR, 'package.json'));
    const expoReq = createRequire(mobileReq.resolve('expo/package.json'));
    const cliDir = path.dirname(expoReq.resolve('@expo/cli/package.json'));
    const cliReq = createRequire(path.join(cliDir, 'package.json'));
    const updatesReq = createRequire(mobileReq.resolve('expo-updates/package.json'));
    const rnDir = path.dirname(mobileReq.resolve('react-native/package.json'));
    const rnReq = createRequire(path.join(rnDir, 'package.json'));
    const hermesPkg = path.dirname(rnReq.resolve('hermes-compiler/package.json'));
    const hermesSubdir = process.platform === 'darwin' ? 'osx-bin' : 'linux64-bin';
    const hermesBin = path.join(hermesPkg, 'hermesc', hermesSubdir, 'hermesc');
    if (!existsSync(hermesBin)) {
      return { ok: false, reason: `hermesc not found at ${hermesBin}` };
    }
    const { getConfig } = cliReq('@expo/config');
    const { createFingerprintAsync } = updatesReq('./utils/build/createFingerprintAsync');
    const { exportAppAsync } = cliReq('./build/src/export/exportApp');
    const { FileNotifier } = cliReq('./build/src/utils/FileNotifier');
    return {
      ok: true,
      getConfig,
      createFingerprintAsync,
      exportAppAsync,
      FileNotifier,
      hermesBin,
    };
  } catch (err) {
    return { ok: false, reason: err instanceof Error ? err.message : String(err) };
  }
};

const main = async () => {
  const tStart = performance.now();
  const [mode, prArg] = process.argv.slice(2);
  if (mode !== 'staging' && mode !== 'pr') {
    fail('Usage: scripts/ci/mobile-preview-fast.mjs staging | pr <number>');
  }
  const pr = mode === 'pr' ? (prArg ?? '') : '';
  if (mode === 'pr' && !/^\d+$/.test(pr)) {
    fail('pr needs a PR number');
  }
  const channel = mode === 'staging' ? 'staging' : `pr-${pr}`;
  if (channel === 'production') fail('refusing to publish to the production channel');
  if (!isSafeSegment(channel)) fail('channel has unsafe characters');

  const expoToken = readEnv('EXPO_TOKEN');
  if (!expoToken) fail('EXPO_TOKEN is not set');
  const publishToken = readEnv('OTA_PUBLISH_TOKEN_DEV');
  if (!publishToken) fail('OTA_PUBLISH_TOKEN_DEV is not set (make ota-setup ENV=dev)');
  const privateKeyPem = resolvePrivateKey();
  const updatesBaseUrl = readEnv('OTA_URL') || UPDATES_URLS.dev;
  const easVersion = readEnv('EAS_CLI_VERSION', '27.11.0');
  const builder = readEnv('IOS_BUILDER', 'github');
  const ghToken = readEnv('GH_TOKEN');
  const repo = readEnv('GITHUB_REPOSITORY');

  const tooling = loadMobileTooling();
  if (!tooling.ok) fallbackToCli(tooling.reason);

  process.chdir(MOBILE_DIR);
  const runtimeEnv = process.env;
  runtimeEnv.APP_VARIANT = 'preview';
  runtimeEnv.DEV_UPDATES = '1';

  const tCfg0 = performance.now();
  const { exp: expoConfig } = tooling.getConfig(MOBILE_DIR, {
    isPublicConfig: true,
    skipSDKVersionRequirement: true,
  });
  const tCfg1 = performance.now();

  const bundleId = expoConfig?.ios?.bundleIdentifier;
  const policy = expoConfig?.runtimeVersion?.policy;
  const projectId = expoConfig?.extra?.eas?.projectId;
  if (bundleId !== 'com.ethanl06.ut-dining.dev') {
    fail(`preview resolved to bundle ${bundleId}, expected the dev bundle`);
  }
  if (policy !== 'fingerprint') {
    fail(`preview runtime policy is '${policy}', expected fingerprint`);
  }
  if (expoConfig?.updates?.enabled !== true) {
    fail('preview resolved with updates off');
  }
  if (!projectId) {
    fallbackToCli('missing extra.eas.projectId');
  }

  const sha = git(['rev-parse', '--short', 'HEAD']);
  const fullCommit = git(['rev-parse', 'HEAD']);
  const subject = git(['log', '-1', '--format=%s']).slice(0, 80);
  const updateMessage = `${pr ? `PR #${pr}: ` : ''}${subject} (${sha})`;

  const tFp0 = performance.now();
  const [fpResult, envResult] = await Promise.all([
    tooling.createFingerprintAsync(MOBILE_DIR, 'ios', 'managed', {}),
    fetchPreviewEnv({ token: expoToken, projectId, environment: ENVIRONMENT }),
  ]);
  const tFp1 = performance.now();

  const fingerprint = fpResult?.hash;
  if (!fingerprint || !isSafeSegment(fingerprint)) {
    fail('could not compute the iOS fingerprint');
  }
  if (!envResult.ok) {
    fallbackToCli(envResult.error);
  }
  for (const [key, value] of Object.entries(envResult.env)) {
    runtimeEnv[key] = value;
  }
  process.stdout.write(`iOS fingerprint: ${fingerprint}\n`);

  const workDir = mkdtempSync(path.join(os.tmpdir(), 'mobile-preview-'));
  const distDir = path.join(workDir, 'dist');
  const supabaseUrl = readEnv('SUPABASE_DEV_URL');
  const supabaseKey = readEnv('SUPABASE_DEV_SERVICE_KEY');
  const bucket = readEnv('PREVIEW_INDEX_BUCKET', 'qa-previews');
  const hasPreviewIndex = mode === 'pr' && Boolean(supabaseUrl && supabaseKey);
  const qrUrl = hasPreviewIndex
    ? `${supabaseUrl.replace(/\/+$/, '')}/storage/v1/object/public/${bucket}/qr/pr-${pr}.png`
    : '';
  let tMetroMs = 0;
  let tHermesMs = 0;
  let tUploadMs = 0;
  let uploadedCount = 0;
  let manifestId = '';
  let buildLookup;
  let prefetchedCommentId;
  let prefetchedOpenPrs;
  let qrVerified = false;

  try {
    const buildPromise = findPreviewBuild({
      token: expoToken,
      projectId,
      fingerprint,
    });
    const commentIdPromise =
      mode === 'pr' && ghToken && repo
        ? findExistingCommentId({ repo, pr, token: ghToken }).catch(() => undefined)
        : Promise.resolve(undefined);
    const openPrsPromise = hasPreviewIndex
      ? fetchOpenPrNumbers({ repo: repo || 'EthanL06/UT-Dining', token: ghToken }).catch(
          () => undefined,
        )
      : Promise.resolve(undefined);
    const qrHeadPromise = hasPreviewIndex
      ? fetch(qrUrl, { method: 'HEAD' })
          .then((res) => res.ok)
          .catch(() => false)
      : Promise.resolve(false);

    const tMetro0 = performance.now();
    await tooling.exportAppAsync(MOBILE_DIR, {
      platforms: ['ios'],
      outputDir: distDir,
      minify: false,
      bytecode: false,
      dev: false,
      clear: false,
      dumpAssetmap: false,
      sourceMaps: false,
      inlineSourceMaps: false,
      skipSSG: false,
      hostedNative: false,
    });
    tooling.FileNotifier.stopAll();
    tMetroMs = performance.now() - tMetro0;

    const tHermes0 = performance.now();
    const metaPath = path.join(distDir, 'metadata.json');
    const rawMeta = JSON.parse(readFileSync(metaPath, 'utf8'));
    const exported = parseExportMetadata(rawMeta, 'ios');
    const jsAbs = path.join(distDir, exported.bundle);
    const hbcRel = exported.bundle.replace(/\.js$/, '.hbc');
    const hbcAbs = path.join(distDir, hbcRel);
    const hermesPromise = execFileAsync(tooling.hermesBin, [
      '-w',
      '-emit-binary',
      '-Og',
      '-out',
      hbcAbs,
      jsAbs,
    ]);

    const client = createClient(updatesBaseUrl, 'dev', publishToken);
    const readDist = (relPath) => new Uint8Array(readFileSync(path.join(distDir, relPath)));
    const assetBytes = new Map();
    const assets = exported.assets.map((asset) => {
      const bytes = readDist(asset.path);
      const facts = fileFacts(asset, bytes);
      assetBytes.set(facts.hash, bytes);
      return facts;
    });
    const uniqueAssets = [...new Map(assets.map((file) => [file.hash, file])).values()];
    const staticAssetsPromise = (async () => {
      if (uniqueAssets.length === 0) return 0;
      const missingStatic = new Set(
        await client.missing(
          uniqueAssets.map((file) => file.hash),
          DEV_REFRESH_DAYS,
        ),
      );
      const staticUploads = uniqueAssets.filter((file) => missingStatic.has(file.hash));
      const queue = [...staticUploads];
      await Promise.all(
        Array.from({ length: UPLOAD_CONCURRENCY }, async () => {
          for (let file = queue.shift(); file; file = queue.shift()) {
            const bytes = assetBytes.get(file.hash);
            if (bytes) {
              await client.putAsset(file.hash, bytes, file.contentType);
            }
          }
        }),
      );
      return staticUploads.length;
    })();

    const [, staticUploadedCount] = await Promise.all([hermesPromise, staticAssetsPromise]);
    unlinkSync(jsAbs);
    const hbcBytes = new Uint8Array(readFileSync(hbcAbs));
    tHermesMs = performance.now() - tHermes0;

    const tUpload0 = performance.now();
    const launch = fileFacts({ path: hbcRel, ext: null }, hbcBytes, 'application/javascript');
    const manifest = buildManifest({
      createdAt: new Date(),
      runtimeVersion: fingerprint,
      launch,
      assets,
      expoConfig,
      baseUrl: updatesBaseUrl,
      bucket: 'dev',
    });
    manifestId = manifest.id;
    const manifestBody = JSON.stringify(manifest);
    const record = {
      kind: 'update',
      id: manifest.id,
      createdAt: manifest.createdAt,
      message: updateMessage,
      gitCommit: fullCommit,
      body: manifestBody,
      signature: signBody(manifestBody, privateKeyPem),
    };

    const missingLaunch = await client.missing([launch.hash], DEV_REFRESH_DAYS);
    let launchUploaded = 0;
    if (missingLaunch.includes(launch.hash)) {
      await client.putAsset(launch.hash, hbcBytes, launch.contentType);
      launchUploaded = 1;
    }
    uploadedCount = staticUploadedCount + launchUploaded;
    await client.putRecord({ channel, runtimeVersion: fingerprint, platform: 'ios' }, record);
    tUploadMs = performance.now() - tUpload0;

    [buildLookup, prefetchedCommentId, prefetchedOpenPrs, qrVerified] = await Promise.all([
      buildPromise,
      commentIdPromise,
      openPrsPromise,
      qrHeadPromise,
    ]);
  } finally {
    rmSync(workDir, { recursive: true, force: true });
  }

  let build = buildLookup.ok ? buildLookup.build : null;
  if (!buildLookup.ok) {
    process.stderr.write(
      `mobile-preview-fast: GraphQL build lookup failed (${buildLookup.error}), using eas-cli\n`,
    );
    build = await listBuildsViaCli({ mobileDir: MOBILE_DIR, easVersion, fingerprint });
  }

  let buildState = 'existing';
  let runUrl = '';
  const buildsMode = readEnv('MOBILE_PREVIEW_BUILDS', '1');
  if (!build) {
    if (buildsMode === '0') {
      buildState = 'skipped';
    } else if (mode === 'pr' && buildsMode !== 'force' && isStagingMerge()) {
      buildState = 'deferred';
    } else if (builder === 'github') {
      runUrl = await findRunningGithubBuild({ repo, token: ghToken, fingerprint });
      if (runUrl) {
        buildState = 'running';
      } else {
        const dispatched = await dispatchGithubBuild({
          repo,
          token: ghToken,
          ref: fullCommit,
          fingerprint,
          pr,
        });
        if (dispatched.started) {
          buildState = 'started';
          runUrl = dispatched.runUrl;
        } else {
          buildState = 'failed';
          process.stdout.write(
            '::warning::Could not start a dev build on GitHub (see the workflow dispatch output above). The update still publishes.\n',
          );
        }
      }
    } else {
      const message = `${pr ? `PR #${pr} ` : ''}${sha} ${channel}`;
      try {
        const started = await startBuildViaCli({ mobileDir: MOBILE_DIR, easVersion, message });
        if (started?.id) {
          build = started;
          buildState = 'started';
        } else {
          build = null;
          buildState = 'failed';
          process.stdout.write(
            '::warning::Could not start a dev build (see the eas build output above). The update still publishes.\n',
          );
        }
      } catch (err) {
        build = null;
        buildState = 'failed';
        process.stderr.write(`${err instanceof Error ? err.message : String(err)}\n`);
        process.stdout.write(
          '::warning::Could not start a dev build (see the eas build output above). The update still publishes.\n',
        );
      }
    }
  }

  const buildId = build?.id ?? '';
  const buildStatus = build?.status ?? '';
  const buildUrl = buildId ? `${ACCOUNT_URL}/builds/${buildId}` : runUrl;
  const updateUrl = `${updatesBaseUrl.replace(/\/+$/, '')}/channels/${channel}`;
  process.stdout.write(`Published update ${manifestId} (${uploadedCount} new files)\n`);

  const body = formatPreviewComment({
    mode,
    pr,
    sha,
    channel,
    fingerprint,
    builder,
    buildState,
    buildStatus,
    buildUrl,
    updateUrl,
    qrUrl,
  });

  const tFinish0 = performance.now();
  const finishTasks = [];
  if (hasPreviewIndex) {
    finishTasks.push(
      updatePreviewIndex({
        mode: 'add',
        pr,
        supabaseUrl,
        serviceKey: supabaseKey,
        bucket,
        title: readEnv('PR_TITLE', `PR #${pr}`),
        sha,
        runtime: fingerprint,
        buildUrl,
        updateUrl,
        repo: repo || 'EthanL06/UT-Dining',
        ghToken,
        mobileDir: MOBILE_DIR,
        prefetchedOpenPrs,
        qrVerified,
      }).catch((err) => {
        process.stderr.write(`${err instanceof Error ? err.message : String(err)}\n`);
        process.stdout.write(
          "::warning::Could not update the QA menu's PR preview list. See preview-index output above.\n",
        );
      }),
    );
  }
  if (mode === 'pr' && ghToken && repo) {
    finishTasks.push(
      upsertPrComment({ repo, pr, token: ghToken, body, existingId: prefetchedCommentId }),
    );
  }
  await Promise.all(finishTasks);
  const tFinishMs = performance.now() - tFinish0;

  process.stdout.write(`${body}\n`);

  const stepSummary = readEnv('GITHUB_STEP_SUMMARY');
  if (stepSummary) {
    appendFileSync(stepSummary, `${body}\n`);
  }
  const githubOutput = readEnv('GITHUB_OUTPUT');
  if (githubOutput) {
    appendFileSync(
      githubOutput,
      `fingerprint=${fingerprint}\nbuild-state=${buildState}\nbuild-url=${buildUrl}\nupdate-url=${updateUrl}\nchannel=${channel}\n`,
    );
  }

  const totalMs = performance.now() - tStart;
  process.stderr.write(
    `mobile-preview-fast: cfg=${((tCfg1 - tCfg0) / 1000).toFixed(2)}s fp+env=${((tFp1 - tFp0) / 1000).toFixed(2)}s metro=${(tMetroMs / 1000).toFixed(2)}s hermesc=${(tHermesMs / 1000).toFixed(2)}s upload=${(tUploadMs / 1000).toFixed(2)}s finish=${(tFinishMs / 1000).toFixed(2)}s total=${(totalMs / 1000).toFixed(2)}s\n`,
  );
  process.exit(0);
};

await main();

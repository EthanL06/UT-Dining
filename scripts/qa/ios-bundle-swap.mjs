import { execFile, execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const getIosDestinationDir = (asset) => {
  const basePath = asset.httpServerLocation.startsWith('/')
    ? asset.httpServerLocation.slice(1)
    : asset.httpServerLocation;
  return basePath.replace(/\.\.\//g, '_');
};

const filterIosAssetScales = (scales) => {
  const allowed = new Set([1, 2, 3]);
  const kept = scales.filter((scale) => allowed.has(scale));
  return kept.length > 0 ? kept : scales;
};

const buildUpdatesManifest = (assets) => {
  const manifest = {
    id: randomUUID(),
    commitTime: Date.now(),
    assets: [],
  };
  for (const asset of assets) {
    if (!asset.fileHashes) {
      throw new Error('Asset is missing fileHashes from hashAssetFiles Metro plugin.');
    }
    const platformScales = new Set(filterIosAssetScales(asset.scales));
    asset.scales.forEach((scale, index) => {
      if (!platformScales.has(scale)) return;
      manifest.assets.push({
        name: asset.name,
        type: asset.type,
        scale,
        packagerHash: asset.fileHashes[index],
        subdirectory: asset.httpServerLocation.replace(/\.\.\//g, '_'),
        nsBundleDir: getIosDestinationDir(asset),
        nsBundleFilename: scale === 1 ? asset.name : `${asset.name}@${scale}x`,
      });
    });
  }
  return manifest;
};

const parseArgs = (argv) => {
  const positional = [];
  const flags = {
    minify: false,
    envFile: '',
    fingerprint: '',
    runtimeVersion: '',
    shortVersion: '',
    buildNumber: '',
    sourcemapOut: '',
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--minify') {
      flags.minify = true;
    } else if (arg === '--env-file') {
      flags.envFile = argv[i + 1] ?? '';
      i += 1;
    } else if (arg === '--fingerprint') {
      flags.fingerprint = argv[i + 1] ?? '';
      i += 1;
    } else if (arg === '--runtime-version') {
      flags.runtimeVersion = argv[i + 1] ?? '';
      i += 1;
    } else if (arg === '--short-version') {
      flags.shortVersion = argv[i + 1] ?? '';
      i += 1;
    } else if (arg === '--build-number') {
      flags.buildNumber = argv[i + 1] ?? '';
      i += 1;
    } else if (arg === '--sourcemap-out') {
      flags.sourcemapOut = argv[i + 1] ?? '';
      i += 1;
    } else {
      positional.push(arg);
    }
  }
  return { positional, flags };
};

const replacePlistString = (plistPath, key, value) => {
  execFileSync('plutil', ['-replace', key, '-string', String(value), plistPath], {
    stdio: ['ignore', 'ignore', 'pipe'],
  });
};

const readPlistString = (plistPath, key) => {
  try {
    return execFileSync('plutil', ['-extract', key, 'raw', plistPath], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return '';
  }
};

const updateBundleMetadataPlists = ({
  appDir,
  updatesDir,
  fingerprint,
  runtimeVersion,
  shortVersion,
  buildNumber,
}) => {
  if (fingerprint) {
    writeFileSync(join(updatesDir, 'fingerprint'), fingerprint);
  }
  const expoPlist = join(appDir, 'Expo.plist');
  if (runtimeVersion && existsSync(expoPlist)) {
    const current = readPlistString(expoPlist, 'EXUpdatesRuntimeVersion');
    if (current && !current.startsWith('file:')) {
      replacePlistString(expoPlist, 'EXUpdatesRuntimeVersion', runtimeVersion);
    }
  }
  const plistTargets = [
    join(appDir, 'Info.plist'),
    join(appDir, 'PlugIns', 'ExpoWidgetsTarget.appex', 'Info.plist'),
  ].filter((p) => existsSync(p));
  for (const plistPath of plistTargets) {
    if (shortVersion) {
      replacePlistString(plistPath, 'CFBundleShortVersionString', shortVersion);
    }
    if (buildNumber) {
      replacePlistString(plistPath, 'CFBundleVersion', buildNumber);
    }
  }
};

const main = async () => {
  const { positional, flags } = parseArgs(process.argv.slice(2));
  const [projectRootArg, appDirArg, hermescPathArg, optFlag = '-Og'] = positional;
  if (!projectRootArg || !appDirArg || !hermescPathArg) {
    process.stderr.write(
      'Usage: node scripts/qa/ios-bundle-swap.mjs <mobile-dir> <app-dir> <hermesc-path> [hermesc-opt] [--minify] [--env-file <json>] [--fingerprint <hash>] [--runtime-version <ver>] [--short-version <ver>] [--build-number <n>] [--sourcemap-out <dir>]\n',
    );
    process.exit(2);
  }

  const projectRoot = resolve(projectRootArg);
  const appDir = resolve(appDirArg);
  const hermescPath = resolve(hermescPathArg);
  const envFile = flags.envFile ? resolve(flags.envFile) : '';
  const sourcemapOut = flags.sourcemapOut ? resolve(flags.sourcemapOut) : '';

  if (envFile && existsSync(envFile)) {
    const injected = JSON.parse(readFileSync(envFile, 'utf8'));
    for (const [key, value] of Object.entries(injected)) {
      if (typeof value === 'string') {
        process.env[key] = value;
      }
    }
  }

  const startedAt = Date.now();
  process.chdir(projectRoot);
  const mobileRequire = createRequire(join(projectRoot, 'package.json'));
  const expoPkgPath = mobileRequire.resolve('expo/package.json');
  const expoRequire = createRequire(expoPkgPath);
  const expoEnv = expoRequire('@expo/env');
  expoEnv.loadProjectEnv(projectRoot, { mode: 'production' });

  const cliPkgPath = expoRequire.resolve('@expo/cli/package.json');
  const cliDir = dirname(cliPkgPath);
  const cliRequire = createRequire(cliPkgPath);
  const { exportEmbedBundleAndAssetsAsync } = cliRequire(
    join(cliDir, 'build/src/export/embed/exportEmbedAsync.js'),
  );
  const { persistMetroAssetsAsync } = cliRequire(
    join(cliDir, 'build/src/export/persistMetroAssets.js'),
  );
  const { persistMetroFilesAsync } = cliRequire(join(cliDir, 'build/src/export/saveAssets.js'));
  const { copyPublicFolderAsync, getPublicFolderPath } = cliRequire(
    join(cliDir, 'build/src/export/publicFolder.js'),
  );
  const { DOM_COMPONENTS_BUNDLE_DIR } = cliRequire(
    join(cliDir, 'build/src/start/server/middleware/DomComponentsMiddleware.js'),
  );
  const { resolveEntryPoint } = expoRequire('@expo/config/paths');
  const { getConfig } = expoRequire('@expo/config');

  const entryFile = resolveEntryPoint(projectRoot, { platform: 'ios' });
  if (!entryFile) {
    throw new Error('Could not resolve iOS entry file.');
  }

  rmSync(join(appDir, 'assets'), { recursive: true, force: true });
  rmSync(join(appDir, 'main.jsbundle'), { force: true });
  rmSync(join(appDir, 'main.jsbundle.map'), { force: true });
  const updatesDir = join(appDir, 'EXUpdates.bundle');
  const constantsDir = join(appDir, 'EXConstants.bundle');
  mkdirSync(updatesDir, { recursive: true });
  mkdirSync(constantsDir, { recursive: true });

  const wantSourcemap = Boolean(sourcemapOut);
  const tMetro = Date.now();
  const { bundle, assets, files } = await exportEmbedBundleAndAssetsAsync(projectRoot, {
    platform: 'ios',
    entryFile,
    dev: false,
    minify: flags.minify,
    resetCache: false,
    sourcemapUseAbsolutePath: false,
    sourcemapOutput: wantSourcemap ? join(appDir, 'main.jsbundle.map') : undefined,
    assetsDest: appDir,
    bundleOutput: join(appDir, 'main.jsbundle'),
    bytecode: false,
  });
  const metroSec = ((Date.now() - tMetro) / 1000).toFixed(2);

  if (typeof bundle.code !== 'string') {
    throw new Error('Metro returned no JavaScript bundle code.');
  }

  const tmpDir = mkdtempSync(join(tmpdir(), 'ios-bundle-swap-'));
  try {
    const tmpJs = join(tmpDir, 'main.jsbundle');
    writeFileSync(tmpJs, bundle.code);
    const tmpMetroMap = join(tmpDir, 'metro.map');
    if (wantSourcemap && typeof bundle.map === 'string') {
      writeFileSync(tmpMetroMap, bundle.map);
    }

    const hermesOut = join(appDir, 'main.jsbundle');
    const hermesArgs = [
      '-emit-binary',
      '-max-diagnostic-width=80',
      optFlag,
      ...(wantSourcemap ? ['-output-source-map'] : []),
      '-out',
      hermesOut,
      tmpJs,
    ];

    const hasDomComponents = files.size > 0;
    const tPost = Date.now();
    await Promise.all([
      execFileAsync(hermescPath, hermesArgs),
      persistMetroAssetsAsync(projectRoot, assets, {
        platform: 'ios',
        outputDirectory: appDir,
      }),
      hasDomComponents ? persistMetroFilesAsync(files, appDir) : Promise.resolve(),
      hasDomComponents
        ? copyPublicFolderAsync(
            getPublicFolderPath(projectRoot),
            join(appDir, DOM_COMPONENTS_BUNDLE_DIR),
          )
        : Promise.resolve(),
      Promise.resolve().then(() => {
        const manifest = buildUpdatesManifest(assets);
        writeFileSync(join(updatesDir, 'app.manifest'), JSON.stringify(manifest));
        const { exp } = getConfig(projectRoot, {
          isPublicConfig: true,
          skipSDKVersionRequirement: true,
        });
        writeFileSync(join(constantsDir, 'app.config'), JSON.stringify(exp));
        updateBundleMetadataPlists({
          appDir,
          updatesDir,
          fingerprint: flags.fingerprint,
          runtimeVersion: flags.runtimeVersion,
          shortVersion: flags.shortVersion,
          buildNumber: flags.buildNumber,
        });
      }),
    ]);

    if (wantSourcemap) {
      const compilerMap = `${hermesOut}.map`;
      if (existsSync(tmpMetroMap) && existsSync(compilerMap)) {
        mkdirSync(sourcemapOut, { recursive: true });
        const rnDir = dirname(mobileRequire.resolve('react-native/package.json'));
        const composeScript = join(rnDir, 'scripts', 'compose-source-maps.js');
        await execFileAsync(process.execPath, [
          composeScript,
          tmpMetroMap,
          compilerMap,
          '-o',
          join(sourcemapOut, 'main.jsbundle.hbc.map'),
        ]);
      }
      rmSync(compilerMap, { force: true });
    }

    const postSec = ((Date.now() - tPost) / 1000).toFixed(2);
    const totalSec = ((Date.now() - startedAt) / 1000).toFixed(2);
    process.stdout.write(
      `    bundled in ${metroSec}s, hermesc (${optFlag}) + assets + metadata in ${postSec}s (total ${totalSec}s, ${assets.length} assets)\n`,
    );
  } finally {
    rmSync(tmpDir, { recursive: true, force: true });
  }
  process.exit(0);
};

main().catch((err) => {
  process.stderr.write(`${err instanceof Error ? err.stack : String(err)}\n`);
  process.exit(1);
});

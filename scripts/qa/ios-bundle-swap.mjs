import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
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

const main = async () => {
  const [projectRoot, appDir, hermescPath, optFlag = '-Og'] = process.argv.slice(2);
  if (!projectRoot || !appDir || !hermescPath) {
    process.stderr.write(
      'Usage: node scripts/qa/ios-bundle-swap.mjs <mobile-dir> <app-dir> <hermesc-path> [hermesc-opt]\n',
    );
    process.exit(2);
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
  const updatesDir = join(appDir, 'EXUpdates.bundle');
  const constantsDir = join(appDir, 'EXConstants.bundle');
  mkdirSync(updatesDir, { recursive: true });
  mkdirSync(constantsDir, { recursive: true });

  const tMetro = Date.now();
  const { bundle, assets, files } = await exportEmbedBundleAndAssetsAsync(projectRoot, {
    platform: 'ios',
    entryFile,
    dev: false,
    minify: false,
    resetCache: false,
    sourcemapUseAbsolutePath: false,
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

    const hasDomComponents = files.size > 0;
    const tPost = Date.now();
    await Promise.all([
      execFileAsync(hermescPath, [
        '-emit-binary',
        '-max-diagnostic-width=80',
        optFlag,
        '-out',
        join(appDir, 'main.jsbundle'),
        tmpJs,
      ]),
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
      }),
    ]);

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

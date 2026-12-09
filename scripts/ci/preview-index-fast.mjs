import { fileURLToPath } from 'node:url';
import { generateQrPng } from './qr-png.mjs';

const PROD_REF = 'yrmylgizphirqqkzgbth';
const INDEX_PATH = 'previews.json';
const ENTRIES_DIR = 'entries';
const DEFAULT_MAX_ATTEMPTS = 6;
const DEFAULT_SETTLE_MS = 200;

const authHeaders = (key) => {
  const headers = { apikey: key };
  if (!key.startsWith('sb_secret_')) {
    headers.authorization = `Bearer ${key}`;
  }
  return headers;
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const samePrs = (left, right) => {
  const normalize = (list) =>
    [...(list?.previews ?? [])].map((item) => [item.pr, item.sha]).sort((a, b) => a[0] - b[0]);
  return JSON.stringify(normalize(left)) === JSON.stringify(normalize(right));
};

export const fetchOpenPrNumbers = async ({ repo, token, fetcher = fetch }) => {
  if (!token) return null;
  const open = new Set();
  for (let page = 1; page <= 10; page += 1) {
    const res = await fetcher(
      `https://api.github.com/repos/${repo}/pulls?state=open&per_page=100&page=${page}`,
      {
        headers: {
          accept: 'application/vnd.github+json',
          authorization: `Bearer ${token}`,
          'x-github-api-version': '2022-11-28',
          'user-agent': 'ut-dining-ci',
        },
      },
    );
    if (!res.ok) return null;
    const pulls = await res.json();
    if (!Array.isArray(pulls)) return null;
    for (const pull of pulls) {
      if (typeof pull?.number === 'number') open.add(pull.number);
    }
    if (pulls.length < 100) break;
  }
  return open;
};

const createStorage = ({ url, key, bucket, fetcher }) => {
  const base = url.replace(/\/+$/, '');
  const auth = authHeaders(key);

  const ensureBucket = async () => {
    const check = await fetcher(`${base}/storage/v1/bucket/${bucket}`, { headers: auth });
    if (check.ok) return;
    const created = await fetcher(`${base}/storage/v1/bucket`, {
      method: 'POST',
      headers: { ...auth, 'content-type': 'application/json' },
      body: JSON.stringify({ id: bucket, name: bucket, public: true }),
    });
    if (created.ok) return;
    const recheck = await fetcher(`${base}/storage/v1/bucket/${bucket}`, { headers: auth });
    if (!recheck.ok) {
      throw new Error(`could not create the ${bucket} bucket (${created.status})`);
    }
  };

  const upload = async (objectPath, contentType, body) => {
    const attempt = () =>
      fetcher(`${base}/storage/v1/object/${bucket}/${objectPath}`, {
        method: 'POST',
        headers: {
          ...auth,
          'content-type': contentType,
          'x-upsert': 'true',
          'cache-control': 'max-age=30',
        },
        body,
      });
    let res = await attempt();
    if (!res.ok && (res.status === 400 || res.status === 404)) {
      await ensureBucket();
      res = await attempt();
    }
    if (!res.ok) {
      throw new Error(`upload ${objectPath} failed: HTTP ${res.status}`);
    }
  };

  const remove = async (objectPath) => {
    await fetcher(`${base}/storage/v1/object/${bucket}/${objectPath}`, {
      method: 'DELETE',
      headers: auth,
    }).catch(() => {});
  };

  const listEntries = async () => {
    const res = await fetcher(`${base}/storage/v1/object/list/${bucket}`, {
      method: 'POST',
      headers: { ...auth, 'content-type': 'application/json' },
      body: JSON.stringify({ prefix: `${ENTRIES_DIR}/`, limit: 1000, offset: 0 }),
    });
    if (!res.ok) return [];
    const items = await res.json();
    if (!Array.isArray(items)) return [];
    return items
      .map((item) => item?.name)
      .filter((name) => typeof name === 'string' && /^pr-\d+\.json$/.test(name));
  };

  const readJson = async (objectPath) => {
    const res = await fetcher(
      `${base}/storage/v1/object/${bucket}/${objectPath}?t=${Date.now()}${Math.random()}`,
      { headers: { ...auth, 'cache-control': 'no-cache' } },
    );
    if (!res.ok) return null;
    try {
      return await res.json();
    } catch {
      return null;
    }
  };

  const headPublic = async (objectPath) => {
    const res = await fetcher(`${base}/storage/v1/object/public/${bucket}/${objectPath}`, {
      method: 'HEAD',
    }).catch(() => null);
    return Boolean(res?.ok);
  };

  return {
    publicUrl: (objectPath) => `${base}/storage/v1/object/public/${bucket}/${objectPath}`,
    upload,
    remove,
    listEntries,
    readJson,
    headPublic,
  };
};

const buildIndexFromEntries = async (storage, names) => {
  const entries = (
    await Promise.all(names.map((name) => storage.readJson(`${ENTRIES_DIR}/${name}`)))
  ).filter((entry) => entry && typeof entry.pr === 'number');

  const deduped = new Map();
  for (const entry of entries) {
    deduped.set(entry.pr, entry);
  }
  const previews = [...deduped.values()].sort((a, b) =>
    String(b.updatedAt ?? '').localeCompare(String(a.updatedAt ?? '')),
  );
  return {
    updatedAt: new Date().toISOString(),
    previews,
  };
};

export const updatePreviewIndex = async ({
  mode,
  pr,
  supabaseUrl,
  serviceKey,
  bucket = 'qa-previews',
  title = '',
  sha = '',
  runtime = '',
  buildUrl = '',
  updateUrl = '',
  repo = 'EthanL06/UT-Dining',
  ghToken = '',
  mobileDir = '',
  maxAttempts = DEFAULT_MAX_ATTEMPTS,
  settleMs = DEFAULT_SETTLE_MS,
  prefetchedOpenPrs,
  qrVerified = false,
  fetcher = fetch,
  qrEncoder = generateQrPng,
}) => {
  if (!supabaseUrl || !serviceKey) {
    throw new Error('SUPABASE_DEV_URL and SUPABASE_DEV_SERVICE_KEY are required');
  }
  if (supabaseUrl.includes(PROD_REF)) {
    throw new Error('refusing to write to the production Supabase project');
  }
  const prNumber = Number(pr);
  if (!Number.isInteger(prNumber) || prNumber <= 0) {
    throw new Error(`${mode} needs a positive integer PR number`);
  }

  const storage = createStorage({ url: supabaseUrl, key: serviceKey, bucket, fetcher });
  const qrPath = `qr/pr-${prNumber}.png`;
  const qrUrl = mode === 'add' ? storage.publicUrl(qrPath) : '';

  const entryPayload =
    mode === 'add'
      ? JSON.stringify({
          pr: prNumber,
          title: title || `PR #${prNumber}`,
          channel: `pr-${prNumber}`,
          sha,
          runtime,
          buildUrl,
          updateUrl,
          updatedAt: new Date().toISOString(),
        })
      : null;

  const ensureQr = async () => {
    if (mode !== 'add' || qrVerified) return;
    const exists = await storage.headPublic(qrPath);
    if (exists) return;
    const png = qrEncoder(`ut-dining-dev://preview/${prNumber}`, { mobileDir });
    await storage.upload(qrPath, 'image/png', png);
  };

  const mutateEntry = async () => {
    if (mode === 'add') {
      await storage.upload(`${ENTRIES_DIR}/pr-${prNumber}.json`, 'application/json', entryPayload);
    } else {
      await Promise.all([
        storage.remove(`${ENTRIES_DIR}/pr-${prNumber}.json`),
        storage.remove(qrPath),
      ]);
    }
  };

  const [, , openPrs, initialNames] = await Promise.all([
    mutateEntry(),
    ensureQr(),
    prefetchedOpenPrs !== undefined
      ? Promise.resolve(prefetchedOpenPrs)
      : fetchOpenPrNumbers({ repo, token: ghToken, fetcher }),
    storage.listEntries(),
  ]);

  let currentNames = initialNames;
  if (mode === 'add' && !currentNames.includes(`pr-${prNumber}.json`)) {
    currentNames = [...currentNames, `pr-${prNumber}.json`];
  } else if (mode === 'remove') {
    currentNames = currentNames.filter((name) => name !== `pr-${prNumber}.json`);
  }

  if (openPrs) {
    const stale = currentNames.filter((name) => {
      const n = Number(name.slice(3, -5));
      if (mode === 'add' && n === prNumber) return false;
      return !openPrs.has(n);
    });
    if (stale.length > 0) {
      await Promise.all(
        stale.flatMap((name) => {
          const n = name.slice(3, -5);
          process.stderr.write(`preview-index: dropped closed PR #${n}\n`);
          return [storage.remove(`${ENTRIES_DIR}/${name}`), storage.remove(`qr/pr-${n}.png`)];
        }),
      );
      const staleSet = new Set(stale);
      currentNames = currentNames.filter((name) => !staleSet.has(name));
    }
  }

  let listedCount = 0;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const names = attempt === 1 ? currentNames : await storage.listEntries();
    const nextIndex = await buildIndexFromEntries(storage, names);
    await storage.upload(INDEX_PATH, 'application/json', JSON.stringify(nextIndex));

    if (settleMs > 0) {
      await sleep(settleMs);
    }

    const [afterNames, liveIndex] = await Promise.all([
      storage.listEntries(),
      storage.readJson(INDEX_PATH),
    ]);
    const sameNames = JSON.stringify([...afterNames].sort()) === JSON.stringify([...names].sort());
    if (sameNames && liveIndex && samePrs(nextIndex, liveIndex)) {
      listedCount = liveIndex.previews.length;
      break;
    }
    if (attempt >= maxAttempts) {
      throw new Error(`previews.json still differs from the entry files after ${attempt} attempts`);
    }
    process.stderr.write(
      `preview-index: previews.json changed under us, rebuilding (attempt ${attempt + 1})\n`,
    );
  }

  process.stderr.write(`preview-index: ${mode} PR #${prNumber} (${listedCount} previews listed)\n`);
  return { qrUrl, listedCount };
};

const runCli = async () => {
  const [mode, pr] = process.argv.slice(2);
  if (mode !== 'add' && mode !== 'remove') {
    process.stderr.write('Usage: node scripts/ci/preview-index-fast.mjs add|remove <pr>\n');
    process.exit(2);
  }
  const envMap = new Map(Object.entries(process.env));
  const result = await updatePreviewIndex({
    mode,
    pr,
    supabaseUrl: envMap.get('SUPABASE_DEV_URL') ?? '',
    serviceKey: envMap.get('SUPABASE_DEV_SERVICE_KEY') ?? '',
    bucket: envMap.get('PREVIEW_INDEX_BUCKET') ?? 'qa-previews',
    title: envMap.get('PREVIEW_TITLE') ?? '',
    sha: envMap.get('PREVIEW_SHA') ?? '',
    runtime: envMap.get('PREVIEW_RUNTIME') ?? '',
    buildUrl: envMap.get('PREVIEW_BUILD_URL') ?? '',
    updateUrl: envMap.get('PREVIEW_UPDATE_URL') ?? '',
    repo: envMap.get('GITHUB_REPOSITORY') ?? 'EthanL06/UT-Dining',
    ghToken: envMap.get('GH_TOKEN') ?? '',
    mobileDir: envMap.get('MOBILE_DIR') ?? '',
    maxAttempts: Number(envMap.get('PREVIEW_INDEX_ATTEMPTS') ?? DEFAULT_MAX_ATTEMPTS),
    settleMs: Number(envMap.get('PREVIEW_INDEX_SETTLE_MS') ?? DEFAULT_SETTLE_MS),
  });
  if (result.qrUrl) {
    process.stdout.write(`${result.qrUrl}\n`);
  }
};

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  await runCli();
}

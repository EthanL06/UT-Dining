import { execFile } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { selectMatchingBuild } from './eas-graphql.mjs';

const execFileAsync = promisify(execFile);

export const MARKER = '<!-- mobile-preview -->';
const PROFILE = 'preview';

const ensureEasBinary = async ({ mobileDir, easVersion }) => {
  const check = async (bin) => {
    try {
      await execFileAsync(bin, ['--version'], { timeout: 10_000 });
      return bin;
    } catch {
      return null;
    }
  };
  const onPath = await check('eas');
  if (onPath) return onPath;
  const localDir = path.join(os.homedir(), '.eas-cli');
  const localBin = path.join(localDir, 'node_modules', '.bin', 'eas');
  const installed = await check(localBin);
  if (installed) return installed;
  process.stderr.write(
    `mobile-preview-fast: installing eas-cli@${easVersion} for native build...\n`,
  );
  await execFileAsync(
    'npm',
    ['install', '--prefix', localDir, '--no-audit', '--no-fund', `eas-cli@${easVersion}`],
    { cwd: mobileDir },
  );
  return localBin;
};

export const listBuildsViaCli = async ({ mobileDir, easVersion, fingerprint }) => {
  const easBin = await ensureEasBinary({ mobileDir, easVersion });
  const { stdout } = await execFileAsync(
    easBin,
    [
      'build:list',
      '--platform',
      'ios',
      '--build-profile',
      PROFILE,
      '--fingerprint-hash',
      fingerprint,
      '--limit',
      '20',
      '--json',
      '--non-interactive',
    ],
    { cwd: mobileDir },
  );
  return selectMatchingBuild(JSON.parse(stdout));
};

export const startBuildViaCli = async ({ mobileDir, easVersion, message }) => {
  const easBin = await ensureEasBinary({ mobileDir, easVersion });
  const { stdout } = await execFileAsync(
    easBin,
    [
      'build',
      '--platform',
      'ios',
      '--profile',
      PROFILE,
      '--non-interactive',
      '--no-wait',
      '--json',
      '--message',
      message,
    ],
    { cwd: mobileDir },
  );
  const parsed = JSON.parse(stdout);
  return Array.isArray(parsed) ? (parsed[0] ?? null) : parsed;
};

export const upsertPrComment = async ({ repo, pr, token, body, fetcher = fetch }) => {
  const headers = {
    accept: 'application/vnd.github+json',
    authorization: `Bearer ${token}`,
    'x-github-api-version': '2022-11-28',
    'user-agent': 'ut-dining-ci',
    'content-type': 'application/json',
  };
  let existingId = null;
  for (let page = 1; page <= 10; page += 1) {
    const res = await fetcher(
      `https://api.github.com/repos/${repo}/issues/${pr}/comments?per_page=100&page=${page}`,
      { headers },
    );
    if (!res.ok) throw new Error(`list PR comments failed: HTTP ${res.status}`);
    const comments = await res.json();
    if (!Array.isArray(comments)) break;
    const match = comments.find(
      (item) => typeof item?.body === 'string' && item.body.startsWith(MARKER),
    );
    if (match?.id) {
      existingId = match.id;
      break;
    }
    if (comments.length < 100) break;
  }

  const endpoint = existingId
    ? `https://api.github.com/repos/${repo}/issues/comments/${existingId}`
    : `https://api.github.com/repos/${repo}/issues/${pr}/comments`;
  const method = existingId ? 'PATCH' : 'POST';
  const res = await fetcher(endpoint, {
    method,
    headers,
    body: JSON.stringify({ body }),
  });
  if (!res.ok) throw new Error(`${method} PR comment failed: HTTP ${res.status}`);
};

export const formatPreviewComment = ({
  mode,
  pr,
  sha,
  channel,
  fingerprint,
  buildState,
  buildStatus,
  buildUrl,
  updateUrl,
  qrUrl,
}) => {
  let buildLine = '';
  switch (buildState) {
    case 'existing':
      buildLine =
        buildStatus === 'FINISHED'
          ? `Native code matches an existing dev build ([install page](${buildUrl})), so this change ships as an OTA update.`
          : `A dev build for this native code is already running ([build page](${buildUrl})). Install it once it finishes.`;
      break;
    case 'started':
      buildLine = `Native code changed, so a new dev build started ([build page](${buildUrl})). It takes about 6 minutes, longer if another build is queued. Open that page on your iPhone to install it, then the OTA update below applies.`;
      break;
    case 'failed':
      buildLine =
        "Native code changed, but a new dev build could not start (often the EAS free plan's monthly iOS builds are used up). The update below needs a dev build made from this commit; see the run log.";
      break;
    case 'skipped':
      buildLine =
        'Native code changed, but builds are off for this run, so nothing new is installable until someone builds it.';
      break;
    case 'deferred':
      buildLine =
        'This PR needs a new dev build now that staging is merged in. To save EAS builds, one starts with the next push to this PR, or add the `dev-build` label to start it now.';
      break;
    default:
      buildLine = '';
  }

  let howto =
    'UT Dining (Dev) on the staging channel downloads it at the next launch and runs it on the launch after that, or right away from QA Menu > **Check for Update**.';
  if (mode === 'pr') {
    howto = `In **UT Dining (Dev)**, open Settings > Developer > QA Menu and tap this PR under **PR Previews**, or scan the code below with the iPhone camera (it opens \`ut-dining-dev://preview/${pr}\`). **Back to Staging** returns to the staging channel.`;
    if (qrUrl) {
      howto = `${howto}\n\n<img src="${qrUrl}" width="180" alt="QR code that opens PR ${pr} in UT Dining (Dev)">`;
    }
  }

  return `${MARKER}\n**Mobile preview**\n\n${buildLine}\n\nOTA update for \`${sha}\` on channel \`${channel}\`: [update page](${updateUrl})\n${howto}\n\nFingerprint \`${fingerprint.slice(0, 12)}\` · dev Supabase · iOS only`;
};

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

export const mergeEntitlements = (targetEntitlements = {}, profileEntitlements = {}) => {
  const merged = { ...targetEntitlements };
  const requiredKeys = [
    'application-identifier',
    'com.apple.developer.team-identifier',
    'get-task-allow',
  ];
  for (const key of requiredKeys) {
    if (profileEntitlements[key] !== undefined) {
      merged[key] = profileEntitlements[key];
    }
  }
  if (profileEntitlements['beta-reports-active'] !== undefined) {
    merged['beta-reports-active'] = profileEntitlements['beta-reports-active'];
  }
  if (
    merged['aps-environment'] !== undefined &&
    profileEntitlements['aps-environment'] !== undefined
  ) {
    merged['aps-environment'] = profileEntitlements['aps-environment'];
  }
  return merged;
};

const readPlistAsJson = (plistPath) => {
  const raw = execFileSync('plutil', ['-convert', 'json', '-o', '-', plistPath], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  return JSON.parse(raw);
};

const writeJsonAsPlist = (obj, outPath) => {
  execFileSync('plutil', ['-convert', 'xml1', '-o', outPath, '--', '-'], {
    input: JSON.stringify(obj),
    encoding: 'utf8',
    stdio: ['pipe', 'ignore', 'pipe'],
  });
};

export const decodeProvisioningProfile = (profilePath) => {
  const plistXml = execFileSync('security', ['cms', '-D', '-i', profilePath], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const jsonText = execFileSync('plutil', ['-convert', 'json', '-o', '-', '--', '-'], {
    input: plistXml,
    encoding: 'utf8',
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  const parsed = JSON.parse(jsonText);
  return {
    uuid: parsed.UUID ?? '',
    name: parsed.Name ?? '',
    teamId: Array.isArray(parsed.TeamIdentifier) ? (parsed.TeamIdentifier[0] ?? '') : '',
    entitlements: parsed.Entitlements ?? {},
  };
};

export const mergeEntitlementsFiles = ({ target, profileJson, role, out }) => {
  const targetObj = target && existsSync(target) ? readPlistAsJson(target) : {};
  const profiles = JSON.parse(readFileSync(profileJson, 'utf8'));
  const profileEntry = profiles[role];
  if (!profileEntry?.entitlements) {
    throw new Error(`No decoded provisioning profile entitlements for role "${role}".`);
  }
  const merged = mergeEntitlements(targetObj, profileEntry.entitlements);
  writeJsonAsPlist(merged, out);
};

export const isNewerVersion = (currentVersion: string, candidateVersion: string): boolean => {
  const current = currentVersion.split('.').map(Number);
  const candidate = candidateVersion.split('.').map(Number);

  for (let i = 0; i < Math.max(current.length, candidate.length); i++) {
    const currentPart = current[i] || 0;
    const candidatePart = candidate[i] || 0;

    if (candidatePart > currentPart) return true;
    if (candidatePart < currentPart) return false;
  }

  return false;
};

const minorRelease = (version: string) => {
  const [major = '0', minor = '0'] = version.split('.');
  return `${major}.${minor}.0`;
};

export const isNewerRelease = (currentVersion: string, candidateVersion: string): boolean =>
  isNewerVersion(minorRelease(currentVersion), minorRelease(candidateVersion));

export const whatsNewVersion = (
  currentVersion: string,
  lastSeenVersion: string | null,
  entryVersions: readonly string[],
): string | null => {
  if (entryVersions.includes(currentVersion)) return currentVersion;
  const release = minorRelease(currentVersion);
  if (release === currentVersion || !entryVersions.includes(release)) return null;
  if (lastSeenVersion && !isNewerVersion(lastSeenVersion, release)) return null;
  return release;
};

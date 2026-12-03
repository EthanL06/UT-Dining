import { shareRedirectPath } from '~/utils/shareLink';

export function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  return shareRedirectPath(path) ?? path;
}

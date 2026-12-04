export interface UserCounts {
  day: number;
  week: number;
  month: number;
}

export type UserSpan = keyof UserCounts;

export interface VersionUsers extends UserCounts {
  version: string;
}

export interface UpdateUsers extends UserCounts {
  group: string;
  version: string;
  message: string;
  createdAt: string;
}

export interface UsersDay {
  date: string;
  users: number;
}

export interface PlatformUsers {
  label: string;
  users: number;
}

export type LaunchUsers =
  | { status: 'waiting' }
  | ({ status: 'ready'; platforms: PlatformUsers[] } & UserCounts);

export type AppUsers =
  | {
      status: 'ready';
      checkedAt: string;
      users: UserCounts;
      versions: VersionUsers[];
      updates: UpdateUsers[];
      daily: UsersDay[];
      launches: LaunchUsers;
    }
  | { status: 'not_configured'; missing: string[] }
  | { status: 'failed'; detail: string };

export type ReadyAppUsers = Extract<AppUsers, { status: 'ready' }>;

export const USER_SPAN_LABELS: Record<UserSpan, string> = {
  day: 'Last 24 Hours',
  week: 'Last 7 Days',
  month: 'Last 30 Days',
};

export interface VersionShare {
  version: string;
  users: number;
  percent: number;
}

const newestFirst = (a: string, b: string) =>
  b.localeCompare(a, 'en', { numeric: true, sensitivity: 'base' });

export const versionShares = (versions: VersionUsers[], span: UserSpan): VersionShare[] => {
  const total = versions.reduce((sum, version) => sum + version[span], 0);
  return versions
    .filter((version) => version[span] > 0)
    .sort((a, b) => newestFirst(a.version, b.version))
    .map((version) => ({
      version: version.version,
      users: version[span],
      percent: total === 0 ? 0 : Math.round((version[span] / total) * 1000) / 10,
    }));
};

export const formatUsers = (users: number) => users.toLocaleString('en-US');

export const formatPercentShare = (percent: number) =>
  `${percent >= 10 || Number.isInteger(percent) ? Math.round(percent) : percent.toFixed(1)}%`;

export const PLATFORM_NAMES: Record<string, string> = {
  ios: 'iPhone and iPad',
  android: 'Android',
};

export const platformName = (label: string) => PLATFORM_NAMES[label.toLowerCase()] ?? label;

export type AppUsersNotice =
  | { kind: 'none' }
  | { kind: 'setup'; text: string }
  | { kind: 'failed'; text: string }
  | { kind: 'empty'; text: string };

export const appUsersNotice = (users: AppUsers): AppUsersNotice => {
  switch (users.status) {
    case 'not_configured':
      return {
        kind: 'setup',
        text: `Add ${users.missing.join(', ')} to the admin-tools function secrets to see app users.`,
      };
    case 'failed':
      return { kind: 'failed', text: `Couldn't get app users from Expo. ${users.detail}` };
    case 'ready':
      return users.users.month === 0
        ? { kind: 'empty', text: 'No App Store app has opened in the last 30 days.' }
        : { kind: 'none' };
  }
};

export const LAUNCHES_WAITING_TEXT =
  'Phone types show up once an App Store build with Expo Insights is out.';

export const VERSIONS_FOOTER =
  'People who opened the App Store app, by app version. Versions before 2.0 don’t report.';

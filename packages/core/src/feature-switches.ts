export const FEATURE_SWITCHES = [
  {
    key: 'ratings',
    label: 'Dish Ratings',
    off: 'Hides scores and vote buttons, and the server stops taking votes.',
  },
  {
    key: 'favorite_alerts',
    label: 'Favorite Alerts',
    off: 'Hides the setting and the onboarding step, and the morning alerts stop sending.',
  },
  {
    key: 'live_activities',
    label: 'Live Activities',
    off: 'Hides Track Until Close and ends any Live Activity already running.',
  },
  {
    key: 'sharing',
    label: 'Sharing',
    off: 'Hides the Share buttons on dishes, menus and places.',
  },
  {
    key: 'crowd_levels',
    label: 'Crowd Levels',
    off: 'Hides How Busy on menus and Home, and the server stops taking crowd reports.',
  },
  {
    key: 'dining_events',
    label: 'Dining Events',
    off: 'Hides events on Home, the Events page and event alerts.',
  },
  {
    key: 'year_in_food',
    label: 'Year in Food',
    off: 'Hides the Year in Food story and its card on Home. Off until you turn it on.',
    defaultOn: false,
  },
] as const satisfies readonly { key: string; label: string; off: string; defaultOn?: boolean }[];

export type FeatureSwitch = (typeof FEATURE_SWITCHES)[number]['key'];

export type FeatureSwitches = Record<FeatureSwitch, boolean>;

export const FEATURE_DEFAULTS: FeatureSwitches = {
  ratings: true,
  favorite_alerts: true,
  live_activities: true,
  sharing: true,
  crowd_levels: true,
  dining_events: true,
  year_in_food: false,
};

export const isFeatureSwitch = (value: string): value is FeatureSwitch =>
  FEATURE_SWITCHES.some((item) => item.key === value);

const asObject = (value: unknown): Record<string, unknown> | null => {
  if (typeof value === 'string') {
    try {
      return asObject(JSON.parse(value));
    } catch {
      return null;
    }
  }
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
};

export const readFeatureSwitches = (value: unknown): FeatureSwitches => {
  const stored = asObject(value);
  const result = { ...FEATURE_DEFAULTS };
  if (!stored) return result;
  for (const { key } of FEATURE_SWITCHES) {
    if (typeof stored[key] === 'boolean') result[key] = stored[key];
  }
  return result;
};

export const withFeatureSwitch = (
  value: unknown,
  key: FeatureSwitch,
  enabled: boolean,
): Record<string, unknown> => {
  const others = Object.entries(asObject(value) ?? {}).filter(([name]) => name !== key);
  if (!isFeatureSwitch(key) || enabled === FEATURE_DEFAULTS[key]) {
    return Object.fromEntries(others);
  }
  return Object.fromEntries([...others, [key, enabled]]);
};

export const UPDATE_MESSAGE_MAX = 300;

export const cleanUpdateMessage = (value: string | null | undefined): string | null => {
  const text = value?.replace(/\s+/g, ' ').trim() ?? '';
  return text.length > 0 ? text.slice(0, UPDATE_MESSAGE_MAX) : null;
};

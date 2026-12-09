export const FAVORITE_ALERT_KIND = 'favorite';
export const MEAL_REMINDER_KIND = 'meal-reminder';
export const EVENT_ALERT_KIND = 'event-alert';
const NEARBY_KIND = 'nearby';

const PERSONAL_TYPE_NAMES: Record<string, string> = {
  [FAVORITE_ALERT_KIND]: 'Favorite Alert',
  [MEAL_REMINDER_KIND]: 'Meal Reminder',
  [EVENT_ALERT_KIND]: 'Event Alert',
};

export type InboxDestination =
  | { kind: 'skip' }
  | { kind: 'shared' }
  | { kind: 'personal'; personalKind: string };

export const inboxDestination = (
  data: Record<string, unknown> | null | undefined,
): InboxDestination => {
  const type = typeof data?.type === 'string' ? data.type : null;
  if (type === NEARBY_KIND) return { kind: 'skip' };
  if (type !== null && type in PERSONAL_TYPE_NAMES) return { kind: 'personal', personalKind: type };
  if (data?.audience === 'personal') return { kind: 'personal', personalKind: type ?? 'personal' };
  return { kind: 'shared' };
};

export interface InboxRow {
  id: string;
  title: string | null;
  body: string | null;
  redirect_url: string | null;
  type: string | null;
  sent_at: string | null;
  type_name: string | null;
}

export interface PersonalRow {
  id: string;
  title: string;
  body: string;
  redirect_url: string | null;
  kind: string;
  sent_at: string;
}

const sentTime = (row: { sent_at: string | null }) => {
  const time = row.sent_at ? Date.parse(row.sent_at) : Number.NaN;
  return Number.isNaN(time) ? 0 : time;
};

export const mergeInbox = (
  shared: InboxRow[],
  personal: PersonalRow[],
  typeNames: Record<string, string> = {},
): InboxRow[] => {
  const sharedIds = new Set(shared.map((row) => row.id));
  const personalRows = personal
    .filter((row) => !sharedIds.has(row.id))
    .map((row) => ({
      id: row.id,
      title: row.title,
      body: row.body,
      redirect_url: row.redirect_url,
      type: row.kind,
      sent_at: row.sent_at,
      type_name: PERSONAL_TYPE_NAMES[row.kind] ?? typeNames[row.kind] ?? null,
    }));
  return [...shared, ...personalRows].sort((a, b) => sentTime(b) - sentTime(a));
};

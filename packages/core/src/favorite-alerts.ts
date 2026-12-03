import { formatCentralDateKey, toCentralTime } from './central-time.ts';
import type { PublicHealth } from './service-status.ts';

export interface FavoriteAlertRun {
  ran_at: string;
  alert_date: string;
  devices: number;
  accepted: number;
  rejected: number;
  failed_batches: number;
  removed_tokens: number;
  errors: string[];
}

export interface FavoriteAlertStatus {
  latest: FavoriteAlertRun | null;
}

export interface FavoriteAlertCheck {
  health: PublicHealth;
  state: string;
  detail: string;
}

const RUN_DEADLINE = 915;

const day = (dateKey: string) => formatCentralDateKey(dateKey, { month: 'short', day: 'numeric' });

export const checkFavoriteAlerts = (
  status: FavoriteAlertStatus | null,
  now: Date = new Date(),
): FavoriteAlertCheck => {
  if (!status) {
    return {
      health: 'unknown',
      state: 'Unreadable',
      detail: 'favorite_alert_status did not answer. Apply the favorite_alert_runs migration.',
    };
  }
  const run = status.latest;
  if (!run) {
    return {
      health: 'unknown',
      state: 'No runs yet',
      detail: 'Runs show here once the favorite-alerts function and its Vault secrets are set up.',
    };
  }
  const sent = `${run.accepted} of ${run.devices} phone${run.devices === 1 ? '' : 's'}`;
  if (run.failed_batches > 0) {
    return {
      health: 'outage',
      state: 'Failed',
      detail: `${run.errors[0] ?? 'Expo did not accept a batch'}. Sent to ${sent}.`,
    };
  }
  if (run.errors.length > 0) {
    return {
      health: 'degraded',
      state: 'Sent with errors',
      detail: `${run.errors[0]}. Sent to ${sent}.`,
    };
  }
  const central = toCentralTime(now);
  if (run.alert_date < central.date && central.time >= RUN_DEADLINE) {
    return {
      health: 'degraded',
      state: 'No run today',
      detail: `The 8 AM run did not happen. The last run was for ${day(run.alert_date)}.`,
    };
  }
  return {
    health: 'operational',
    state: 'Sent',
    detail: `Sent to ${sent} for ${day(run.alert_date)}.`,
  };
};

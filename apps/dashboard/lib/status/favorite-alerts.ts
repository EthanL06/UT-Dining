import { toCentralTime } from '@ut-dining/core';
import type { Health } from './menu-health';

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
  health: Health;
  state: string;
  detail: string;
}

const RUN_DEADLINE = 915;

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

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
  const sent = `${plural(run.accepted, 'phone')} of ${run.devices}`;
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
      detail: `The 8 AM run did not happen. Last run was for ${run.alert_date}.`,
    };
  }
  return {
    health: 'operational',
    state: 'Sent',
    detail: `Sent to ${sent} for ${run.alert_date}.`,
  };
};

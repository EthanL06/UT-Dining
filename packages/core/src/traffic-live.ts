import { formatTrafficCount } from './traffic.ts';

export const LIVE_REFRESH_MS = 30_000;

export type LiveReport =
  | { status: 'ready'; checkedAt: string; people: number }
  | { status: 'not_configured'; missing: string[] }
  | { status: 'failed'; detail: string };

export type LiveQueryState =
  | { status: 'pending' }
  | { status: 'error' }
  | { status: 'success'; data: LiveReport };

export type LiveView =
  | { kind: 'loading' }
  | { kind: 'ready'; value: string; label: string }
  | { kind: 'unavailable'; value: string; label: string };

const UNAVAILABLE = '–';

export const liveView = (query: LiveQueryState): LiveView => {
  switch (query.status) {
    case 'pending':
      return { kind: 'loading' };
    case 'error':
      return { kind: 'unavailable', value: UNAVAILABLE, label: "Couldn't check right now" };
    case 'success':
      switch (query.data.status) {
        case 'ready':
          return {
            kind: 'ready',
            value: formatTrafficCount(query.data.people),
            label: query.data.people === 1 ? 'person in the app now' : 'people in the app now',
          };
        case 'not_configured':
          return {
            kind: 'unavailable',
            value: UNAVAILABLE,
            label: `Add ${query.data.missing.join(' and ')}`,
          };
        case 'failed':
          return { kind: 'unavailable', value: UNAVAILABLE, label: "Couldn't check right now" };
      }
  }
};

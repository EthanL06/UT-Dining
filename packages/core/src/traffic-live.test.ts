import { describe, expect, it } from 'vitest';
import { liveView } from './traffic-live.ts';

describe('liveView', () => {
  it('shows a skeleton until the first answer, then the count', () => {
    expect(liveView({ status: 'pending' })).toEqual({ kind: 'loading' });
    expect(
      liveView({
        status: 'success',
        data: { status: 'ready', checkedAt: '2026-12-07T19:30:00-06:00', people: 1234 },
      }),
    ).toEqual({ kind: 'ready', value: '1,234', label: 'people in the app now' });
    expect(
      liveView({
        status: 'success',
        data: { status: 'ready', checkedAt: '2026-12-07T19:30:00-06:00', people: 1 },
      }),
    ).toMatchObject({ label: 'person in the app now' });
  });

  it('says why there is no number', () => {
    expect(liveView({ status: 'error' })).toMatchObject({ kind: 'unavailable', value: '–' });
    expect(
      liveView({
        status: 'success',
        data: { status: 'not_configured', missing: ['ADMIN_POSTHOG_API_KEY'] },
      }),
    ).toMatchObject({ kind: 'unavailable', label: 'Add ADMIN_POSTHOG_API_KEY' });
  });
});

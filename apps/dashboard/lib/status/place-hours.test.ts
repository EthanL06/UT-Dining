import { describe, expect, it } from 'vitest';
import { describePlaceHours } from './place-hours';

const now = Date.parse('2026-12-10T08:00:00-06:00');
const checked = (unchecked: string[], checkedAt = '2026-12-10T01:10:00-06:00') =>
  ({ kind: 'checked', checkedAt, unchecked }) as const;

describe('describePlaceHours', () => {
  it('is operational when every place was read', () => {
    expect(describePlaceHours(checked([]), now)).toEqual({
      health: 'operational',
      description: 'Restaurant, café and food truck hours are up to date.',
    });
  });

  it('names the places whose hours could not be read', () => {
    expect(describePlaceHours(checked(['Pinch']), now)).toEqual({
      health: 'degraded',
      description: 'Hours for Pinch might be out of date.',
    });
    expect(describePlaceHours(checked(['Pinch', 'Gyro Delicious', 'Pinch']), now).description).toBe(
      'Hours for Pinch and Gyro Delicious might be out of date.',
    );
    expect(describePlaceHours(checked(['A', 'B', 'C']), now).description).toBe(
      'Hours for A, B and C might be out of date.',
    );
  });

  it('counts places once there are too many to name', () => {
    expect(describePlaceHours(checked(['A', 'B', 'C', 'D']), now).description).toBe(
      'Hours for 4 places might be out of date.',
    );
  });

  it('flags a check that stopped running, in Central time', () => {
    expect(describePlaceHours(checked([], '2026-12-08T18:30:00-06:00'), now)).toEqual({
      health: 'degraded',
      description: 'We last checked restaurant and food truck hours on Dec 8.',
    });
  });

  it('never claims an outage, only unknown when there is no check', () => {
    expect(describePlaceHours({ kind: 'unavailable' }, now)).toEqual({
      health: 'unknown',
      description: "We couldn't check place hours just now.",
    });
  });
});

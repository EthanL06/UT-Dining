import { describe, expect, it } from 'vitest';
import { parseTrafficMetric, parseTrafficParams, trafficSearch } from './traffic-utils';

const TODAY = '2026-12-04';

describe('parseTrafficParams', () => {
  it('starts on the last 7 days by hour', () => {
    expect(parseTrafficParams({}, TODAY)).toEqual({ range: '7d', interval: 'hour', place: null });
  });

  it('keeps a valid custom span and fixes its interval', () => {
    expect(
      parseTrafficParams(
        { range: 'custom', from: '2026-10-01', to: '2026-10-31', interval: 'hour' },
        TODAY,
      ),
    ).toEqual({
      range: 'custom',
      interval: 'day',
      from: '2026-10-01',
      to: '2026-10-31',
      place: null,
    });
  });

  it('drops a custom span that ends in the future', () => {
    expect(
      parseTrafficParams({ range: 'custom', from: '2026-12-01', to: '2026-12-09' }, TODAY),
    ).toEqual({
      range: '7d',
      interval: 'hour',
      place: null,
    });
  });

  it('reads the place and the metric', () => {
    expect(parseTrafficParams({ range: '90d', place: ['J2 Dining'] }, TODAY)).toEqual({
      range: '90d',
      interval: 'day',
      place: 'J2 Dining',
    });
    expect(parseTrafficMetric({ metric: 'web' })).toBe('web');
    expect(parseTrafficMetric({ metric: 'nope' })).toBe('people');
  });
});

describe('trafficSearch', () => {
  it('writes only what is needed', () => {
    expect(trafficSearch({ range: '30d', interval: 'week', place: null }, 'people')).toBe(
      '?range=30d&interval=week',
    );
    expect(
      trafficSearch(
        {
          range: 'custom',
          interval: 'day',
          from: '2026-10-01',
          to: '2026-10-31',
          place: 'J2 Dining',
        },
        'views',
      ),
    ).toBe('?range=custom&interval=day&from=2026-10-01&to=2026-10-31&place=J2+Dining&metric=views');
  });
});

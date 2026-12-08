import { describe, expect, it } from 'vitest';
import {
  cleanUpdateMessage,
  FEATURE_DEFAULTS,
  isFeatureSwitch,
  readFeatureSwitches,
  UPDATE_MESSAGE_MAX,
  withFeatureSwitch,
} from './feature-switches.ts';

describe('readFeatureSwitches', () => {
  it('uses each default when nothing is stored', () => {
    expect(readFeatureSwitches(null)).toEqual(FEATURE_DEFAULTS);
    expect(readFeatureSwitches(undefined)).toEqual(FEATURE_DEFAULTS);
    expect(readFeatureSwitches({})).toEqual(FEATURE_DEFAULTS);
  });

  it('turns a feature off only for an explicit false', () => {
    expect(readFeatureSwitches({ ratings: false, sharing: 'false', live_activities: 0 })).toEqual({
      ...FEATURE_DEFAULTS,
      ratings: false,
    });
  });

  it('reads the JSON text the app keeps in SQLite', () => {
    expect(readFeatureSwitches('{"favorite_alerts":false}')).toEqual({
      ...FEATURE_DEFAULTS,
      favorite_alerts: false,
    });
  });

  it('keeps Year in Food off until it is turned on', () => {
    expect(readFeatureSwitches({}).year_in_food).toBe(false);
    expect(readFeatureSwitches({ year_in_food: true }).year_in_food).toBe(true);
    expect(readFeatureSwitches({ year_in_food: 'true' }).year_in_food).toBe(false);
  });

  it('keeps the defaults for broken or unexpected values', () => {
    expect(readFeatureSwitches('not json')).toEqual(FEATURE_DEFAULTS);
    expect(readFeatureSwitches([false])).toEqual(FEATURE_DEFAULTS);
    expect(readFeatureSwitches({ unknown_feature: false })).toEqual(FEATURE_DEFAULTS);
  });
});

describe('withFeatureSwitch', () => {
  it('stores false to turn a feature off and removes the key to turn it on', () => {
    const off = withFeatureSwitch({}, 'sharing', false);
    expect(off).toEqual({ sharing: false });
    expect(withFeatureSwitch(off, 'sharing', true)).toEqual({});
  });

  it('keeps the other switches', () => {
    expect(withFeatureSwitch({ ratings: false, future: false }, 'sharing', false)).toEqual({
      ratings: false,
      future: false,
      sharing: false,
    });
  });
});

describe('withFeatureSwitch for a switch that starts off', () => {
  it('stores true to turn it on and removes the key to turn it off', () => {
    const on = withFeatureSwitch({}, 'year_in_food', true);
    expect(on).toEqual({ year_in_food: true });
    expect(withFeatureSwitch(on, 'year_in_food', false)).toEqual({});
  });
});

describe('isFeatureSwitch', () => {
  it('knows the switch names', () => {
    expect(isFeatureSwitch('live_activities')).toBe(true);
    expect(isFeatureSwitch('Live Activities')).toBe(false);
  });
});

describe('cleanUpdateMessage', () => {
  it('trims and collapses whitespace, and treats blank as no message', () => {
    expect(cleanUpdateMessage('  Fixes a crash\n on the map.  ')).toBe('Fixes a crash on the map.');
    expect(cleanUpdateMessage('   ')).toBeNull();
    expect(cleanUpdateMessage(null)).toBeNull();
  });

  it('caps the length', () => {
    expect(cleanUpdateMessage('a'.repeat(400))?.length).toBe(UPDATE_MESSAGE_MAX);
  });
});

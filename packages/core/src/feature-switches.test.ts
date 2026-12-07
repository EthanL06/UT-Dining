import { describe, expect, it } from 'vitest';
import {
  ALL_FEATURES_ON,
  cleanUpdateMessage,
  isFeatureSwitch,
  readFeatureSwitches,
  UPDATE_MESSAGE_MAX,
  withFeatureSwitch,
} from './feature-switches.ts';

describe('readFeatureSwitches', () => {
  it('turns every feature on when nothing is stored', () => {
    expect(readFeatureSwitches(null)).toEqual(ALL_FEATURES_ON);
    expect(readFeatureSwitches(undefined)).toEqual(ALL_FEATURES_ON);
    expect(readFeatureSwitches({})).toEqual(ALL_FEATURES_ON);
  });

  it('turns a feature off only for an explicit false', () => {
    expect(readFeatureSwitches({ ratings: false, sharing: 'false', live_activities: 0 })).toEqual({
      ...ALL_FEATURES_ON,
      ratings: false,
    });
  });

  it('reads the JSON text the app keeps in SQLite', () => {
    expect(readFeatureSwitches('{"favorite_alerts":false}')).toEqual({
      ...ALL_FEATURES_ON,
      favorite_alerts: false,
    });
  });

  it('keeps every feature on for broken or unexpected values', () => {
    expect(readFeatureSwitches('not json')).toEqual(ALL_FEATURES_ON);
    expect(readFeatureSwitches([false])).toEqual(ALL_FEATURES_ON);
    expect(readFeatureSwitches({ unknown_feature: false })).toEqual(ALL_FEATURES_ON);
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

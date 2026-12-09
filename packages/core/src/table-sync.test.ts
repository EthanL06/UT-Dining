import { describe, expect, it } from 'vitest';
import { localTableVersion, parseSyncTableVersions, planTableSync } from './table-sync.ts';

const remote = { places: 'p1', app_information: 'a1', inbox: 'i1', dish_scores: 's1' };
const synced = {
  places: localTableVersion(3, 'p1'),
  app_information: localTableVersion(3, 'a1'),
  inbox: localTableVersion(3, 'i1'),
  dish_scores: localTableVersion(3, 's1'),
};
const base = { remote, synced, schemaVersion: 3, force: false, hasPlaces: true };

describe('parseSyncTableVersions', () => {
  it('keeps known groups with a version', () => {
    expect(parseSyncTableVersions({ ...remote, extra: 'x', inbox: null })).toEqual({
      places: 'p1',
      app_information: 'a1',
      dish_scores: 's1',
    });
  });

  it('rejects anything that is not an object', () => {
    expect(parseSyncTableVersions(null)).toBeNull();
    expect(parseSyncTableVersions(['p1'])).toBeNull();
    expect(parseSyncTableVersions('p1')).toBeNull();
  });
});

describe('planTableSync', () => {
  it('downloads nothing when every version matches', () => {
    expect(planTableSync(base)).toEqual([]);
  });

  it('downloads only the groups that changed', () => {
    expect(planTableSync({ ...base, remote: { ...remote, inbox: 'i2' } })).toEqual(['inbox']);
  });

  it('downloads everything when the versions did not load', () => {
    expect(planTableSync({ ...base, remote: null })).toEqual([
      'places',
      'app_information',
      'inbox',
      'dish_scores',
    ]);
  });

  it('downloads a group the server left out', () => {
    const { dish_scores: _, ...rest } = remote;
    expect(planTableSync({ ...base, remote: rest })).toEqual(['dish_scores']);
  });

  it('downloads everything after the local schema changed', () => {
    expect(planTableSync({ ...base, schemaVersion: 4 })).toHaveLength(4);
  });

  it('downloads everything when forced', () => {
    expect(planTableSync({ ...base, force: true })).toHaveLength(4);
  });

  it('downloads the places when the saved copy is gone', () => {
    expect(planTableSync({ ...base, hasPlaces: false })).toEqual(['places']);
  });

  it('only plans the groups asked for', () => {
    expect(planTableSync({ ...base, remote: null, groups: ['places', 'dish_scores'] })).toEqual([
      'places',
      'dish_scores',
    ]);
  });
});

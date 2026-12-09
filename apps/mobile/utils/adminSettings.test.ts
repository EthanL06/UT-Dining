import { FEATURE_DEFAULTS } from '@ut-dining/core';
import { describe, expect, it } from 'vitest';
import {
  changedSwitchLabels,
  checkDraft,
  type ServerSettings,
  toDraft,
  toServerSettings,
} from './adminSettings';

const settings: ServerSettings = toServerSettings({
  id: 'row-1',
  feature_switches: { sharing: false, retired_switch: true },
  update_message: null,
  min_dish_ratings: 3,
  app_version: '2.1.0',
});

describe('toServerSettings', () => {
  it('fills switches the row leaves out with their defaults', () => {
    expect(settings.switches).toEqual({ ...FEATURE_DEFAULTS, sharing: false });
    expect(toDraft(settings)).toEqual({
      switches: settings.switches,
      updateMessage: '',
      minRatings: '3',
    });
  });
});

describe('checkDraft', () => {
  it('reports nothing to save for an untouched draft', () => {
    expect(checkDraft(settings, toDraft(settings))).toEqual({ kind: 'unchanged' });
  });

  it('treats whitespace in the update message as no message', () => {
    expect(checkDraft(settings, { ...toDraft(settings), updateMessage: '   ' })).toEqual({
      kind: 'unchanged',
    });
  });

  it('keeps stored switches it does not know and drops ones set back to default', () => {
    const draft = toDraft(settings);
    const check = checkDraft(settings, {
      ...draft,
      switches: { ...draft.switches, sharing: true, ratings: false, year_in_food: true },
    });
    expect(check).toEqual({
      kind: 'ok',
      changes: {
        feature_switches: { retired_switch: true, ratings: false, year_in_food: true },
      },
    });
  });

  it('saves a cleaned update message and a new minimum together', () => {
    const check = checkDraft(settings, {
      ...toDraft(settings),
      updateMessage: '  Menus   load faster now.  ',
      minRatings: ' 10 ',
    });
    expect(check).toEqual({
      kind: 'ok',
      changes: { update_message: 'Menus load faster now.', min_dish_ratings: 10 },
    });
  });

  it('clears a saved update message', () => {
    const saved = { ...settings, updateMessage: 'Update for new menus.' };
    expect(checkDraft(saved, toDraft(settings))).toEqual({
      kind: 'ok',
      changes: { update_message: null },
    });
  });

  it.each(['0', '', '2.5', '-1', 'ten', '1001'])('rejects %j as a minimum', (minRatings) => {
    expect(checkDraft(settings, { ...toDraft(settings), minRatings }).kind).toBe('invalid');
  });
});

describe('changedSwitchLabels', () => {
  it('names each switch that changed and where it ends up', () => {
    const draft = toDraft(settings);
    expect(
      changedSwitchLabels(settings, {
        ...draft,
        switches: { ...draft.switches, ratings: false, sharing: true },
      }),
    ).toEqual(['Dish Ratings off', 'Sharing on']);
  });
});

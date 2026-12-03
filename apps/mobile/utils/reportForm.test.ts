import { describe, expect, it } from 'vitest';
import {
  canSend,
  detailChoices,
  initialReportForm,
  NOTE_LIMIT,
  parseReportTarget,
  type ReportAction,
  type ReportForm,
  reportFormReducer,
  reportHeading,
  reportKinds,
  reportPayload,
  reportRouteParams,
} from './reportForm';

const run = (form: ReportForm, ...actions: ReportAction[]) =>
  actions.reduce(reportFormReducer, form);

describe('reportKinds', () => {
  it('offers Menu only for places with menus', () => {
    expect(reportKinds(true).map((kind) => kind.id)).toContain('menu');
    expect(reportKinds(false).map((kind) => kind.id)).toEqual([
      'hours',
      'open_closed',
      'place',
      'other',
    ]);
  });
});

describe('initialReportForm', () => {
  it('starts a place report with nothing picked', () => {
    expect(initialReportForm('place').step).toMatchObject({ kind: 'editing', report: null });
  });

  it('starts menu and dish reports on the menu details', () => {
    expect(initialReportForm('menu').step).toMatchObject({ kind: 'editing', report: 'menu' });
    expect(initialReportForm('dish').step).toMatchObject({ kind: 'editing', report: 'menu' });
  });
});

describe('reportHeading', () => {
  it('names the place only for place reports', () => {
    expect(reportHeading('place', 'J2')).toBe("What's wrong at J2?");
    expect(reportHeading('dish', 'J2')).toBe("What's wrong with this dish?");
  });
});

describe('reportFormReducer', () => {
  it('needs a choice or a note before sending', () => {
    const form = run(initialReportForm('place'), { type: 'pickKind', report: 'hours' });
    expect(canSend(form)).toBe(false);
    expect(canSend(run(form, { type: 'editNote', note: '   ' }))).toBe(false);
    expect(canSend(run(form, { type: 'editNote', note: 'Closed at 7' }))).toBe(true);
    expect(canSend(run(form, { type: 'pickDetail', detail: 'closes_earlier' }))).toBe(true);
  });

  it('needs a kind before anything can be sent', () => {
    const form = run(initialReportForm('place'), { type: 'editNote', note: 'Closed at 7' });
    expect(canSend(form)).toBe(false);
    expect(reportPayload(form)).toBeNull();
    expect(canSend(run(form, { type: 'pickKind', report: 'hours' }))).toBe(true);
  });

  it('clears the detail but keeps the note when the kind changes', () => {
    const form = run(
      initialReportForm('place'),
      { type: 'pickKind', report: 'hours' },
      { type: 'pickDetail', detail: 'closes_earlier' },
      { type: 'editNote', note: 'Sign says 7' },
      { type: 'pickKind', report: 'place' },
    );
    expect(form.step).toMatchObject({ report: 'place', detail: null, note: 'Sign says 7' });
  });

  it('keeps menu and dish reports on the menu kind', () => {
    const dish = initialReportForm('dish');
    expect(run(dish, { type: 'pickKind', report: 'hours' })).toBe(dish);
  });

  it('caps the note at the limit', () => {
    const form = run(initialReportForm('menu'), { type: 'editNote', note: 'a'.repeat(400) });
    expect(form.step.kind === 'editing' && form.step.note.length).toBe(NOTE_LIMIT);
  });

  it('treats a duplicate like a sent report', () => {
    const sending = run(
      initialReportForm('menu'),
      { type: 'pickDetail', detail: 'not_served' },
      { type: 'submit' },
    );
    expect(sending.step).toMatchObject({ send: 'sending' });
    expect(run(sending, { type: 'result', outcome: 'duplicate' }).step).toEqual({ kind: 'sent' });
    expect(run(sending, { type: 'result', outcome: 'sent' }).step).toEqual({ kind: 'sent' });
  });

  it('blocks sending again after the daily limit', () => {
    const limited = run(
      initialReportForm('menu'),
      { type: 'pickDetail', detail: 'not_served' },
      { type: 'submit' },
      { type: 'result', outcome: 'limited' },
    );
    expect(limited.step).toMatchObject({ send: 'limited' });
    expect(canSend(limited)).toBe(false);
    expect(run(limited, { type: 'submit' })).toBe(limited);
  });

  it('lets a failed send try again', () => {
    const failed = run(
      initialReportForm('menu'),
      { type: 'pickDetail', detail: 'not_served' },
      { type: 'submit' },
      { type: 'result', outcome: 'failed' },
    );
    expect(canSend(failed)).toBe(true);
    expect(run(failed, { type: 'pickDetail', detail: 'other' }).step).toMatchObject({
      send: 'idle',
    });
  });

  it('ignores edits while sending', () => {
    const sending = run(
      initialReportForm('menu'),
      { type: 'pickDetail', detail: 'not_served' },
      { type: 'submit' },
    );
    expect(run(sending, { type: 'pickDetail', detail: 'other' })).toBe(sending);
    expect(run(sending, { type: 'editNote', note: 'x' })).toBe(sending);
  });
});

describe('reportPayload', () => {
  it('collapses spaces and drops an empty note', () => {
    const form = run(
      initialReportForm('menu'),
      { type: 'pickDetail', detail: 'other' },
      { type: 'editNote', note: '  no   tofu\n tonight ' },
    );
    expect(reportPayload(form)).toEqual({ kind: 'menu', detail: 'other', note: 'no tofu tonight' });
    expect(reportPayload(run(form, { type: 'editNote', note: ' ' }))?.note).toBeNull();
  });

  it('has a choice for every kind except Something Else', () => {
    expect(detailChoices('other', 'place')).toEqual([]);
    expect(detailChoices('hours', 'place').length).toBeGreaterThan(0);
    expect(detailChoices('menu', 'dish').map((choice) => choice.id)).toContain('nutrition');
  });
});

describe('detailChoices', () => {
  it('keeps dish choices short so they share lines', () => {
    expect(detailChoices('menu', 'dish').map((choice) => choice.label)).toEqual([
      'Nutrition',
      'Allergens',
      'Not being served',
      'Something else',
    ]);
    expect(detailChoices('menu', 'menu')[0]?.label).toBe("A dish isn't being served");
  });
});

describe('report route', () => {
  it('round-trips a dish report through route params', () => {
    const target = {
      location: 'J2 Dining',
      start: 'dish' as const,
      foodName: 'Tofu Bowl',
      date: '2026-12-03',
      meal: 'Lunch',
    };
    expect(parseReportTarget(reportRouteParams(target))).toEqual(target);
  });

  it('leaves out empty optional params', () => {
    expect(reportRouteParams({ location: 'Jester Java', start: 'place' })).toEqual({
      location: 'Jester Java',
      start: 'place',
    });
  });

  it('rejects a missing place or an unknown start', () => {
    expect(parseReportTarget({ start: 'place' })).toBeNull();
    expect(parseReportTarget({ location: 'J2 Dining', start: 'hall' })).toBeNull();
    expect(parseReportTarget({ location: ['J2 Dining'], start: ['menu'] })).toEqual({
      location: 'J2 Dining',
      start: 'menu',
      foodName: undefined,
      date: undefined,
      meal: undefined,
    });
  });
});

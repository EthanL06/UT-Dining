import { describe, expect, it } from 'vitest';
import {
  canGoBack,
  canSend,
  detailChoices,
  initialReportForm,
  NOTE_LIMIT,
  type ReportAction,
  type ReportForm,
  reportFormReducer,
  reportKinds,
  reportPayload,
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
  it('starts a place report by choosing what is wrong', () => {
    expect(initialReportForm('place').step).toEqual({ kind: 'choosing' });
  });

  it('starts menu and dish reports on the menu details', () => {
    expect(initialReportForm('menu').step).toMatchObject({ kind: 'editing', report: 'menu' });
    expect(initialReportForm('dish').step).toMatchObject({ kind: 'editing', report: 'menu' });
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

  it('goes back to the reasons from a place report but not from a dish', () => {
    const place = run(initialReportForm('place'), { type: 'pickKind', report: 'place' });
    expect(canGoBack(place)).toBe(true);
    expect(run(place, { type: 'back' }).step).toEqual({ kind: 'choosing' });
    const dish = initialReportForm('dish');
    expect(canGoBack(dish)).toBe(false);
    expect(run(dish, { type: 'back' })).toBe(dish);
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

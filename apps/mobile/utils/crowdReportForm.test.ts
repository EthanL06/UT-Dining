import { describe, expect, it } from 'vitest';
import { canSendCrowdReport, crowdSheetReducer, initialCrowdStep } from './crowdReportForm';

const report = crowdSheetReducer(initialCrowdStep, { type: 'startReport' });

describe('crowdSheetReducer', () => {
  it('needs a level before it can send', () => {
    expect(canSendCrowdReport(report)).toBe(false);
    const picked = crowdSheetReducer(report, { type: 'pickLevel', level: 3 });
    expect(canSendCrowdReport(picked)).toBe(true);
  });

  it('lets the line be picked and unpicked', () => {
    const line = crowdSheetReducer(report, { type: 'pickLine', line: 10 });
    expect(line).toMatchObject({ line: 10 });
    expect(crowdSheetReducer(line, { type: 'pickLine', line: 10 })).toMatchObject({ line: null });
  });

  it('goes back to the overview after a sent report', () => {
    const sending = crowdSheetReducer(crowdSheetReducer(report, { type: 'pickLevel', level: 2 }), {
      type: 'submit',
    });
    expect(sending).toMatchObject({ send: 'sending' });
    expect(canSendCrowdReport(sending)).toBe(false);
    expect(crowdSheetReducer(sending, { type: 'cancel' })).toBe(sending);
    expect(crowdSheetReducer(sending, { type: 'result', outcome: 'sent' })).toEqual({
      kind: 'overview',
      justSent: true,
    });
  });

  it('stays on the form when the report was limited or failed', () => {
    const sending = crowdSheetReducer(crowdSheetReducer(report, { type: 'pickLevel', level: 1 }), {
      type: 'submit',
    });
    const limited = crowdSheetReducer(sending, { type: 'result', outcome: 'limited' });
    expect(limited).toMatchObject({ kind: 'report', level: 1, send: 'limited' });
    expect(crowdSheetReducer(limited, { type: 'pickLevel', level: 2 })).toMatchObject({
      send: 'idle',
    });
  });

  it('does not submit without a level', () => {
    expect(crowdSheetReducer(report, { type: 'submit' })).toBe(report);
  });
});

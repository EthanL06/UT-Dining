import type { CrowdLevel, LineMinutes } from '@ut-dining/core';

export type CrowdSend = 'idle' | 'sending' | 'limited' | 'failed';

export type CrowdSheetStep =
  | { kind: 'overview'; justSent: boolean }
  | { kind: 'report'; level: CrowdLevel | null; line: LineMinutes | null; send: CrowdSend };

export type CrowdSheetAction =
  | { type: 'startReport' }
  | { type: 'cancel' }
  | { type: 'pickLevel'; level: CrowdLevel }
  | { type: 'pickLine'; line: LineMinutes }
  | { type: 'submit' }
  | { type: 'result'; outcome: 'sent' | 'limited' | 'failed' };

export const initialCrowdStep: CrowdSheetStep = { kind: 'overview', justSent: false };

export const crowdSheetReducer = (
  step: CrowdSheetStep,
  action: CrowdSheetAction,
): CrowdSheetStep => {
  switch (action.type) {
    case 'startReport':
      return { kind: 'report', level: null, line: null, send: 'idle' };
    case 'cancel':
      return step.kind === 'report' && step.send === 'sending' ? step : initialCrowdStep;
    case 'pickLevel':
      if (step.kind !== 'report' || step.send === 'sending') return step;
      return { ...step, level: action.level, send: 'idle' };
    case 'pickLine':
      if (step.kind !== 'report' || step.send === 'sending') return step;
      return { ...step, line: step.line === action.line ? null : action.line, send: 'idle' };
    case 'submit':
      if (step.kind !== 'report' || step.level === null || step.send === 'sending') return step;
      return { ...step, send: 'sending' };
    case 'result':
      if (step.kind !== 'report') return step;
      if (action.outcome === 'sent') return { kind: 'overview', justSent: true };
      return { ...step, send: action.outcome };
  }
};

export const canSendCrowdReport = (step: CrowdSheetStep) =>
  step.kind === 'report' && step.level !== null && step.send !== 'sending';

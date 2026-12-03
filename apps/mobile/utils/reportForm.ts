import {
  DATA_REPORT_DETAIL_LABELS,
  DATA_REPORT_KIND_LABELS,
  DATA_REPORT_KINDS,
  type DataReportKind,
} from '@ut-dining/core';

export type ReportKind = DataReportKind;

export type ReportStart = 'place' | 'menu' | 'dish';

export type SendOutcome = 'sent' | 'duplicate' | 'limited' | 'failed';

export interface ReportChoice {
  id: string;
  label: string;
}

export interface ReportForm {
  start: ReportStart;
  step: ReportStep;
}

export type ReportStep =
  | { kind: 'choosing' }
  | {
      kind: 'editing';
      report: ReportKind;
      detail: string | null;
      note: string;
      send: 'idle' | 'sending' | 'limited' | 'failed';
    }
  | { kind: 'sent' };

export type ReportAction =
  | { type: 'pickKind'; report: ReportKind }
  | { type: 'back' }
  | { type: 'pickDetail'; detail: string }
  | { type: 'editNote'; note: string }
  | { type: 'submit' }
  | { type: 'result'; outcome: SendOutcome };

export const NOTE_LIMIT = 280;

export const reportKinds = (hasMenus: boolean): ReportChoice[] =>
  DATA_REPORT_KINDS.filter((kind) => hasMenus || kind !== 'menu').map((kind) => ({
    id: kind,
    label: DATA_REPORT_KIND_LABELS[kind],
  }));

const DETAIL_IDS: Record<ReportKind, string[]> = {
  hours: ['closes_earlier', 'opens_later', 'closed_today', 'other'],
  menu: ['not_served', 'missing_dish', 'wrong_meal', 'other'],
  open_closed: ['actually_closed', 'actually_open', 'other'],
  place: ['wrong_pin', 'wrong_address', 'wrong_photo', 'other'],
  other: [],
};

const DISH_DETAIL_IDS = ['nutrition', 'allergens', 'not_served', 'other'];

const MENU_LABELS: Record<string, string> = { not_served: "A dish isn't being served" };

export const detailChoices = (report: ReportKind, start: ReportStart): ReportChoice[] => {
  const ids = start === 'dish' ? DISH_DETAIL_IDS : DETAIL_IDS[report];
  return ids.map((id) => ({
    id,
    label:
      (start !== 'dish' && report === 'menu' ? MENU_LABELS[id] : undefined) ??
      DATA_REPORT_DETAIL_LABELS[id] ??
      id,
  }));
};

export const reportTitle = (report: ReportKind, start: ReportStart): string => {
  if (start === 'dish') return "What's wrong?";
  switch (report) {
    case 'hours':
      return 'Hours look wrong?';
    case 'menu':
      return 'Menu looks wrong?';
    case 'open_closed':
      return 'Open or closed?';
    case 'place':
      return 'Location or photo wrong?';
    case 'other':
      return "What's wrong?";
  }
};

const editing = (report: ReportKind): ReportStep => ({
  kind: 'editing',
  report,
  detail: null,
  note: '',
  send: 'idle',
});

export const initialReportForm = (start: ReportStart): ReportForm => {
  switch (start) {
    case 'place':
      return { start, step: { kind: 'choosing' } };
    case 'menu':
    case 'dish':
      return { start, step: editing('menu') };
  }
};

export const canGoBack = (form: ReportForm) =>
  form.start !== 'dish' && form.step.kind === 'editing' && form.step.send !== 'sending';

export const canSend = (form: ReportForm) => {
  const { step } = form;
  if (step.kind !== 'editing') return false;
  if (step.send === 'sending' || step.send === 'limited') return false;
  return step.detail !== null || step.note.trim() !== '';
};

export const reportFormReducer = (form: ReportForm, action: ReportAction): ReportForm => {
  const { step } = form;
  switch (action.type) {
    case 'pickKind':
      if (step.kind !== 'choosing') return form;
      return { ...form, step: editing(action.report) };
    case 'back':
      if (!canGoBack(form)) return form;
      return { ...form, step: { kind: 'choosing' } };
    case 'pickDetail':
      if (step.kind !== 'editing' || step.send === 'sending') return form;
      return {
        ...form,
        step: { ...step, detail: action.detail, send: step.send === 'failed' ? 'idle' : step.send },
      };
    case 'editNote':
      if (step.kind !== 'editing' || step.send === 'sending') return form;
      return { ...form, step: { ...step, note: action.note.slice(0, NOTE_LIMIT) } };
    case 'submit':
      if (!canSend(form) || step.kind !== 'editing') return form;
      return { ...form, step: { ...step, send: 'sending' } };
    case 'result':
      if (step.kind !== 'editing' || step.send !== 'sending') return form;
      switch (action.outcome) {
        case 'sent':
        case 'duplicate':
          return { ...form, step: { kind: 'sent' } };
        case 'limited':
          return { ...form, step: { ...step, send: 'limited' } };
        case 'failed':
          return { ...form, step: { ...step, send: 'failed' } };
      }
  }
};

export const reportPayload = (form: ReportForm) => {
  const { step } = form;
  if (step.kind !== 'editing') return null;
  const note = step.note.replace(/\s+/g, ' ').trim();
  return {
    kind: step.report,
    detail: step.detail,
    note: note === '' ? null : note,
  };
};

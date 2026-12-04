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

export type SendState = 'idle' | 'sending' | 'limited' | 'failed';

export type ReportStep =
  | {
      kind: 'editing';
      report: ReportKind | null;
      detail: string | null;
      note: string;
      send: SendState;
    }
  | { kind: 'sent' };

export type ReportAction =
  | { type: 'pickKind'; report: ReportKind }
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

const DISH_LABELS: Record<string, string> = {
  nutrition: 'Nutrition',
  allergens: 'Allergens',
  not_served: 'Not being served',
};

export const detailChoices = (report: ReportKind, start: ReportStart): ReportChoice[] => {
  const ids = start === 'dish' ? DISH_DETAIL_IDS : DETAIL_IDS[report];
  return ids.map((id) => ({
    id,
    label:
      (start === 'dish' ? DISH_LABELS[id] : undefined) ??
      (report === 'menu' ? MENU_LABELS[id] : undefined) ??
      DATA_REPORT_DETAIL_LABELS[id] ??
      id,
  }));
};

export const reportHeading = (start: ReportStart, placeName: string): string => {
  switch (start) {
    case 'place':
      return `What's wrong at ${placeName}?`;
    case 'menu':
      return "What's wrong with this menu?";
    case 'dish':
      return "What's wrong with this dish?";
  }
};

export const initialReportForm = (start: ReportStart): ReportForm => ({
  start,
  step: {
    kind: 'editing',
    report: start === 'place' ? null : 'menu',
    detail: null,
    note: '',
    send: 'idle',
  },
});

export const canSend = (form: ReportForm) => {
  const { step } = form;
  if (step.kind !== 'editing') return false;
  if (step.send === 'sending' || step.send === 'limited') return false;
  if (step.report === null) return false;
  return step.detail !== null || step.note.trim() !== '';
};

export const reportFormReducer = (form: ReportForm, action: ReportAction): ReportForm => {
  const { step } = form;
  switch (action.type) {
    case 'pickKind':
      if (step.kind !== 'editing' || step.send === 'sending' || form.start !== 'place') return form;
      if (step.report === action.report) return form;
      return {
        ...form,
        step: {
          ...step,
          report: action.report,
          detail: null,
          send: step.send === 'failed' ? 'idle' : step.send,
        },
      };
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
  if (step.kind !== 'editing' || step.report === null) return null;
  const note = step.note.replace(/\s+/g, ' ').trim();
  return {
    kind: step.report,
    detail: step.detail,
    note: note === '' ? null : note,
  };
};

export interface ReportTarget {
  location: string;
  start: ReportStart;
  foodName?: string;
  date?: string;
  meal?: string;
}

type RouteParam = string | string[] | undefined;

const firstParam = (value: RouteParam) => {
  const first = Array.isArray(value) ? value[0] : value;
  return first ? first : undefined;
};

const REPORT_STARTS: readonly ReportStart[] = ['place', 'menu', 'dish'];

export const reportRouteParams = (target: ReportTarget): Record<string, string> => {
  const params: Record<string, string> = { location: target.location, start: target.start };
  if (target.foodName) params.foodName = target.foodName;
  if (target.date) params.date = target.date;
  if (target.meal) params.meal = target.meal;
  return params;
};

export const parseReportTarget = (params: Record<string, RouteParam>): ReportTarget | null => {
  const location = firstParam(params.location);
  const start = REPORT_STARTS.find((value) => value === firstParam(params.start));
  if (!location || !start) return null;
  return {
    location,
    start,
    foodName: firstParam(params.foodName),
    date: firstParam(params.date),
    meal: firstParam(params.meal),
  };
};

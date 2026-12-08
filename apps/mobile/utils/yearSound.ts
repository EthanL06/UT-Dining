import type { YearCardId } from '@ut-dining/core/year-in-food';

export type YearSound = {
  cardShown: (card: YearCardId) => void;
  pause: () => void;
  resume: () => void;
  stop: () => void;
};

const nothing = () => undefined;

export const SILENT: YearSound = {
  cardShown: nothing,
  pause: nothing,
  resume: nothing,
  stop: nothing,
};

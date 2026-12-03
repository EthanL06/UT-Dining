import { isPaymentMethod, type PaymentMethod } from '@ut-dining/core';
import type { Place } from './mapPlaces';

export type PayWith = 'any' | Extract<PaymentMethod, 'Dine In Dollars' | 'Cash'>;

export const PAY_WITH_OPTIONS: readonly { id: PayWith; title: string }[] = [
  { id: 'any', title: 'Any Payment' },
  { id: 'Dine In Dollars', title: 'Dine In Dollars' },
  { id: 'Cash', title: 'Cash' },
];

export const isPayWith = (value: string): value is PayWith =>
  PAY_WITH_OPTIONS.some((option) => option.id === value);

export const payWithLabel = (payWith: PayWith) => (payWith === 'any' ? 'Pay with' : payWith);

export const paymentMethodsOf = (value: unknown): PaymentMethod[] =>
  Array.isArray(value)
    ? value.filter(
        (method): method is PaymentMethod => typeof method === 'string' && isPaymentMethod(method),
      )
    : [];

export type MapFilters = { chips: ReadonlySet<string>; payWith: PayWith };

export const filterPlaces = <T extends Place>(places: T[], { chips, payWith }: MapFilters): T[] => {
  const types = [...chips].filter((id) => id !== 'open');
  return places.filter(
    (place) =>
      (!chips.has('open') || place.isOpen) &&
      (types.length === 0 || types.includes(place.type)) &&
      (payWith === 'any' || place.paymentMethods.includes(payWith)),
  );
};

export const emptyFiltersTitle = ({ chips, payWith }: MapFilters) => {
  const open = chips.has('open');
  if (payWith === 'any') return open ? 'Nothing open matches these filters' : 'No places match';
  return open ? `Nothing open takes ${payWith} right now` : `None of these places take ${payWith}`;
};

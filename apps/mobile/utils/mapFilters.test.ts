import { describe, expect, it } from 'vitest';
import {
  emptyFiltersTitle,
  filterPlaces,
  isPayWith,
  paymentMethodsOf,
  payWithLabel,
} from './mapFilters';
import type { Place } from './mapPlaces';

const place = (
  name: string,
  type: string,
  isOpen: boolean,
  paymentMethods: Place['paymentMethods'],
): Place => ({
  name,
  address: '',
  description: '',
  coordinates: null,
  type,
  hasMenu: false,
  isOpen,
  status: '',
  paymentMethods,
});

const j2 = place('J2 Dining', 'Dining Hall', true, ['Credit/Debit', 'Dine In Dollars']);
const burrito = place('Burrito Factory', 'Food & Drink', true, ['Cash', 'Credit/Debit']);
const market = place('Jester City Market', 'Convenience Store', false, [
  'Cash',
  'Credit/Debit',
  'Dine In Dollars',
]);
const microwave = place('Microwave', 'microwave', true, []);
const all = [j2, burrito, market, microwave];

describe('filterPlaces', () => {
  it('keeps every place with no filters', () => {
    expect(filterPlaces(all, { chips: new Set(), payWith: 'any' })).toEqual(all);
  });

  it('keeps only places that take the picked payment', () => {
    expect(filterPlaces(all, { chips: new Set(), payWith: 'Dine In Dollars' })).toEqual([
      j2,
      market,
    ]);
    expect(filterPlaces(all, { chips: new Set(), payWith: 'Cash' })).toEqual([burrito, market]);
  });

  it('combines the payment with Open now and place types', () => {
    expect(filterPlaces(all, { chips: new Set(['open']), payWith: 'Dine In Dollars' })).toEqual([
      j2,
    ]);
    expect(filterPlaces(all, { chips: new Set(['Convenience Store']), payWith: 'Cash' })).toEqual([
      market,
    ]);
  });

  it('leaves out microwaves once a payment is picked', () => {
    expect(filterPlaces(all, { chips: new Set(['open']), payWith: 'Cash' })).toEqual([burrito]);
  });
});

describe('paymentMethodsOf', () => {
  it('keeps only known payment methods', () => {
    expect(paymentMethodsOf(['Cash', 'Bitcoin', 3, 'Dine In Dollars'])).toEqual([
      'Cash',
      'Dine In Dollars',
    ]);
  });

  it('reads anything else as no payment methods', () => {
    expect(paymentMethodsOf(null)).toEqual([]);
    expect(paymentMethodsOf('Cash')).toEqual([]);
  });
});

describe('payWith', () => {
  it('labels the chip with the pick', () => {
    expect(payWithLabel('any')).toBe('Pay with');
    expect(payWithLabel('Cash')).toBe('Cash');
  });

  it('accepts only menu options', () => {
    expect(isPayWith('Dine In Dollars')).toBe(true);
    expect(isPayWith('Credit/Debit')).toBe(false);
  });
});

describe('emptyFiltersTitle', () => {
  it('names the payment when one is picked', () => {
    expect(emptyFiltersTitle({ chips: new Set(['open']), payWith: 'Cash' })).toBe(
      'Nothing open takes Cash right now',
    );
    expect(emptyFiltersTitle({ chips: new Set(['Dining Hall']), payWith: 'Cash' })).toBe(
      'None of these places take Cash',
    );
  });

  it('keeps the old copy without a payment', () => {
    expect(emptyFiltersTitle({ chips: new Set(['open']), payWith: 'any' })).toBe(
      'Nothing open matches these filters',
    );
    expect(emptyFiltersTitle({ chips: new Set(), payWith: 'any' })).toBe('No places match');
  });
});

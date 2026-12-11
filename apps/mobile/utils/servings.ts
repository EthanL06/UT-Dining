export const MAX_SERVINGS = 99;

export type ServingsEntry =
  | { kind: 'set'; quantity: number }
  | { kind: 'remove' }
  | { kind: 'keep' };

export const parseServings = (input: string): ServingsEntry => {
  const trimmed = input.trim().replace(',', '.');
  if (trimmed === '' || !/^\d*\.?\d*$/.test(trimmed) || trimmed === '.') {
    return { kind: 'keep' };
  }
  const value = Number.parseFloat(trimmed);
  if (!Number.isFinite(value)) return { kind: 'keep' };
  const quantity = Math.min(Math.round(value * 100) / 100, MAX_SERVINGS);
  if (quantity <= 0) return { kind: 'remove' };
  return { kind: 'set', quantity };
};

export const servingsLabel = (quantity: number) =>
  quantity === 1 ? '1 serving' : `${quantity} servings`;

export type Range =
  | { kind: 'none' }
  | { kind: 'days'; from: string; to: string; anchor: string | null };

export function span(a: string, b: string): { from: string; to: string } {
  const [from, to] = [a, b].sort();
  return { from, to };
}

export function pickDay(range: Range, date: string): Range {
  if (range.kind === 'none') return { kind: 'days', from: date, to: date, anchor: date };
  if (range.from === date && range.to === date) return { kind: 'none' };
  if (range.anchor === null) return { kind: 'days', from: date, to: date, anchor: date };
  return { kind: 'days', ...span(date, range.anchor), anchor: null };
}

export function rangeHas(range: Range, date: string): boolean {
  return range.kind === 'days' && date >= range.from && date <= range.to;
}

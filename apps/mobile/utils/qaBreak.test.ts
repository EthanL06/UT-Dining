import { describe, expect, it } from 'vitest';
import { isSectionBroken, parseQaBreakParts, QA_BREAK_PARTS } from './qaBreak';

describe('parseQaBreakParts', () => {
  it('keeps known parts once, in order', () => {
    expect(parseQaBreakParts('ratings, allergies,ratings')).toEqual(['ratings', 'allergies']);
  });

  it('drops unknown parts and empty input', () => {
    expect(parseQaBreakParts('ratings,menus,')).toEqual(['ratings']);
    expect(parseQaBreakParts(undefined)).toEqual([]);
    expect(parseQaBreakParts('')).toEqual([]);
  });
});

describe('isSectionBroken', () => {
  it('breaks only the sections of the chosen parts', () => {
    expect(isSectionBroken(['ratings'], 'vote-button')).toBe(true);
    expect(isSectionBroken(['ratings'], 'allergy-warning')).toBe(false);
    expect(isSectionBroken([], 'vote-button')).toBe(false);
  });

  it('never lists a section under two parts', () => {
    const sections = Object.values(QA_BREAK_PARTS).flatMap((part) => part.sections);
    expect(new Set(sections).size).toBe(sections.length);
  });
});

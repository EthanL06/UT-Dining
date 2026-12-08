import { describe, expect, it } from 'vitest';
import { initialYearStory, isPaused, yearStoryReducer } from './yearStory';

const reduce = yearStoryReducer(3);

describe('yearStoryReducer', () => {
  it('stays inside the first and last card', () => {
    expect(reduce(initialYearStory, { type: 'prev' }).index).toBe(0);
    const last = reduce(reduce(reduce(initialYearStory, { type: 'next' }), { type: 'next' }), {
      type: 'next',
    });
    expect(last.index).toBe(2);
  });

  it('keeps the first guess', () => {
    const guessed = reduce(initialYearStory, { type: 'pick', id: 'late' });
    expect(reduce(guessed, { type: 'pick', id: 'noon' }).picked).toBe('late');
  });

  it('starts over from the first card with a fresh guess', () => {
    const moved = reduce(reduce(initialYearStory, { type: 'next' }), { type: 'pick', id: 'noon' });
    expect(reduce(moved, { type: 'restart' })).toEqual({ ...initialYearStory, run: 1 });
  });

  it('pauses while held or while the card info is open, and moving on closes the info', () => {
    expect(isPaused(reduce(initialYearStory, { type: 'hold' }))).toBe(true);
    const info = reduce(initialYearStory, { type: 'info' });
    expect(isPaused(info)).toBe(true);
    expect(reduce(info, { type: 'next' }).overlay).toBe('none');
  });
});

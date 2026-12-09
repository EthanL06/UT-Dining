import { describe, expect, it } from 'vitest';
import { contextText, describeError, errorProperties, toError } from './describeError';

describe('describeError', () => {
  it('keeps an Error message', () => {
    expect(describeError(new Error('boom')).message).toBe('boom');
  });

  it('describes a database error with an empty message by its code and details', () => {
    const error = { message: '', code: '42501', details: 'new row violates row-level security' };
    expect(describeError(error)).toEqual({
      message: '42501 new row violates row-level security',
      code: '42501',
      details: 'new row violates row-level security',
    });
  });

  it('falls back to JSON for a plain object, never [object Object]', () => {
    expect(describeError({ reason: 'quota' }).message).toBe('{"reason":"quota"}');
  });

  it('reads an auth error description', () => {
    expect(
      describeError({ error: 'invalid_grant', error_description: 'Token expired' }).message,
    ).toBe('Token expired');
  });

  it('handles values that are not objects', () => {
    expect(describeError('plain text').message).toBe('plain text');
    expect(describeError(404).message).toBe('404');
    expect(describeError(undefined).message).toBe('Unknown error');
  });

  it('survives circular objects', () => {
    const circular: Record<string, unknown> = {};
    circular.self = circular;
    expect(describeError(circular).message).toBe('Unknown error');
  });

  it('cuts long messages', () => {
    expect(describeError('x'.repeat(2000)).message).toHaveLength(500);
  });
});

describe('errorProperties', () => {
  it('prefixes each detail for analytics', () => {
    expect(errorProperties({ message: 'm', code: 'PGRST116', status: '406' })).toEqual({
      error_code: 'PGRST116',
      error_status: '406',
    });
  });
});

describe('toError', () => {
  it('returns an Error with a message as it is', () => {
    const error = new Error('kept');
    expect(toError(error)).toBe(error);
  });

  it('wraps an object in an Error with a readable message', () => {
    expect(toError({ message: '', code: '23505' }).message).toBe('23505');
  });
});

describe('contextText', () => {
  it('turns errors inside the context into their messages', () => {
    expect(contextText({ id: 3, error: { message: '', code: '500' } })).toBe(
      '{"id":3,"error":"500"}',
    );
  });

  it('is empty without a context', () => {
    expect(contextText(undefined)).toBeUndefined();
  });
});

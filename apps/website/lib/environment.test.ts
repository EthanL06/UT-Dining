import { describe, expect, it } from 'vitest';
import { siteEnvironment } from './environment';

describe('siteEnvironment', () => {
  it('prefers WEBSITE_ENV, which the Cloudflare deploy sets', () => {
    expect(siteEnvironment({ WEBSITE_ENV: 'production', VERCEL_ENV: 'preview' })).toBe(
      'production',
    );
  });

  it('falls back to VERCEL_ENV while Vercel still serves the site', () => {
    expect(siteEnvironment({ VERCEL_ENV: 'preview' })).toBe('preview');
  });

  it('ignores unknown values and defaults to development', () => {
    expect(siteEnvironment({ WEBSITE_ENV: 'prod' })).toBe('development');
    expect(siteEnvironment({})).toBe('development');
  });
});

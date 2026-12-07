import { describe, expect, it } from 'vitest';

import { dashboardLink, describeBackend, menuFilesSite } from './backend';

describe('describeBackend', () => {
  it.each([
    ['https://bdnlfwyfgvaployvrivk.supabase.co', 'dev', 'bdnlfwyfgvaployvrivk.supabase.co'],
    ['https://yrmylgizphirqqkzgbth.supabase.co', 'prod', 'yrmylgizphirqqkzgbth.supabase.co'],
    ['http://127.0.0.1:54321', 'local', '127.0.0.1:54321'],
    ['http://192.168.1.20:54321', 'local', '192.168.1.20:54321'],
    ['https://example.supabase.co', 'unknown', 'example.supabase.co'],
    ['not a url', 'unknown', 'not a url'],
    [undefined, 'unknown', 'Not set'],
    ['', 'unknown', 'Not set'],
  ])('%s is %s', (url, kind, host) => {
    expect(describeBackend(url)).toEqual({ kind, host });
  });
});

describe('dashboardLink', () => {
  it('opens the live dashboard from the App Store app', () => {
    expect(dashboardLink('https://yrmylgizphirqqkzgbth.supabase.co')).toEqual({
      url: 'https://dashboard.utdining.app',
      label: 'dashboard.utdining.app',
    });
  });

  it.each(['https://bdnlfwyfgvaployvrivk.supabase.co', 'http://127.0.0.1:54321', undefined])(
    'opens the staging dashboard for %s',
    (url) => {
      expect(dashboardLink(url)).toEqual({
        url: 'https://ut-dining-dashboard-git-staging-ethanl06s-projects.vercel.app',
        label: 'Staging dashboard with dev data',
      });
    },
  );
});

describe('menuFilesSite', () => {
  it.each([
    ['https://yrmylgizphirqqkzgbth.supabase.co', 'https://utdining.app'],
    [
      'https://bdnlfwyfgvaployvrivk.supabase.co',
      'https://ut-dining-website-staging.ethanlanting.workers.dev',
    ],
    ['http://127.0.0.1:54321', null],
    [undefined, null],
  ])('reads menu files for %s from %s', (url, site) => {
    expect(menuFilesSite(url)).toBe(site);
  });
});

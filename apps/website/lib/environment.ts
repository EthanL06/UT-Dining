export type SiteEnvironment = 'production' | 'preview' | 'development';

type EnvSource = { WEBSITE_ENV?: string; VERCEL_ENV?: string };

const isSiteEnvironment = (value: string | undefined): value is SiteEnvironment =>
  value === 'production' || value === 'preview' || value === 'development';

export function siteEnvironment(
  env: EnvSource = { WEBSITE_ENV: process.env.WEBSITE_ENV, VERCEL_ENV: process.env.VERCEL_ENV },
): SiteEnvironment {
  if (isSiteEnvironment(env.WEBSITE_ENV)) return env.WEBSITE_ENV;
  if (isSiteEnvironment(env.VERCEL_ENV)) return env.VERCEL_ENV;
  return 'development';
}

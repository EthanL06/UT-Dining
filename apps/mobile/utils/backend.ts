export const DEV_SUPABASE_REF = 'bdnlfwyfgvaployvrivk';
export const PROD_SUPABASE_REF = 'yrmylgizphirqqkzgbth';

export type BackendKind = 'dev' | 'prod' | 'local' | 'unknown';

export interface BackendInfo {
  kind: BackendKind;
  host: string;
}

export const describeBackend = (url: string | undefined | null): BackendInfo => {
  if (!url) return { kind: 'unknown', host: 'Not set' };

  let host: string;
  try {
    host = new URL(url).host;
  } catch {
    return { kind: 'unknown', host: url };
  }

  if (host.startsWith(`${DEV_SUPABASE_REF}.`)) return { kind: 'dev', host };
  if (host.startsWith(`${PROD_SUPABASE_REF}.`)) return { kind: 'prod', host };
  if (/^(localhost|127\.0\.0\.1|10\.|192\.168\.)/.test(host)) return { kind: 'local', host };
  return { kind: 'unknown', host };
};

export const PROD_DASHBOARD_URL = 'https://dashboard.utdining.app';
export const STAGING_DASHBOARD_URL =
  'https://ut-dining-dashboard-git-staging-ethanl06s-projects.vercel.app';

export interface DashboardLink {
  url: string;
  label: string;
}

export const dashboardLink = (supabaseUrl: string | undefined | null): DashboardLink =>
  describeBackend(supabaseUrl).kind === 'prod'
    ? { url: PROD_DASHBOARD_URL, label: 'dashboard.utdining.app' }
    : { url: STAGING_DASHBOARD_URL, label: 'Staging dashboard with dev data' };

export const PROD_MENU_FILES_SITE = 'https://utdining.app';
export const STAGING_MENU_FILES_SITE = 'https://ut-dining-website-staging.ethanlanting.workers.dev';

export const menuFilesSite = (supabaseUrl: string | undefined | null): string | null => {
  switch (describeBackend(supabaseUrl).kind) {
    case 'prod':
      return PROD_MENU_FILES_SITE;
    case 'dev':
      return STAGING_MENU_FILES_SITE;
    case 'local':
    case 'unknown':
      return null;
  }
};

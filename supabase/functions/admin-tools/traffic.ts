import type { SupabaseClient } from 'jsr:@supabase/supabase-js@2.120.0';
import { log } from '../_shared/log.ts';
import {
  type AppTraffic,
  CLOUDFLARE_DAYS_QUERY,
  CLOUDFLARE_HOURS_QUERY,
  cloudflareError,
  cloudflareVariables,
  type HogQuery,
  hogRows,
  type TrafficRequest,
  type TrafficSeries,
  type TrafficWindow,
  toAppTraffic,
  toWebTraffic,
  trafficCacheKey,
  trafficQueries,
  trafficWindow,
} from '../_shared/traffic.ts';

type Source<T> =
  | ({ status: 'ready' } & T)
  | { status: 'not_configured'; missing: string[] }
  | { status: 'failed'; detail: string };

export type TrafficReport =
  | {
      status: 'ready';
      checkedAt: string;
      interval: TrafficWindow['interval'];
      buckets: string[];
      previousBuckets: string[];
      today: string;
      place: string | null;
      app: Source<AppTraffic>;
      web: Source<{ views: TrafficSeries }>;
    }
  | { status: 'unknown_place' };

export interface TrafficConfig {
  posthog: { key?: string; project?: string; host: string };
  cloudflare: { token?: string; zone?: string };
}

const OLD_RANGE_MAX_AGE_MS = 60 * 60 * 1000;
const RECENT_MAX_AGE_MS = 5 * 60 * 1000;

class SourceError extends Error {}

const runHog = async (
  config: TrafficConfig['posthog'],
  key: string,
  project: string,
  query: HogQuery,
) => {
  const response = await fetch(`${config.host}/api/projects/${project}/query/`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: { kind: 'HogQLQuery', ...query } }),
  });
  if (response.status === 401 || response.status === 403) {
    throw new SourceError('PostHog refused ADMIN_POSTHOG_API_KEY. It needs query read access.');
  }
  const body = await response.json().catch(() => null);
  const rows = response.ok ? hogRows(body) : null;
  if (!rows) {
    const detail = (body as { detail?: string } | null)?.detail;
    throw new SourceError(`PostHog answered ${response.status}${detail ? ` (${detail})` : ''}`);
  }
  return rows;
};

const fetchApp = async (
  config: TrafficConfig['posthog'],
  window: TrafficWindow,
  place: string | null,
): Promise<Source<AppTraffic>> => {
  const { key, project } = config;
  if (!key || !project) {
    return {
      status: 'not_configured',
      missing: [
        ...(key ? [] : ['ADMIN_POSTHOG_API_KEY']),
        ...(project ? [] : ['ADMIN_POSTHOG_PROJECT_ID']),
      ],
    };
  }
  try {
    const queries = trafficQueries(window, place);
    const [days, series, totals, heatmap, ranked] = await Promise.all(
      [queries.days, queries.series, queries.totals, queries.heatmap, queries.ranked].map((query) =>
        runHog(config, key, project, query),
      ),
    );
    return { status: 'ready', ...toAppTraffic(window, { days, series, totals, heatmap, ranked }) };
  } catch (error) {
    log.warn('PostHog traffic failed', error);
    return {
      status: 'failed',
      detail: error instanceof SourceError ? error.message : 'PostHog could not be reached',
    };
  }
};

const fetchWeb = async (
  config: TrafficConfig['cloudflare'],
  window: TrafficWindow,
): Promise<Source<{ views: TrafficSeries }>> => {
  const { token, zone } = config;
  if (!token || !zone) {
    return {
      status: 'not_configured',
      missing: [
        ...(token ? [] : ['ADMIN_CLOUDFLARE_API_TOKEN']),
        ...(zone ? [] : ['ADMIN_CLOUDFLARE_ZONE_ID']),
      ],
    };
  }
  try {
    const response = await fetch('https://api.cloudflare.com/client/v4/graphql', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: window.interval === 'hour' ? CLOUDFLARE_HOURS_QUERY : CLOUDFLARE_DAYS_QUERY,
        variables: cloudflareVariables(window, zone),
      }),
    });
    const body = await response.json().catch(() => null);
    const detail = cloudflareError(body);
    const views = response.ok && !detail ? toWebTraffic(window, body) : null;
    if (!views) {
      throw new SourceError(
        `Cloudflare answered ${response.status}${detail ? ` (${detail})` : ''}`,
      );
    }
    return { status: 'ready', views };
  } catch (error) {
    log.warn('Cloudflare traffic failed', error);
    return {
      status: 'failed',
      detail: error instanceof SourceError ? error.message : 'Cloudflare could not be reached',
    };
  }
};

export const fetchTraffic = async (
  service: SupabaseClient,
  config: TrafficConfig,
  request: TrafficRequest,
): Promise<TrafficReport> => {
  if (request.place) {
    const { data } = await service
      .from('location')
      .select('name')
      .eq('name', request.place)
      .maybeSingle();
    if (!data) return { status: 'unknown_place' };
  }

  const now = Date.now();
  const window = trafficWindow(request, now);
  const cacheKey = trafficCacheKey(request, window);
  const maxAge =
    request.range === 'last24h' || request.to >= window.today
      ? RECENT_MAX_AGE_MS
      : OLD_RANGE_MAX_AGE_MS;

  const { data: cached } = await service
    .from('admin_cache')
    .select('value, updated_at')
    .eq('key', cacheKey)
    .maybeSingle();
  if (cached && now - Date.parse(cached.updated_at) < maxAge) {
    return cached.value as TrafficReport;
  }

  const [app, web] = await Promise.all([
    fetchApp(config.posthog, window, request.place),
    fetchWeb(config.cloudflare, window),
  ]);
  const report: TrafficReport = {
    status: 'ready',
    checkedAt: new Date(now).toISOString(),
    interval: window.interval,
    buckets: window.buckets,
    previousBuckets: window.previousBuckets,
    today: window.today,
    place: request.place,
    app,
    web,
  };
  if (app.status === 'failed' && cached) return cached.value as TrafficReport;
  if (app.status !== 'failed' && web.status !== 'failed') {
    await service
      .from('admin_cache')
      .upsert({ key: cacheKey, value: report, updated_at: report.checkedAt });
  }
  return report;
};

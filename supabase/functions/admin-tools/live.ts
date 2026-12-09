import type { SupabaseClient } from 'jsr:@supabase/supabase-js@2.120.0';
import { log } from '../_shared/log.ts';
import { LIVE_QUERY, liveCount } from '../_shared/traffic.ts';
import { runHog, SourceError, type TrafficConfig } from './traffic.ts';

export type LiveReport =
  | { status: 'ready'; checkedAt: string; people: number }
  | { status: 'not_configured'; missing: string[] }
  | { status: 'failed'; detail: string };

const LIVE_CACHE_KEY = 'traffic:live';
const LIVE_MAX_AGE_MS = 25_000;

export const fetchLive = async (
  service: SupabaseClient,
  config: TrafficConfig['posthog'],
): Promise<LiveReport> => {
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
  const now = Date.now();
  const { data: cached } = await service
    .from('admin_cache')
    .select('value, updated_at')
    .eq('key', LIVE_CACHE_KEY)
    .maybeSingle();
  if (cached && now - Date.parse(cached.updated_at) < LIVE_MAX_AGE_MS) {
    return cached.value as LiveReport;
  }
  try {
    const rows = await runHog(config, key, project, LIVE_QUERY);
    const report: LiveReport = {
      status: 'ready',
      checkedAt: new Date(now).toISOString(),
      people: liveCount(rows),
    };
    await service
      .from('admin_cache')
      .upsert({ key: LIVE_CACHE_KEY, value: report, updated_at: report.checkedAt });
    return report;
  } catch (error) {
    log.warn('Live traffic failed', error);
    if (cached) return cached.value as LiveReport;
    return {
      status: 'failed',
      detail: error instanceof SourceError ? error.message : 'PostHog could not be reached',
    };
  }
};

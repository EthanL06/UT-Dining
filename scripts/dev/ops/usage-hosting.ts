import type { DailyValue, Metric, SourceResult } from './alert-rules.ts';
import { env } from './github.ts';
import { asArray, asNumber, asRecord, failed, fetchJson, isoDay, missing } from './ops-fetch.ts';

const VERCEL_DAILY_DEPLOYS = 100;
const CLOUDFLARE_DAILY_REQUESTS = 100_000;
const DAY_MS = 24 * 60 * 60 * 1000;

export const countByDay = (timestamps: number[], days: number, now: Date): DailyValue[] => {
  const counts = new Map<string, number>();
  for (let offset = days - 1; offset >= 0; offset--) {
    counts.set(isoDay(new Date(now.getTime() - offset * DAY_MS)), 0);
  }
  for (const timestamp of timestamps) {
    const day = isoDay(new Date(timestamp));
    if (counts.has(day)) counts.set(day, (counts.get(day) ?? 0) + 1);
  }
  return [...counts].map(([date, value]) => ({ date, value }));
};

export const readVercel = async (now: Date): Promise<SourceResult<Metric[]>> => {
  const absent = missing(['VERCEL_TOKEN']);
  if (absent.length > 0) return { status: 'not_configured', missing: absent };
  const since = now.getTime() - 9 * DAY_MS;
  const team = env('VERCEL_TEAM_ID');
  const created: number[] = [];
  let until: number | null = null;
  for (let page = 0; page < 20; page++) {
    const query = new URLSearchParams({ since: String(since), limit: '100' });
    if (until) query.set('until', String(until));
    if (team) query.set('teamId', team);
    const result = await fetchJson(`https://api.vercel.com/v6/deployments?${query}`, {
      headers: { Authorization: `Bearer ${env('VERCEL_TOKEN') ?? ''}` },
    });
    if (!result.ok) return failed(result.detail);
    const data = asRecord(result.data);
    for (const deployment of asArray(data.deployments)) {
      const at = asNumber(asRecord(deployment).created);
      if (at !== null) created.push(at);
    }
    until = asNumber(asRecord(data.pagination).next);
    if (!until) break;
  }
  const lastDay = created.filter((at) => at > now.getTime() - DAY_MS).length;
  return {
    status: 'ready',
    value: [
      {
        key: 'vercel-deploys',
        service: 'Vercel',
        name: 'deployments',
        used: lastDay,
        limit: VERCEL_DAILY_DEPLOYS,
        unit: 'count',
        period: 'in the last 24 hours',
        daily: countByDay(created, 9, now),
        link: 'https://vercel.com/dashboard/usage',
        advice:
          'Check scripts/vercel-ignore.mjs still skips builds for branches without an open PR. Past 100 a day, Vercel refuses deploys until the next day.',
      },
    ],
  };
};

export const cloudflareGraphql = async (
  query: string,
  variables: Record<string, unknown>,
): Promise<SourceResult<Record<string, unknown>>> => {
  const result = await fetchJson('https://api.cloudflare.com/client/v4/graphql', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env('CLOUDFLARE_API_TOKEN') ?? ''}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ query, variables }),
  });
  if (!result.ok) return failed(result.detail);
  const data = asRecord(result.data);
  const errors = asArray(data.errors).map((error) => String(asRecord(error).message ?? error));
  if (errors.length > 0) return failed(errors.join('; ').slice(0, 300));
  return { status: 'ready', value: asRecord(data.data) };
};

const WORKERS_QUERY = `query ($account: String!, $since: Date!, $until: Date!) {
  viewer { accounts(filter: { accountTag: $account }) {
    workersInvocationsAdaptive(limit: 10000, filter: { date_geq: $since, date_leq: $until }) {
      sum { requests errors }
      dimensions { date scriptName }
    }
  } }
}`;

export interface WorkerDay {
  date: string;
  script: string;
  requests: number;
  errors: number;
}

export const readWorkerDays = async (
  now: Date,
  days: number,
): Promise<SourceResult<WorkerDay[]>> => {
  const absent = missing(['CLOUDFLARE_API_TOKEN', 'CLOUDFLARE_ACCOUNT_ID']);
  if (absent.length > 0) return { status: 'not_configured', missing: absent };
  const result = await cloudflareGraphql(WORKERS_QUERY, {
    account: env('CLOUDFLARE_ACCOUNT_ID'),
    since: isoDay(new Date(now.getTime() - (days - 1) * DAY_MS)),
    until: isoDay(now),
  });
  if (result.status !== 'ready') return result;
  const account = asRecord(asArray(asRecord(result.value.viewer).accounts)[0]);
  return {
    status: 'ready',
    value: asArray(account.workersInvocationsAdaptive).map((row) => {
      const record = asRecord(row);
      const sum = asRecord(record.sum);
      const dimensions = asRecord(record.dimensions);
      return {
        date: String(dimensions.date ?? ''),
        script: String(dimensions.scriptName ?? ''),
        requests: asNumber(sum.requests) ?? 0,
        errors: asNumber(sum.errors) ?? 0,
      };
    }),
  };
};

export const readCloudflare = async (now: Date): Promise<SourceResult<Metric[]>> => {
  const rows = await readWorkerDays(now, 9);
  if (rows.status !== 'ready') return rows;
  const byDay = new Map<string, number>();
  for (const row of rows.value) byDay.set(row.date, (byDay.get(row.date) ?? 0) + row.requests);
  const daily = [...byDay].map(([date, value]) => ({ date, value }));
  const today = isoDay(now);
  const yesterday = isoDay(new Date(now.getTime() - DAY_MS));
  const used = Math.max(byDay.get(today) ?? 0, byDay.get(yesterday) ?? 0);
  return {
    status: 'ready',
    value: [
      {
        key: 'cloudflare-requests',
        service: 'Cloudflare',
        name: 'Worker requests',
        used,
        limit: CLOUDFLARE_DAILY_REQUESTS,
        unit: 'count',
        period: 'on the busiest of today and yesterday (UTC)',
        daily,
        link: 'https://dash.cloudflare.com/?to=/:account/workers-and-pages',
        advice:
          'Check which Worker grew. Past 100,000 a day, Workers Free returns errors until midnight UTC.',
      },
    ],
  };
};

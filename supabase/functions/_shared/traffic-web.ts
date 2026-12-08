import {
  addDays,
  centralDayKey,
  centralHourKey,
  centralMidnight,
  DAY_MS,
  HOUR_MS,
  mondayOf,
  num,
  type TrafficSeries,
  type TrafficWindow,
} from './traffic.ts';

export const CLOUDFLARE_LIMITS_QUERY =
  'query($zone: String!) { viewer { zones(filter: { zoneTag: $zone }) { settings { httpRequestsAdaptiveGroups { enabled maxDuration notOlderThan } } } } }';

export const NOT_PEOPLE = [
  '%bot%',
  '%Bot%',
  '%BOT%',
  '%crawl%',
  '%Crawl%',
  '%spider%',
  '%Spider%',
  '%scan%',
  '%Scan%',
  '%monitor%',
  '%Monitor%',
  '%uptime%',
  '%Uptime%',
  '%sitewatch%',
  '%SiteWatch%',
  '%ut-dining-status%',
  '%Kakao%',
  '%HeadlessChrome%',
  '%Lighthouse%',
  '%facebookexternalhit%',
  '%python%',
  '%Python%',
  '%curl%',
  '%Wget%',
  '%Go-http-client%',
  '%axios%',
  '%node-fetch%',
  '%undici%',
  '%GPT%',
  '%Claude%',
  '%Perplexity%',
];

const PEOPLE_FILTER = [
  'requestSource: "eyeball"',
  'clientRequestHTTPMethodName: "GET"',
  'edgeResponseStatus: 200',
  'edgeResponseContentTypeName: "html"',
  `AND: [{ userAgent_neq: "" }, ${NOT_PEOPLE.map((pattern) => `{ userAgent_notlike: "${pattern}" }`).join(', ')}]`,
].join(', ');

export const MAX_CHUNKS_PER_QUERY = 30;

export const cloudflarePeopleQuery = (chunks: { from: string; to: string }[]) =>
  `query($zone: String!) { viewer { zones(filter: { zoneTag: $zone }) { ${chunks
    .map(
      (chunk, index) =>
        `c${index}: httpRequestsAdaptiveGroups(limit: 10000, filter: { datetime_geq: "${chunk.from}", datetime_lt: "${chunk.to}", ${PEOPLE_FILTER} }) { count dimensions { datetimeHour } }`,
    )
    .join(' ')} } } }`;

export interface CloudflareLimits {
  maxDurationMs: number;
  notOlderThanMs: number;
}

export const cloudflareLimits = (body: unknown): CloudflareLimits | null => {
  const settings = (
    body as {
      data?: { viewer?: { zones?: { settings?: Record<string, Record<string, unknown>> }[] } };
    }
  )?.data?.viewer?.zones?.[0]?.settings;
  const node = settings?.httpRequestsAdaptiveGroups;
  if (node?.enabled !== true) return null;
  const maxDuration = num(node.maxDuration);
  const notOlderThan = num(node.notOlderThan);
  if (maxDuration <= 0 || notOlderThan <= 0) return null;
  return { maxDurationMs: maxDuration * 1000, notOlderThanMs: notOlderThan * 1000 };
};

const RETENTION_MARGIN_MS = HOUR_MS;

export interface CloudflarePlan {
  floor: number;
  chunks: { from: string; to: string }[];
}

export const cloudflarePlan = (
  window: TrafficWindow,
  limits: CloudflareLimits,
  now: number,
): CloudflarePlan => {
  const oldest = now - limits.notOlderThanMs + RETENTION_MARGIN_MS;
  const unit = window.interval === 'hour' ? HOUR_MS : DAY_MS;
  const floor =
    window.interval === 'hour'
      ? Math.max(window.start, Math.ceil(oldest / HOUR_MS) * HOUR_MS)
      : Math.max(window.start, centralMidnight(addDays(centralDayKey(oldest), 1)));
  const step = Math.max(HOUR_MS, Math.floor(limits.maxDurationMs / unit) * unit);
  const chunks: { from: string; to: string }[] = [];
  for (let from = floor; from < window.end; from += step) {
    const to = Math.min(window.end, from + step);
    chunks.push({ from: new Date(from).toISOString(), to: new Date(to).toISOString() });
  }
  return { floor, chunks };
};

export const cloudflareError = (body: unknown): string | null => {
  const errors = (body as { errors?: { message?: string }[] | null })?.errors;
  return Array.isArray(errors) && errors.length ? (errors[0]?.message ?? 'Unknown error') : null;
};

type CloudflareGroup = {
  count?: number;
  dimensions?: { datetimeHour?: string };
};

const cloudflareGroups = (body: unknown): CloudflareGroup[] | null => {
  const zone = (
    body as {
      data?: { viewer?: { zones?: Record<string, unknown>[] } };
    }
  )?.data?.viewer?.zones?.[0];
  if (!zone) return null;
  const lists = Object.values(zone).filter(Array.isArray) as CloudflareGroup[][];
  return lists.length ? lists.flat() : null;
};

const bucketKey = (window: TrafficWindow, stamp: number) =>
  window.interval === 'hour'
    ? centralHourKey(stamp)
    : window.interval === 'day'
      ? centralDayKey(stamp)
      : mondayOf(centralDayKey(stamp));

export const toWebTraffic = (
  window: TrafficWindow,
  bodies: unknown[],
  floor = window.start,
): TrafficSeries | null => {
  const values = new Map<string, number>();
  let current = 0;
  let previous = 0;
  for (const body of bodies) {
    const groups = cloudflareGroups(body);
    if (!groups) return null;
    for (const group of groups) {
      const views = num(group.count);
      const stamp = Date.parse(group.dimensions?.datetimeHour ?? '');
      if (!Number.isFinite(stamp) || stamp < window.start || stamp >= window.end) continue;
      const key = bucketKey(window, stamp);
      values.set(key, (values.get(key) ?? 0) + views);
      if (stamp >= window.split) current += views;
      else previous += views;
    }
  }
  const firstKey = bucketKey(window, floor);
  const value = (bucket: string) =>
    bucket < firstKey || bucket > window.latest ? null : (values.get(bucket) ?? 0);
  return {
    current: window.buckets.map(value),
    previous: window.previousBuckets.map(value),
    total: current,
    previousTotal: floor > window.start ? null : previous,
  };
};

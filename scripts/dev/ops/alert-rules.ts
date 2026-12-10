export const ALERT_LABEL = 'ops-alert';
export const WARN_PERCENT = 70;
export const CRITICAL_PERCENT = 90;
export const CLEAR_PERCENT = 60;
export const SPIKE_RATIO = 3;
const SPIKE_MIN_PERCENT = 25;
const SPIKE_HISTORY_DAYS = 7;
const SPIKE_MIN_HISTORY_DAYS = 4;

export type Unit = 'bytes' | 'gb' | 'count';

export interface DailyValue {
  date: string;
  value: number;
}

export interface Metric {
  key: string;
  service: string;
  name: string;
  used: number;
  limit: number;
  unit: Unit;
  period: string;
  periodStart?: string;
  resetsAt?: string;
  daily?: DailyValue[];
  link: string;
  advice: string;
  extra?: string[];
}

export interface Note {
  id: string;
  text: string;
}

export type Check =
  | { key: string; state: 'firing'; title: string; body: string; notes: Note[] }
  | { key: string; state: 'clear'; summary: string }
  | { key: string; state: 'hold'; summary: string };

export interface OpenIssue {
  number: number;
  body: string;
  comments: string[];
}

export type IssueAction =
  | { kind: 'none' }
  | { kind: 'open'; title: string; body: string }
  | { kind: 'comment'; number: number; body: string }
  | { kind: 'close'; number: number; body: string };

export const keyMarker = (key: string) => `<!-- ${ALERT_LABEL}:${key} -->`;
export const noteMarker = (key: string, id: string) => `<!-- ${ALERT_LABEL}:${key}:${id} -->`;

export const issueKey = (body: string): string | null => {
  const match = new RegExp(`<!-- ${ALERT_LABEL}:([a-z0-9-]+) -->`).exec(body);
  return match?.[1] ?? null;
};

const seen = (issue: OpenIssue, key: string, id: string) => {
  const marker = noteMarker(key, id);
  return issue.body.includes(marker) || issue.comments.some((comment) => comment.includes(marker));
};

export const planIssue = (check: Check, open: OpenIssue | null, runUrl: string): IssueAction[] => {
  switch (check.state) {
    case 'firing': {
      if (!open) {
        const markers = check.notes.map((note) => noteMarker(check.key, note.id));
        return [
          {
            kind: 'open',
            title: check.title,
            body: [check.body, '', `- Run: ${runUrl}`, '', keyMarker(check.key), ...markers].join(
              '\n',
            ),
          },
        ];
      }
      return check.notes
        .filter((note) => !seen(open, check.key, note.id))
        .map((note) => ({
          kind: 'comment' as const,
          number: open.number,
          body: [note.text, '', `- Run: ${runUrl}`, '', noteMarker(check.key, note.id)].join('\n'),
        }));
    }
    case 'clear':
      return open
        ? [
            {
              kind: 'close',
              number: open.number,
              body: `${check.summary}\n\nClosed by ${runUrl}.`,
            },
          ]
        : [];
    case 'hold':
      return [];
  }
};

export const percentOf = (metric: Pick<Metric, 'used' | 'limit'>) =>
  metric.limit > 0 && Number.isFinite(metric.limit) ? (metric.used / metric.limit) * 100 : 0;

export const usedText = (metric: Metric) =>
  Number.isFinite(metric.limit)
    ? `${formatAmount(metric.used, metric.unit)} of ${formatAmount(metric.limit, metric.unit)} ${metric.period} (${Math.round(percentOf(metric))}%)`
    : `${formatAmount(metric.used, metric.unit)} ${metric.period}`;

export interface Spike {
  date: string;
  value: number;
  average: number;
  ratio: number;
}

export const findSpike = (daily: DailyValue[] | undefined, today: string): Spike | null => {
  if (!daily) return null;
  const complete = [...daily]
    .filter((day) => day.date < today)
    .sort((a, b) => a.date.localeCompare(b.date));
  const last = complete.at(-1);
  if (!last) return null;
  const history = complete.slice(0, -1).slice(-SPIKE_HISTORY_DAYS);
  if (history.length < SPIKE_MIN_HISTORY_DAYS) return null;
  const average = history.reduce((sum, day) => sum + day.value, 0) / history.length;
  if (average <= 0) return null;
  const ratio = last.value / average;
  return ratio > SPIKE_RATIO ? { date: last.date, value: last.value, average, ratio } : null;
};

const GB = 1024 ** 3;
const MB = 1024 ** 2;

const trim = (value: number, digits: number) =>
  Number(value.toFixed(digits)).toLocaleString('en-US');

export const formatAmount = (value: number, unit: Unit) => {
  switch (unit) {
    case 'bytes':
      return value >= GB ? `${trim(value / GB, 2)} GB` : `${trim(value / MB, 1)} MB`;
    case 'gb':
      return `${trim(value, 2)} GB`;
    case 'count':
      return Math.round(value).toLocaleString('en-US');
  }
};

const dayLabel = (date: string) => {
  const [year, month, day] = date.split('-').map(Number);
  const names = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  return year && month && day ? `${names[month - 1]} ${day}` : date;
};

export const describeMetric = (metric: Metric, spike: Spike | null) => {
  const lines = [`**${metric.service} ${metric.name}:** ${usedText(metric)}.`];
  if (metric.resetsAt) lines.push('', `Resets ${dayLabel(metric.resetsAt.slice(0, 10))}.`);
  if (spike) {
    lines.push(
      '',
      `${dayLabel(spike.date)} was ${trim(spike.ratio, 1)}x the usual day: ${formatAmount(spike.value, metric.unit)}, against an average of ${formatAmount(spike.average, metric.unit)} over the week before.`,
    );
  }
  if (metric.daily && metric.daily.length > 0) {
    lines.push('', '| Day | Used |', '| --- | ---: |');
    for (const day of [...metric.daily].sort((a, b) => a.date.localeCompare(b.date)).slice(-8)) {
      lines.push(`| ${dayLabel(day.date)} | ${formatAmount(day.value, metric.unit)} |`);
    }
  }
  if (metric.extra?.length) lines.push('', ...metric.extra.map((line) => `- ${line}`));
  lines.push('', `What to do: ${metric.advice}`, '', `Usage page: ${metric.link}`);
  return lines.join('\n');
};

export const usageCheck = (metric: Metric, today: string, open: boolean): Check => {
  const percent = percentOf(metric);
  const spike =
    Number.isFinite(metric.limit) && percent < SPIKE_MIN_PERCENT
      ? null
      : findSpike(metric.daily, today);
  const rounded = Math.round(percent);
  if (percent >= WARN_PERCENT || spike) {
    const title =
      percent >= WARN_PERCENT
        ? `${metric.service} ${metric.name} is at ${rounded}% of the free plan`
        : `${metric.service} ${metric.name} jumped to ${trim(spike?.ratio ?? 0, 1)}x its usual day`;
    const cycle = metric.periodStart ?? metric.resetsAt ?? today.slice(0, 7);
    const notes: Note[] = [];
    if (percent >= WARN_PERCENT) {
      notes.push({
        id: `warn-${cycle}`,
        text: `${metric.service} ${metric.name} passed ${WARN_PERCENT}%: ${formatAmount(metric.used, metric.unit)} of ${formatAmount(metric.limit, metric.unit)} ${metric.period}.`,
      });
    }
    if (percent >= CRITICAL_PERCENT) {
      notes.push({
        id: `critical-${cycle}`,
        text: `${metric.service} ${metric.name} passed ${CRITICAL_PERCENT}%: ${formatAmount(metric.used, metric.unit)} of ${formatAmount(metric.limit, metric.unit)} ${metric.period}. ${metric.advice}`,
      });
    }
    if (spike) {
      notes.push({
        id: `spike-${spike.date}`,
        text: `${metric.service} ${metric.name} on ${dayLabel(spike.date)} was ${trim(spike.ratio, 1)}x the usual day (${formatAmount(spike.value, metric.unit)} against ${formatAmount(spike.average, metric.unit)}).`,
      });
    }
    return {
      key: metric.key,
      state: 'firing',
      title,
      body: describeMetric(metric, spike),
      notes,
    };
  }
  const summary = `${metric.service} ${metric.name}: ${usedText(metric)}.`;
  if (percent < CLEAR_PERCENT || !open) return { key: metric.key, state: 'clear', summary };
  return { key: metric.key, state: 'hold', summary };
};

export type SourceResult<T> =
  | { status: 'ready'; value: T }
  | { status: 'not_configured'; missing: string[] }
  | { status: 'failed'; detail: string };

export const readerCheck = (
  failures: { source: string; detail: string }[],
  today: string,
): Check => {
  if (failures.length === 0) {
    return {
      key: 'readers',
      state: 'clear',
      summary: 'Every usage and failure source answered again.',
    };
  }
  const lines = failures.map((failure) => `- ${failure.source}: ${failure.detail}`);
  return {
    key: 'readers',
    state: 'firing',
    title: 'Ops alerts could not read some usage or failure sources',
    body: [
      'The daily ops alerts job could not read these, so it cannot warn about them:',
      '',
      ...lines,
      '',
      'A busy or down service (HTTP 5xx or 429) needs nothing from you. For any other error, check the token or secret it names. The job keeps checking every day and closes this issue once all of them answer.',
    ].join('\n'),
    notes: [
      {
        id: `failed-${today}-${failures.map((failure) => failure.source.toLowerCase().replace(/[^a-z0-9]+/g, '-')).join('-')}`,
        text: ['Still failing:', '', ...lines].join('\n'),
      },
    ],
  };
};

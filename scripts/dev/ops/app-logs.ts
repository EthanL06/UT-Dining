import { parseArgs } from 'node:util';
import { say } from './github.ts';
import { missing } from './ops-fetch.ts';
import { posthogQuery } from './usage-sources.ts';

const USAGE = `Usage: make app-logs [HOURS=24] [ARGS="--errors --grep <text> --update <id> --limit 200"]
       node scripts/dev/ops/app-logs.ts [--hours 24] [--errors] [--grep <text>] [--update <id>] [--limit 200]

Warnings and errors from the UT Dining (Dev) app on real phones, newest last: every log.warn and
log.error the Dev app hit, plus its crashes and uncaught errors (errors keep PostHog's limit of
5 distinct ones a launch), read from PostHog. Works in cloud
sessions. The App Store app sends no warnings; its errors are in PostHog error tracking.
  --errors        only errors and crashes
  --grep <text>   only lines whose message, error or context contains the text
  --update <id>   only one OTA update (QA Menu shows the id)
Env: POSTHOG_PERSONAL_API_KEY.`;

const { values } = parseArgs({
  options: {
    hours: { type: 'string', default: '24' },
    errors: { type: 'boolean', default: false },
    grep: { type: 'string' },
    update: { type: 'string' },
    limit: { type: 'string', default: '200' },
    help: { type: 'boolean', short: 'h', default: false },
  },
});
if (values.help) {
  console.log(USAGE);
  process.exit(0);
}

const absent = missing(['POSTHOG_PERSONAL_API_KEY']);
if (absent.length > 0) say.die(`missing ${absent.join(', ')}`);

const hours = Number(values.hours);
const limit = Number(values.limit);
if (!Number.isFinite(hours) || hours <= 0 || !Number.isInteger(limit) || limit <= 0)
  say.die(USAGE, 2);

const quote = (value: string) => `'${value.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;

const filters = [
  `timestamp > now() - interval ${Math.ceil(hours)} hour`,
  "properties.app_variant = 'development'",
  values.errors ? "event = '$exception'" : "event in ('dev_log', '$exception')",
  values.update ? `properties.update_id = ${quote(values.update)}` : '',
].filter(Boolean);

const message = `if(event = 'dev_log', properties.message, coalesce(properties.message, properties.$exception_list[1].type))`;
const detail = `if(event = 'dev_log', properties.error, properties.$exception_list[1].value)`;
const grep = values.grep
  ? ` and positionCaseInsensitive(concat(coalesce(${message}, ''), ' ', coalesce(${detail}, ''), ' ', coalesce(properties.context, '')), ${quote(values.grep)}) > 0`
  : '';

const query = `select toString(timestamp), multiIf(event = 'dev_log', properties.level, properties.message is null, 'crash', 'error'), ${message}, ${detail}, properties.context, properties.screen, properties.update_id, properties.error_code
from events where ${filters.join(' and ')}${grep}
order by timestamp desc limit ${limit}`;

const result = await posthogQuery(query);
if (result.status !== 'ready')
  say.die(result.status === 'failed' ? result.detail : `missing ${result.missing.join(', ')}`);

const rows = [...result.value].reverse();
if (rows.length === 0) {
  say.ok(`no Dev app warnings or errors in the last ${hours} h`);
  process.exit(0);
}
const cell = (value: unknown) => (value === null || value === undefined ? '' : String(value));
for (const [time, level, text, error, context, screen, update, code] of rows) {
  const where = [cell(screen), update ? `update ${cell(update).slice(0, 8)}` : '']
    .filter(Boolean)
    .join(', ');
  console.log(
    `${cell(time).slice(0, 19)} ${cell(level).padEnd(5)} ${cell(text)}${error ? `: ${cell(error)}` : ''}${code ? ` [${cell(code)}]` : ''}${where ? ` (${where})` : ''}`,
  );
  if (context) console.log(`      ${cell(context)}`);
}
say.note(`${rows.length} line(s) from the last ${hours} h`);

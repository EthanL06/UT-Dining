import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { DEV_REF, env, PROD_REF, say } from './github.ts';

const USAGE = `Usage: make vault [ARGS="--apply | --prod"]
       node scripts/dev/ops/vault.ts [--apply] [--prod]

Scheduled jobs (pg_cron) read Vault secrets and quietly do nothing when one is missing. This lists
every secret the migrations read (supabase/vault-secrets.json says what each is for) and which
ones the project lacks, by name only: values are never printed.
  (default)  hosted dev, with SUPABASE_DEV_ACCESS_TOKEN
  --apply    also creates the missing dev secrets that can be filled from the environment
             (function URLs, SUPABASE_DEV_SERVICE_KEY, fixed values). The rest are listed for Ethan.
  --prod     production, read only, with SUPABASE_PROD_ACCESS_TOKEN. Never writes.
Exit code: 0 nothing missing, 1 something missing or failed, 2 usage.`;

const { values } = parseArgs({
  options: {
    apply: { type: 'boolean', default: false },
    prod: { type: 'boolean', default: false },
    help: { type: 'boolean', short: 'h', default: false },
  },
});
if (values.help) {
  console.log(USAGE);
  process.exit(0);
}
if (values.apply && values.prod) say.die('--apply works on dev only', 2);

type DevSource =
  | { function_url: string }
  | { env: string }
  | { value: string }
  | { manual: string };

interface SecretSpec {
  used_by: string;
  dev: DevSource;
}

const MIGRATIONS = 'supabase/migrations';
const SPEC_FILE = 'supabase/vault-secrets.json';
const API = 'https://api.supabase.com/v1';

export const vaultNamesIn = (sql: string): string[] => {
  const names = new Set<string>();
  const pattern = /from\s+vault\.decrypted_secrets\s+where\s+name\s*=\s*'([a-z0-9_]+)'/gi;
  for (const match of sql.matchAll(pattern)) if (match[1]) names.add(match[1]);
  return [...names];
};

const referenced = (): string[] => {
  const names = new Set<string>();
  for (const file of readdirSync(MIGRATIONS).filter((name) => name.endsWith('.sql'))) {
    for (const name of vaultNamesIn(readFileSync(join(MIGRATIONS, file), 'utf8'))) names.add(name);
  }
  return [...names].sort();
};

const specs = JSON.parse(readFileSync(SPEC_FILE, 'utf8')) as Record<string, SecretSpec>;
const ref = values.prod ? PROD_REF : DEV_REF;
const tokenName = values.prod ? 'SUPABASE_PROD_ACCESS_TOKEN' : 'SUPABASE_DEV_ACCESS_TOKEN';
const token = env(tokenName) ?? say.die(`${tokenName} is not set`);

const api = async <T>(method: string, path: string, body?: unknown): Promise<T> => {
  const response = await fetch(`${API}${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  if (!response.ok)
    throw new Error(`${method} ${path} answered ${response.status}: ${text.slice(0, 300)}`);
  return JSON.parse(text) as T;
};

const query = <T>(sql: string) =>
  api<T>('POST', `/projects/${ref}/database/query`, { query: sql, read_only: values.prod });

const literal = (value: string) => `'${value.replace(/'/g, "''")}'`;

const devValue = (source: DevSource): string | null => {
  if ('value' in source) return source.value;
  if ('env' in source) return env(source.env) ?? null;
  if ('function_url' in source) {
    const url = env('SUPABASE_DEV_URL');
    if (!url || url.includes(PROD_REF)) return null;
    return `${url.replace(/\/$/, '')}/functions/v1/${source.function_url}`;
  }
  return null;
};

const main = async () => {
  if (!values.prod) {
    const projects = await api<{ id?: string; ref?: string }[]>('GET', '/projects');
    if (projects.some((project) => project.id === PROD_REF || project.ref === PROD_REF))
      say.die(`${tokenName} can reach PRODUCTION. Use a token of the account that only owns dev.`);
  }
  const names = referenced();
  const unknown = names.filter((name) => !specs[name]);
  for (const name of unknown)
    say.bad(`${name} is read by a migration but missing from ${SPEC_FILE}`);

  const present = new Set(
    (await query<{ name: string }[]>('select name from vault.secrets')).map((row) => row.name),
  );
  say.step(`${values.prod ? 'Production' : 'Dev'} Vault (${ref})`);
  let missing = 0;
  for (const name of names) {
    const spec = specs[name];
    if (present.has(name)) {
      say.ok(`${name}`);
      continue;
    }
    if (values.apply && spec) {
      const value = devValue(spec.dev);
      if (value) {
        await query(`select vault.create_secret(${literal(value)}, ${literal(name)})`);
        say.ok(`${name} created`);
        continue;
      }
    }
    missing += 1;
    say.bad(`${name} missing (${spec?.used_by ?? 'unknown use'})`);
    if (!values.prod && spec && 'manual' in spec.dev) say.note(spec.dev.manual);
  }
  if (missing > 0 && !values.apply && !values.prod)
    say.note('make vault ARGS=--apply fills what the environment can');
  process.exit(missing > 0 || unknown.length > 0 ? 1 : 0);
};

await main();

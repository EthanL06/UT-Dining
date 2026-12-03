import { parseArgs } from 'node:util';
import type { Command, Context, Options } from '../context.ts';
import { CliError, type Output } from '../output.ts';
import type { Db, Target } from '../target.ts';

type Row = Record<string, unknown>;
type Tables = Record<string, Row[]>;

interface Result {
  data: unknown;
  error: { message: string } | null;
  count?: number | null;
}

interface State {
  table: string;
  action: 'select' | 'insert' | 'update' | 'delete';
  values?: Row | Row[];
  filters: ((row: Row) => boolean)[];
  orders: { column: string; ascending: boolean }[];
  limit?: number;
  range?: [number, number];
  shape: 'many' | 'single' | 'maybeSingle';
  head: boolean;
  count: boolean;
}

export interface FakeDb {
  db: Db;
  tables: Tables;
  invocations: { name: string; body: unknown }[];
}

const compare = (a: unknown, b: unknown) => {
  if (a === b) return 0;
  if (a === null || a === undefined) return 1;
  if (b === null || b === undefined) return -1;
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return String(a) < String(b) ? -1 : 1;
};

export const createFakeDb = (
  seed: Tables,
  options: { invoke?: (name: string, body: unknown) => Result } = {},
): FakeDb => {
  const tables: Tables = Object.fromEntries(
    Object.entries(seed).map(([name, rows]) => [name, rows.map((row) => ({ ...row }))]),
  );
  const invocations: FakeDb['invocations'] = [];
  let nextId = 1000;

  const execute = (state: State): Result => {
    tables[state.table] ??= [];
    const rows = tables[state.table];
    let affected: Row[];
    if (state.action === 'insert') {
      const values = Array.isArray(state.values) ? state.values : [state.values ?? {}];
      affected = values.map((value) => ({ id: value.id ?? String(nextId++), ...value }));
      rows.push(...affected);
    } else {
      affected = rows.filter((row) => state.filters.every((filter) => filter(row)));
      if (state.action === 'update') {
        for (const row of affected) Object.assign(row, state.values);
      }
      if (state.action === 'delete') {
        tables[state.table] = rows.filter((row) => !affected.includes(row));
      }
    }
    let result = [...affected];
    for (const order of [...state.orders].reverse()) {
      result.sort((a, b) => compare(a[order.column], b[order.column]) * (order.ascending ? 1 : -1));
    }
    if (state.range) result = result.slice(state.range[0], state.range[1] + 1);
    if (state.limit !== undefined) result = result.slice(0, state.limit);
    const copies = result.map((row) => ({ ...row }));
    const count = state.count ? affected.length : null;
    if (state.head) return { data: null, error: null, count };
    if (state.shape === 'many') return { data: copies, error: null, count };
    if (copies.length > 1) return { data: null, error: { message: 'More than one row' } };
    if (copies.length === 0 && state.shape === 'single') {
      return { data: null, error: { message: 'No rows found' } };
    }
    return { data: copies[0] ?? null, error: null, count };
  };

  const step = (state: State) => {
    let child: Promise<Result> | null = null;
    const promise = new Promise<Result>((resolve) => {
      queueMicrotask(() => resolve(child ?? execute(state)));
    });
    const next = (change: Partial<State>) => {
      const created = step({ ...state, ...change, filters: change.filters ?? state.filters });
      child = created;
      return created;
    };
    const filter = (test: (row: Row) => boolean) => next({ filters: [...state.filters, test] });
    return Object.assign(promise, {
      select: (_columns?: string, config?: { count?: string; head?: boolean }) =>
        next({ count: Boolean(config?.count), head: Boolean(config?.head) }),
      insert: (values: Row | Row[]) => next({ action: 'insert', values }),
      update: (values: Row) => next({ action: 'update', values }),
      delete: () => next({ action: 'delete' }),
      eq: (column: string, value: unknown) => filter((row) => row[column] === value),
      not: (column: string, operator: string, value: unknown) =>
        filter((row) =>
          operator === 'is' && value === null ? row[column] != null : row[column] !== value,
        ),
      match: (values: Row) =>
        filter((row) => Object.entries(values).every(([key, value]) => row[key] === value)),
      order: (column: string, config?: { ascending?: boolean }) =>
        next({ orders: [...state.orders, { column, ascending: config?.ascending ?? true }] }),
      limit: (limit: number) => next({ limit }),
      range: (from: number, to: number) => next({ range: [from, to] }),
      single: () => next({ shape: 'single' }),
      maybeSingle: () => next({ shape: 'maybeSingle' }),
    });
  };

  const db = {
    from: (table: string) =>
      step({
        table,
        action: 'select',
        filters: [],
        orders: [],
        shape: 'many',
        head: false,
        count: false,
      }),
    functions: {
      invoke: async (name: string, { body }: { body: unknown }) => {
        invocations.push({ name, body });
        return options.invoke?.(name, body) ?? { data: { success: true }, error: null };
      },
    },
  } as unknown as Db;

  return { db, tables, invocations };
};

export interface Run {
  data: unknown;
  text: string;
  notes: string[];
}

const TARGET = { name: 'local', url: 'http://127.0.0.1:54321' } as unknown as Target;

export const runCommand = async (
  commands: Command[],
  fake: FakeDb,
  argv: string[],
): Promise<Run> => {
  const command = commands.find((entry) => entry.path.every((part, index) => argv[index] === part));
  if (!command) throw new Error(`No command for ${argv.join(' ')}`);
  const parsed = parseArgs({
    args: argv.slice(command.path.length),
    options: {
      'dry-run': { type: 'boolean' },
      yes: { type: 'boolean' },
      ...command.options,
    },
    strict: true,
    allowPositionals: true,
  });
  const run: Run = { data: undefined, text: '', notes: [] };
  const out: Output = {
    json: false,
    result: (data, human) => {
      run.data = data;
      run.text = human ? human() : JSON.stringify(data);
    },
    note: (message) => {
      run.notes.push(message);
    },
  };
  const ctx: Context = {
    db: fake.db,
    target: TARGET,
    out,
    dryRun: Boolean(parsed.values['dry-run']),
  };
  await command.run(ctx, parsed.positionals, parsed.values as Options);
  return run;
};

export const failure = async (promise: Promise<unknown>): Promise<string> => {
  try {
    await promise;
  } catch (error) {
    if (error instanceof CliError) return error.message;
    throw error;
  }
  throw new Error('Expected the command to fail');
};

import { createHash } from 'node:crypto';
import { createServer, type IncomingMessage } from 'node:http';
import { buildRestTables, type FixtureData } from './e2e-fixtures.ts';

const port = Number(process.argv[2] ?? process.env.FIXTURE_PORT ?? 54331);
const data: FixtureData = process.argv[3] === 'sample' ? 'sample' : 'e2e';
const idleMinutes = Number(process.argv[4] ?? 0);
const centralDay = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago' }).format(new Date());
let day = centralDay();
let tables = buildRestTables(undefined, data);
const currentTables = () => {
  const today = centralDay();
  if (today !== day) {
    day = today;
    tables = buildRestTables(undefined, data);
  }
  return tables;
};
let idleTimer: ReturnType<typeof setTimeout> | undefined;
const resetIdle = () => {
  if (idleMinutes <= 0) return;
  if (idleTimer) clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    console.log(`No requests for ${idleMinutes} min, exiting`);
    process.exit(0);
  }, idleMinutes * 60_000);
};

type Row = Record<string, unknown>;

const DISH_SCORES: Record<FixtureData, { dish: string; liked: number; total: number }[]> = {
  e2e: [
    { dish: 'maestro grilled chicken', liked: 199, total: 212 },
    { dish: 'maestro veggie burger', liked: 25, total: 32 },
  ],
  sample: [
    { dish: 'scrambled eggs', liked: 38, total: 40 },
    { dish: 'grilled chicken breast', liked: 30, total: 34 },
    { dish: 'beef lasagna', liked: 15, total: 20 },
    { dish: 'chicken tikka masala', liked: 11, total: 14 },
    { dish: 'black bean burger', liked: 4, total: 12 },
  ],
};

const dishScores = () => {
  const j2 = currentTables().location?.find((row) => row.name === 'J2 Dining');
  if (!j2) return [];
  return DISH_SCORES[data].map((score) => ({ location_id: j2.id, ...score }));
};

const HOURLY_CROWD = [
  2, 1, 1, 0, 0, 0, 1, 4, 8, 10, 18, 30, 34, 26, 16, 12, 18, 28, 30, 24, 16, 10, 6, 3,
];

const placeId = (name: string) => currentTables().location?.find((row) => row.name === name)?.id;

const crowdNow = () => {
  const j2 = placeId('J2 Dining');
  const kins = placeId('Kins Dining');
  return [
    ...(j2
      ? [
          {
            location_id: j2,
            recent: 40,
            usual: 32,
            peak: 68,
            reports: [
              { level: 2, line: 10, age: 120 },
              { level: 2, line: 5, age: 540 },
            ],
          },
        ]
      : []),
    ...(kins ? [{ location_id: kins, recent: 9, usual: 20, peak: 45, reports: [] }] : []),
  ];
};

const crowdCurve = () =>
  Array.from({ length: 7 }, (_, weekday) =>
    Array.from({ length: 96 }, (_, slot) => ({
      weekday,
      slot,
      sessions: HOURLY_CROWD[Math.floor(slot / 4)] * (weekday === 0 || weekday === 6 ? 0.6 : 1),
    })),
  ).flat();

const versionOf = (value: unknown) => createHash('md5').update(JSON.stringify(value)).digest('hex');

const syncVersions = () => {
  const rows = currentTables();
  return {
    places: versionOf([rows.location, rows.location_type]),
    app_information: versionOf(rows.app_information),
    inbox: versionOf([rows.notifications, rows.notification_types]),
    dish_scores: versionOf(dishScores()),
  };
};

const parseList = (value: string) =>
  value
    .replace(/^\(|\)$/g, '')
    .split(',')
    .map((item) => item.trim().replace(/^"|"$/g, ''));

const applyFilter = (rows: Row[], column: string, filter: string): Row[] => {
  const dot = filter.indexOf('.');
  const operator = filter.slice(0, dot);
  const operand = filter.slice(dot + 1);
  switch (operator) {
    case 'eq':
      return rows.filter((row) => String(row[column]) === operand);
    case 'in': {
      const values = new Set(parseList(operand));
      return rows.filter((row) => values.has(String(row[column])));
    }
    default:
      throw new Error(`Unsupported filter ${column}=${filter}`);
  }
};

const applyOrder = (rows: Row[], order: string): Row[] => {
  const [column, direction = 'asc'] = order.split('.');
  const sign = direction === 'desc' ? -1 : 1;
  return [...rows].sort((a, b) => {
    const left = a[column] as string | number;
    const right = b[column] as string | number;
    if (left === right) return 0;
    return left > right ? sign : -sign;
  });
};

type SelectItem = { name: string; hint?: string; children: SelectItem[] | null };

const parseSelect = (input: string): SelectItem[] => {
  const items: SelectItem[] = [];
  let depth = 0;
  let start = 0;
  const push = (part: string) => {
    const trimmed = part.trim();
    if (!trimmed) return;
    const open = trimmed.indexOf('(');
    if (open === -1) {
      items.push({ name: trimmed, children: null });
      return;
    }
    const head = trimmed.slice(0, open);
    const [name, hint] = (head.includes(':') ? head.split(':')[1] : head).split('!');
    items.push({ name, hint, children: parseSelect(trimmed.slice(open + 1, -1)) });
  };
  for (let i = 0; i < input.length; i += 1) {
    if (input[i] === '(') depth += 1;
    if (input[i] === ')') depth -= 1;
    if (input[i] === ',' && depth === 0) {
      push(input.slice(start, i));
      start = i + 1;
    }
  }
  push(input.slice(start));
  return items;
};

const shape = (table: string, row: Row, select: SelectItem[]): Row => {
  const columns = select.filter((item) => item.children === null).map((item) => item.name);
  const result: Row = columns.includes('*')
    ? { ...row }
    : Object.fromEntries(columns.map((column) => [column, row[column]]));
  for (const item of select) {
    if (item.children === null) continue;
    const related = tables[item.name] ?? [];
    const manyKey = `${table}_id`;
    const oneKey = `${item.name}_id`;
    const parentHoldsKey = item.hint?.startsWith(`${table}_`) ?? false;
    if (!parentHoldsKey && related.length > 0 && manyKey in related[0]) {
      result[item.name] = related
        .filter((child) => child[manyKey] === row.id)
        .map((child) => shape(item.name, child, item.children ?? []));
    } else {
      const match = related.find((child) => child.id === row[oneKey]);
      result[item.name] = match ? shape(item.name, match, item.children ?? []) : null;
    }
  }
  return result;
};

const menuCalendar = () => {
  const byDate = new Map<string, Row[]>();
  for (const menu of currentTables().menu ?? []) {
    if (typeof menu.date !== 'string') continue;
    byDate.set(menu.date, [...(byDate.get(menu.date) ?? []), menu]);
  }
  return [...byDate.keys()].sort().map((date) => {
    const menus = (byDate.get(date) ?? []).sort((a, b) => Number(a.id) - Number(b.id));
    const parts = menus.map((menu) => `${menu.id}:${menu.updated_at ?? ''}`).join('|');
    return {
      date,
      version: createHash('md5').update(parts).digest('hex'),
      locations: [...new Set(menus.map((menu) => menu.location_id).filter((id) => id != null))],
    };
  });
};

const MENU_DAY_SELECT = parseSelect(
  '*,menu_category(*,food_item(*,nutrition!food_item_nutrition_id_fkey(*),allergens!food_item_allergens_id_fkey(*)))',
);

const menuDay = (date: unknown) =>
  (currentTables().menu ?? [])
    .filter((menu) => menu.date === date)
    .map((menu) => shape('menu', menu, MENU_DAY_SELECT));

const readJsonBody = async (req: IncomingMessage): Promise<Row> => {
  let body = '';
  for await (const chunk of req) body += chunk;
  if (!body) return {};
  const parsed: unknown = JSON.parse(body);
  return parsed && typeof parsed === 'object' ? (parsed as Row) : {};
};

const send = (res: import('node:http').ServerResponse, status: number, body: unknown) => {
  const json = JSON.stringify(body);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'access-control-allow-origin': '*',
  });
  res.end(json);
};

const FIXTURE_ADMIN_EMAIL = 'admin@fixture.test';

const fixtureAdmin = (req: IncomingMessage): Row | null => {
  const token = req.headers.authorization?.replace(/^Bearer /, '') ?? '';
  const [, payload, signature] = token.split('.');
  if (!payload || signature !== 'fixture') return null;
  try {
    const claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as Row;
    if (claims.email !== FIXTURE_ADMIN_EMAIL) return null;
    return {
      id: claims.sub,
      aud: 'authenticated',
      role: 'authenticated',
      email: FIXTURE_ADMIN_EMAIL,
      app_metadata: { provider: 'google', providers: ['google'] },
      user_metadata: {},
      created_at: '2026-01-01T00:00:00Z',
    };
  } catch {
    return null;
  }
};

const wantsObject = (req: IncomingMessage) =>
  (req.headers.accept ?? '').includes('application/vnd.pgrst.object+json');

const server = createServer((req, res) => {
  const url = new URL(req.url ?? '/', `http://127.0.0.1:${port}`);
  const match = url.pathname.match(/^\/rest\/v1\/([a-z_]+)$/);
  console.log(`${req.method} ${url.pathname}${url.search}`);
  resetIdle();

  if (url.pathname === '/health') return send(res, 200, { ok: true, data });
  if (url.pathname === '/api/status') {
    return send(res, 200, { status: 'operational', label: 'Operational', components: [] });
  }
  if (url.pathname === '/auth/v1/user') {
    const user = fixtureAdmin(req);
    return user ? send(res, 200, user) : send(res, 401, { message: 'Not signed in' });
  }
  if (url.pathname === '/rest/v1/rpc/is_dashboard_admin') {
    return send(res, 200, fixtureAdmin(req) !== null);
  }
  if (url.pathname === '/rest/v1/rpc/dish_scores') return send(res, 200, dishScores());
  if (url.pathname === '/rest/v1/rpc/crowd_now') return send(res, 200, crowdNow());
  if (url.pathname === '/rest/v1/rpc/crowd_curve') return send(res, 200, crowdCurve());
  if (url.pathname === '/rest/v1/rpc/crowd_settings') return send(res, 200, {});
  if (url.pathname === '/rest/v1/rpc/sync_versions') return send(res, 200, syncVersions());
  if (url.pathname === '/rest/v1/rpc/get_menu_calendar') return send(res, 200, menuCalendar());
  if (url.pathname === '/rest/v1/rpc/get_menu_day') {
    readJsonBody(req)
      .then((args) => send(res, 200, menuDay(args.arg_date ?? url.searchParams.get('arg_date'))))
      .catch((error: unknown) => send(res, 400, { message: String(error) }));
    return;
  }
  if (!match) return send(res, 404, { message: `No route for ${url.pathname}` });

  const table = match[1];
  if (table === 'dining_events') return send(res, 200, []);
  if (table === 'user_devices') {
    return req.method === 'GET' ? send(res, 200, []) : send(res, 201, null);
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return send(res, 405, { message: 'The fixture server is read-only' });
  }

  const source = currentTables()[table];
  if (!source) return send(res, 404, { message: `relation "public.${table}" does not exist` });

  try {
    let rows = source;
    for (const [key, value] of url.searchParams) {
      if (['select', 'order', 'offset', 'limit'].includes(key)) continue;
      rows = applyFilter(rows, key, value);
    }
    const order = url.searchParams.get('order');
    if (order) rows = applyOrder(rows, order);
    const offset = Number(url.searchParams.get('offset') ?? 0);
    const limit = url.searchParams.get('limit');
    rows = rows.slice(offset, limit === null ? undefined : offset + Number(limit));
    const select = parseSelect(url.searchParams.get('select') ?? '*');
    const shaped = rows.map((row) => shape(table, row, select));
    if (wantsObject(req)) {
      return shaped.length === 1
        ? send(res, 200, shaped[0])
        : send(res, 406, { message: `Expected one row, found ${shaped.length}` });
    }
    return send(res, 200, shaped);
  } catch (error) {
    return send(res, 400, { message: (error as Error).message });
  }
});

server.listen(port, '127.0.0.1', () => {
  resetIdle();
  const counts = Object.entries(tables)
    .map(([name, rows]) => `${name}=${rows.length}`)
    .join(' ');
  console.log(`Fixture server on http://127.0.0.1:${port}, ${data} data (${counts})`);
});

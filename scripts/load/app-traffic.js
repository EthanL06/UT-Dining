import { check } from 'k6';
import exec from 'k6/execution';
import http from 'k6/http';
import { Counter, Rate, Trend } from 'k6/metrics';

const traffic = JSON.parse(open('./traffic.json'));

const PROD_REF = 'yrmylgizphirqqkzgbth';
const URL = (__ENV.SUPABASE_URL || '').replace(/\/$/, '');
const ANON_KEY = __ENV.SUPABASE_ANON_KEY || '';
const SERVICE_KEY = __ENV.SUPABASE_SERVICE_ROLE_KEY || '';
const MENU_FILES = (__ENV.MENU_FILES_URL || '').replace(/\/$/, '');
const MENU_FILES_PATH = '/api/menus/v1';
const PROFILE = __ENV.PROFILE || 'smoke';
const SCALE = Number(__ENV.SCALE || 10);
const MAX_SCALE = Number(__ENV.MAX_SCALE || 40);
const VOTERS = Number(__ENV.VOTERS || traffic.voters);
const PAGE_SIZE = 1000;
const VOTE_RESULTS = ['saved', 'cleared', 'limited', 'not_served'];

if (!URL || !ANON_KEY) throw new Error('Set SUPABASE_URL and SUPABASE_ANON_KEY');
if (URL.includes(PROD_REF) || __ENV.SUPABASE_PROD_URL === URL) {
  throw new Error('This load test never runs against production');
}
if (/^https:\/\/(www\.)?utdining\.app$/.test(MENU_FILES)) {
  throw new Error('Menu files come from the staging site, never utdining.app');
}

const PROFILES = {
  smoke: [{ duration: '1m', scale: 1 }],
  peak: [
    { duration: '1m', scale: 1 },
    { duration: '3m', scale: SCALE },
    { duration: '10m', scale: SCALE },
  ],
  stress: [
    { duration: '1m', scale: 1 },
    { duration: '3m', scale: 10 },
    { duration: '3m', scale: 10 },
    { duration: '2m', scale: MAX_SCALE / 2 },
    { duration: '2m', scale: MAX_SCALE / 2 },
    { duration: '2m', scale: MAX_SCALE },
    { duration: '2m', scale: MAX_SCALE },
  ],
};

const plan = PROFILES[PROFILE];
if (!plan) throw new Error(`PROFILE must be one of ${Object.keys(PROFILES).join(', ')}`);

const perMinute = (base, scale) => Math.max(1, Math.round(base * scale));

const arrivals = (fn, base) => {
  const peakRate = perMinute(base, Math.max(...plan.map((stage) => stage.scale)));
  return {
    executor: 'ramping-arrival-rate',
    exec: fn,
    startRate: perMinute(base, 1),
    timeUnit: '1m',
    preAllocatedVUs: Math.max(5, Math.ceil(peakRate / 10)),
    maxVUs: Math.max(20, peakRate * 2),
    stages: plan.map((stage) => ({
      duration: stage.duration,
      target: perMinute(base, stage.scale),
    })),
  };
};

export const options = {
  scenarios: {
    app_open: arrivals('appOpen', traffic.appOpensPerMinute),
    vote: arrivals('vote', traffic.votesPerMinute),
    website: arrivals('website', traffic.websiteVisitsPerMinute),
  },
  thresholds: {
    app_open_ok: ['rate>0.99'],
    app_open_duration: ['p(95)<5000'],
    'http_req_duration{expected_response:true}': ['p(95)<2000'],
    http_req_failed: ['rate<0.01'],
  },
  summaryTrendStats: ['avg', 'med', 'p(90)', 'p(95)', 'p(99)', 'max'],
  discardResponseBodies: false,
  userAgent: 'ut-dining-load-test',
};

const appOpens = new Counter('app_opens');
const appOpenOk = new Rate('app_open_ok');
const appOpenDuration = new Trend('app_open_duration', true);
const menuDayDownloads = new Counter('menu_day_downloads');
const votes = new Counter('votes');
const signIns = new Rate('anon_sign_in_ok');

const recent = [];

const abortIfBroken = (ok) => {
  if (PROFILE !== 'stress') return;
  recent.push(ok);
  if (recent.length > 20) recent.shift();
  if (recent.length === 20 && recent.filter((item) => !item).length >= 15) {
    exec.test.abort('Most app opens are failing, so the stress test stopped to save quota');
  }
};

const headers = (deviceId, token) => ({
  apikey: ANON_KEY,
  Authorization: `Bearer ${token || ANON_KEY}`,
  'Accept-Encoding': 'gzip',
  'Content-Type': 'application/json',
  'x-device-id': deviceId,
});

const get = (path, name, deviceId, extra = {}) => ({
  method: 'GET',
  url: `${URL}/rest/v1/${path}`,
  params: { headers: { ...headers(deviceId), ...extra.headers }, tags: { name }, ...extra.params },
});

const rpc = (fn, body, name, deviceId, token) => ({
  method: 'POST',
  url: `${URL}/rest/v1/rpc/${fn}`,
  body: JSON.stringify(body),
  params: { headers: headers(deviceId, token), tags: { name } },
});

let notes = 0;

const note = (response) => {
  if (response.status < 400 || response.status === 406 || notes >= 5) return response;
  notes += 1;
  console.warn(
    `${response.request.method} ${response.url.split('?')[0]} ${response.status}: ${String(response.body).slice(0, 200)}`,
  );
  return response;
};

const send = (request) =>
  note(http.request(request.method, request.url, request.body || null, request.params));

const pick = (items) => items[Math.floor(Math.random() * items.length)];

const centralDate = (offsetDays = 0) =>
  new Date(Date.now() - 6 * 3600 * 1000 + offsetDays * 86400 * 1000).toISOString().slice(0, 10);

const menuFile = (path, name) => ({
  method: 'GET',
  url: `${MENU_FILES}${MENU_FILES_PATH}/${path}`,
  params: { headers: { 'Accept-Encoding': 'gzip' }, tags: { name } },
});

const menuDayRequest = (date, name, deviceId) =>
  MENU_FILES
    ? menuFile(`days/${date}.json`, name)
    : get(
        `menu?select=*,menu_category(*,food_item(*,nutrition!food_item_nutrition_id_fkey(*),allergens!food_item_allergens_id_fkey(*)))&date=eq.${date}`,
        name,
        deviceId,
      );

const menuCalendarRequest = (name, deviceId) =>
  MENU_FILES ? menuFile('calendar.json', name) : rpc('get_menu_calendar', {}, name, deviceId);

const menuVersions = (deviceId) => {
  if (MENU_FILES) {
    const response = send(menuCalendarRequest('menu versions file', deviceId));
    if (response.status !== 200) return { ok: false, rows: [] };
    return { ok: true, rows: response.json() };
  }
  const rows = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const response = send(
      get(
        `menu?select=id,date,updated_at&order=id&offset=${from}&limit=${PAGE_SIZE}`,
        'sync menu versions',
        deviceId,
      ),
    );
    if (response.status !== 200) return { ok: false, rows };
    const page = response.json();
    rows.push(...page);
    if (page.length < PAGE_SIZE) return { ok: true, rows };
  }
};

const signInAnonymously = () => {
  const response = http.post(
    `${URL}/auth/v1/signup`,
    JSON.stringify({ data: { load_test: true }, gotrue_meta_security: {} }),
    {
      headers: { apikey: ANON_KEY, 'Content-Type': 'application/json' },
      tags: { name: 'anonymous sign-in' },
      responseCallback: http.expectedStatuses(200, 429),
    },
  );
  const ok = response.status === 200 && Boolean(response.json('access_token'));
  signIns.add(ok);
  return ok ? { token: response.json('access_token'), id: response.json('user.id') } : null;
};

const servedDishes = () => {
  for (const offset of [0, -1, -2]) {
    const response = send(
      get(
        `menu?select=location_id,menu_category(food_item(name))&date=eq.${centralDate(offset)}&limit=20&menu_category.limit=4&menu_category.food_item.limit=5`,
        'setup dishes',
        'loadtest-setup',
      ),
    );
    if (response.status !== 200) continue;
    const dishes = response.json().flatMap((menu) =>
      (menu.menu_category || []).flatMap((category) =>
        (category.food_item || []).map((food) => ({
          locationId: menu.location_id,
          dish: food.name,
        })),
      ),
    );
    if (dishes.length > 0) return dishes;
  }
  return [];
};

export function setup() {
  const dates = [...new Set(menuVersions('loadtest-setup').rows.map((row) => row.date))].filter(
    (date) => date >= centralDate(-3),
  );
  if (dates.length === 0) throw new Error('The target has no menus to sync');
  const voters = [];
  for (let index = 0; index < VOTERS; index += 1) {
    const voter = signInAnonymously();
    if (!voter) break;
    voters.push(voter);
  }
  const tokens = voters.map((voter) => voter.token);
  const voterIds = voters.map((voter) => voter.id);
  const dishes = servedDishes();
  console.log(
    `Target ${URL}${MENU_FILES ? ` with menu files from ${MENU_FILES}` : ''}: ${dates.length} menu days, ${tokens.length}/${VOTERS} voters signed in, ${dishes.length} dishes to vote on, profile ${PROFILE}`,
  );
  return { dates, tokens, voterIds, dishes };
}

export function appOpen(data) {
  const deviceId = `loadtest-${crypto.randomUUID()}`;
  const started = Date.now();
  appOpens.add(1);

  const downloadTables = !MENU_FILES || Math.random() < traffic.tableDownloadShare;
  const shared = http
    .batch([
      ...(MENU_FILES ? [rpc('sync_versions', {}, 'sync table versions', deviceId)] : []),
      ...(downloadTables
        ? [
            get('location?select=*&order=id', 'sync location', deviceId),
            get('location_type?select=*&order=id', 'sync location_type', deviceId),
            get('app_information?select=*&order=id', 'sync app_information', deviceId),
            get('notifications?select=*&order=id', 'sync notifications', deviceId),
            get('notification_types?select=*&order=id', 'sync notification_types', deviceId),
            rpc('dish_scores', {}, 'sync dish_scores', deviceId),
          ]
        : []),
      menuCalendarRequest('menu calendar', deviceId),
    ])
    .map(note);
  const versions = menuVersions(deviceId);
  let ok = shared.every((response) => response.status === 200) && versions.ok;

  if (ok && Math.random() < traffic.menuDayShare) {
    const date = pick(data.dates);
    let response = send(menuDayRequest(date, 'menu day download', deviceId));
    if (MENU_FILES && response.status !== 200) {
      response = send(rpc('get_menu_day', { arg_date: date }, 'menu day fallback', deviceId));
    }
    menuDayDownloads.add(1);
    ok = response.status === 200;
  }

  const device = send(
    get(`user_devices?select=push_token&device_id=eq.${deviceId}`, 'push token check', deviceId, {
      headers: { Accept: 'application/vnd.pgrst.object+json' },
      params: { responseCallback: http.expectedStatuses(200, 406) },
    }),
  );
  ok = ok && (device.status === 200 || device.status === 406);

  if (Math.random() < traffic.newDeviceShare) {
    const response = note(
      http.post(
        `${URL}/rest/v1/user_devices`,
        JSON.stringify({
          device_id: deviceId,
          push_token: `ExponentPushToken[${deviceId}]`,
          updated_at: new Date().toISOString(),
        }),
        {
          headers: { ...headers(deviceId), Prefer: 'return=minimal' },
          tags: { name: 'push token register' },
        },
      ),
    );
    ok = ok && response.status === 201;
  }

  if (Math.random() < traffic.favoritesShare) {
    const response = send(
      rpc(
        'set_device_favorites',
        {
          p_device_id: deviceId,
          p_favorites: [
            { name: 'Load Test Dish A', location: 'Load Test Hall' },
            { name: 'Load Test Dish B', location: 'Load Test Hall' },
          ],
        },
        'favorites for alerts',
        deviceId,
      ),
    );
    ok = ok && response.status === 200;
  }

  appOpenDuration.add(Date.now() - started);
  appOpenOk.add(ok);
  check(ok, { 'app open synced': (value) => value });
  abortIfBroken(ok);
}

export function vote(data) {
  if (data.tokens.length === 0 || data.dishes.length === 0) return;
  const deviceId = `loadtest-${crypto.randomUUID()}`;
  const token = pick(data.tokens);
  const { locationId, dish } = pick(data.dishes);
  const response = send(
    rpc(
      'rate_dish',
      { p_location_id: locationId, p_dish: dish, p_value: pick([1, -1]) },
      'rate dish',
      deviceId,
      token,
    ),
  );
  const result = response.status === 200 ? response.json() : `http ${response.status}`;
  votes.add(1, { result: String(result) });
  check(result, { 'vote accepted': (value) => VOTE_RESULTS.includes(value) });
  if (result === 'saved' || result === 'cleared') {
    send(rpc('dish_scores', {}, 'scores after vote', deviceId));
  }
}

export function website(data) {
  const visitor = `loadtest-web-${crypto.randomUUID()}`;
  const calendar = send(menuCalendarRequest('website calendar', visitor));
  const day = send(
    MENU_FILES
      ? menuFile(`days/${pick(data.dates)}.json`, 'website menu day')
      : rpc('get_menu_day', { arg_date: pick(data.dates) }, 'website menu day', visitor),
  );
  check(null, {
    'website menus loaded': () => calendar.status === 200 && day.status === 200,
  });
}

export function teardown(data) {
  if (!SERVICE_KEY) {
    console.warn(`Set SUPABASE_SERVICE_ROLE_KEY to remove the voters: ${data.voterIds.join(' ')}`);
    return;
  }
  const admin = { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}` };
  const removed = data.voterIds.filter(
    (id) =>
      http.del(`${URL}/auth/v1/admin/users/${id}`, null, {
        headers: admin,
        tags: { name: 'teardown voter' },
      }).status === 200,
  );
  console.log(`Removed ${removed.length}/${data.voterIds.length} load test voters and their votes`);
}

const PROD_REF = 'yrmylgizphirqqkzgbth';
const url = (process.env.SUPABASE_URL ?? '').replace(/\/$/, '');
const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';

if (!url || !key) throw new Error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY');
if (url.includes(PROD_REF)) {
  throw new Error('Load test cleanup never runs against production');
}

const headers = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };

const call = async (path: string, init: RequestInit = {}) => {
  const response = await fetch(`${url}${path}`, {
    ...init,
    headers: { ...headers, ...init.headers },
  });
  if (!response.ok) throw new Error(`${init.method ?? 'GET'} ${path} failed: ${response.status}`);
  return response;
};

const deleteRows = async (table: string, column: string) => {
  const response = await call(`/rest/v1/${table}?${column}=like.loadtest-*`, {
    method: 'DELETE',
    headers: { Prefer: 'return=representation' },
  });
  const rows: unknown[] = await response.json();
  console.log(`${table}: removed ${rows.length} load test rows`);
};

await deleteRows('user_devices', 'device_id');
await deleteRows('device_favorites', 'device_id');
await deleteRows('favorite_alert_sends', 'device_id');

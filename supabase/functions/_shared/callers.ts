import { createClient } from 'jsr:@supabase/supabase-js@2.120.0';

export const createCallerCheck = ({
  supabaseUrl,
  serviceRoleKey,
  anonKey,
  allowAdmins = true,
}: {
  supabaseUrl: string;
  serviceRoleKey: string;
  anonKey?: string;
  allowAdmins?: boolean;
}) => {
  const isProjectSecretKey = async (key: string) => {
    const client = createClient(supabaseUrl, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { error } = await client.auth.admin.listUsers({ page: 1, perPage: 1 });
    return !error;
  };

  return async (req: Request) => {
    const authorization = req.headers.get('Authorization');
    if (!authorization) return false;
    const token = authorization.replace(/^Bearer\s+/i, '').trim();
    if (token === serviceRoleKey) return true;
    if (token.startsWith('sb_secret_')) return isProjectSecretKey(token);
    if (!allowAdmins || !anonKey) return false;
    const caller = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authorization } },
    });
    const { data } = await caller.rpc('is_dashboard_admin');
    return data === true;
  };
};

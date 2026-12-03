import { createServerClient } from '@supabase/ssr';
import type { Database } from '@ut-dining/supabase';
import { cookies } from 'next/headers';
import { getSupabaseEnv } from './env';

export async function createClient() {
  const cookieStore = await cookies();
  const { url, anonKey } = getSupabaseEnv();

  return createServerClient<Database>(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {}
      },
    },
  });
}

export async function createAdminClient() {
  const supabase = await createClient();
  const { data: isAdmin, error } = await supabase.rpc('is_dashboard_admin');
  if (error || !isAdmin) throw new Error('Only dashboard admins can make this change.');
  return supabase;
}

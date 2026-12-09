import { createClient } from '@supabase/supabase-js';
import type { Database } from '@ut-dining/supabase';
import { createMMKV } from 'react-native-mmkv';

const storage = createMMKV({ id: 'ratings-auth' });

export const anonymousClient = createClient<Database>(
  process.env.EXPO_PUBLIC_SUPABASE_URL as string,
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY as string,
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
      storageKey: 'ratings-session',
      storage: {
        getItem: (key) => storage.getString(key) ?? null,
        setItem: (key, value) => storage.set(key, value),
        removeItem: (key) => {
          storage.remove(key);
        },
      },
    },
  },
);

export const ensureAnonymousSession = async () => {
  const { data } = await anonymousClient.auth.getSession();
  if (data.session) return;
  const { data: signedIn, error } = await anonymousClient.auth.signInAnonymously();
  if (error || !signedIn.session) throw new Error(error?.message ?? 'No session after sign-in');
};

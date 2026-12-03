import { createClient } from '@supabase/supabase-js';
import { type DishVote, ownVoteCounted, singleFlight } from '@ut-dining/core';
import type { Database } from '@ut-dining/supabase';
import { createMMKV } from 'react-native-mmkv';
import { writerDb } from '~/services/database/connection';
import { getLocationIdByName } from '~/services/database/dishScores';
import { refreshDishScores } from '~/services/database/sync';
import {
  type DishVoteResult,
  type PendingDishVote,
  useDishVotesStore,
} from '~/store/useDishVotesStore';
import { log } from '~/utils/log';

const storage = createMMKV({ id: 'ratings-auth' });

const ratingsClient = createClient<Database>(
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

const RESULTS: readonly DishVoteResult[] = ['saved', 'cleared', 'limited', 'not_served'];

const signIn = async () => {
  const { data, error } = await ratingsClient.auth.signInAnonymously();
  if (error || !data.session) throw new Error(error?.message ?? 'No session after sign-in');
  return data.session;
};

const ensureSession = async () => {
  const { data } = await ratingsClient.auth.getSession();
  const session = data.session ?? (await signIn());
  const createdAt = Date.parse(session.user.created_at);
  if (Number.isFinite(createdAt)) useDishVotesStore.getState().setAccountCreatedAt(createdAt);
};

const sendVote = async (vote: PendingDishVote): Promise<DishVoteResult> => {
  const locationId = await getLocationIdByName(writerDb, vote.locationName);
  if (!locationId) return 'not_served';
  await ensureSession();
  const { data, error } = await ratingsClient.rpc('rate_dish', {
    p_location_id: locationId,
    p_dish: vote.dish,
    p_value: vote.value,
  });
  if (error) throw new Error(error.message);
  const result = RESULTS.find((item) => item === data);
  if (!result) throw new Error(`Unexpected rate_dish result ${String(data)}`);
  return result;
};

export const flushDishVotes = singleFlight(async () => {
  const tried = new Set<string>();
  let sent = false;
  for (;;) {
    const next = Object.values(useDishVotesStore.getState().pending).find(
      (vote) => !tried.has(`${vote.key}:${vote.seq}`),
    );
    if (!next) break;
    tried.add(`${next.key}:${next.seq}`);
    try {
      useDishVotesStore.getState().settle(next, await sendVote(next));
      sent = true;
    } catch (error) {
      log.warn('Dish vote did not send', { error });
      break;
    }
  }
  if (!sent) return;
  const { accountCreatedAt } = useDishVotesStore.getState();
  if (!ownVoteCounted(accountCreatedAt, Date.now())) return;
  try {
    if (await refreshDishScores()) useDishVotesStore.getState().bumpScoresRevision();
  } catch (error) {
    log.warn('Dish scores did not refresh', { error });
  }
});

export const rateDish = (locationName: string, dish: string, value: DishVote | 0) => {
  useDishVotesStore.getState().vote(locationName, dish, value);
  void flushDishVotes();
};

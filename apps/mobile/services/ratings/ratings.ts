import { type DishVote, singleFlight } from '@ut-dining/core';
import { anonymousClient, ensureAnonymousSession } from '~/services/account/anonymousSession';
import { getWriterDb } from '~/services/database/connection';
import { getLocationIdByName } from '~/services/database/dishScores';
import { refreshDishScores } from '~/services/database/sync';
import {
  type DishVoteResult,
  type PendingDishVote,
  useDishVotesStore,
} from '~/store/useDishVotesStore';
import { log } from '~/utils/log';

const RESULTS: readonly DishVoteResult[] = ['saved', 'cleared', 'limited', 'not_served'];

const sendVote = async (vote: PendingDishVote): Promise<DishVoteResult> => {
  const locationId = await getLocationIdByName(getWriterDb(), vote.locationName);
  if (!locationId) return 'not_served';
  await ensureAnonymousSession();
  const { data, error } = await anonymousClient.rpc('rate_dish', {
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

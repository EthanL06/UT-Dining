import { useQuery } from '@tanstack/react-query';
import {
  type DishRatingView,
  type DishScore,
  dishRatingView,
  dishScoreKey,
  ownVoteCounted,
  withOwnVote,
} from '@ut-dining/core';
import { useCallback } from 'react';
import { getDishScores } from '~/services/database/database';
import { useDishVotesStore } from '~/store/useDishVotesStore';
import { getTodayInCentralTime } from '~/utils/date';
import { useDatabase } from './useDatabase';

export const DISH_SCORES_QUERY_KEY = 'dishScores';

const EMPTY_SCORES = new Map<string, DishScore>();

export const useDishScores = () => {
  const db = useDatabase();
  const revision = useDishVotesStore((state) => state.scoresRevision);
  const votes = useDishVotesStore((state) => state.votes);
  const counted = useDishVotesStore((state) => ownVoteCounted(state.accountCreatedAt, Date.now()));
  const query = useQuery({
    queryKey: [DISH_SCORES_QUERY_KEY, revision],
    queryFn: () => getDishScores(db),
    placeholderData: (previous) => previous,
  });
  const scores = query.data ?? EMPTY_SCORES;
  const scoreFor = useCallback(
    (locationName: string, dish: string) => {
      const key = dishScoreKey(locationName, dish);
      return withOwnVote(scores.get(key), votes[key] ?? null, counted);
    },
    [scores, votes, counted],
  );
  return { loaded: query.data !== undefined, scoreFor };
};

export const useDishRating = (
  locationName: string,
  dish: string,
  menuDate: string,
): DishRatingView => {
  const { loaded, scoreFor } = useDishScores();
  const vote = useDishVotesStore((state) => state.votes[dishScoreKey(locationName, dish)] ?? null);
  return dishRatingView({
    scoresLoaded: loaded,
    menuDate,
    today: getTodayInCentralTime(),
    score: scoreFor(locationName, dish),
    vote,
  });
};

import { useQuery } from '@tanstack/react-query';
import { type DishRatingView, type DishScore, dishRatingView, dishScoreKey } from '@ut-dining/core';
import { useCallback } from 'react';
import { getDishScores } from '~/services/database/database';
import { useDishVotesStore } from '~/store/useDishVotesStore';
import { getTodayInCentralTime } from '~/utils/date';
import { useDatabase } from './useDatabase';
import { useFeatureEnabled } from './useFeatureSwitches';

export const DISH_SCORES_QUERY_KEY = 'dishScores';

const EMPTY_SCORES = new Map<string, DishScore>();

export const useDishScores = () => {
  const db = useDatabase();
  const ratingsOn = useFeatureEnabled('ratings');
  const revision = useDishVotesStore((state) => state.scoresRevision);
  const query = useQuery({
    queryKey: [DISH_SCORES_QUERY_KEY, revision],
    queryFn: () => getDishScores(db),
    staleTime: Number.POSITIVE_INFINITY,
    placeholderData: (previous) => previous,
  });
  const scores = query.data ?? EMPTY_SCORES;
  const scoreFor = useCallback(
    (locationName: string, dish: string) =>
      ratingsOn ? scores.get(dishScoreKey(locationName, dish)) : undefined,
    [scores, ratingsOn],
  );
  return { loaded: query.data !== undefined, ratingsOn, scoreFor };
};

export const useDishRating = (
  locationName: string,
  dish: string,
  menuDate: string,
): DishRatingView => {
  const { loaded, ratingsOn, scoreFor } = useDishScores();
  const vote = useDishVotesStore((state) => state.votes[dishScoreKey(locationName, dish)] ?? null);
  if (!ratingsOn) return { kind: 'unavailable' };
  return dishRatingView({
    scoresLoaded: loaded,
    menuDate,
    today: getTodayInCentralTime(),
    score: scoreFor(locationName, dish),
    vote,
  });
};

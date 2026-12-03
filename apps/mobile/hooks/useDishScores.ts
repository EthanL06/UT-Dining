import { useQuery } from '@tanstack/react-query';
import { type DishRatingView, type DishScore, dishRatingView, dishScoreKey } from '@ut-dining/core';
import { getDishScores } from '~/services/database/database';
import { useDishVote } from '~/store/useDishVotesStore';
import { getTodayInCentralTime } from '~/utils/date';
import { useDatabase } from './useDatabase';

export const DISH_SCORES_QUERY_KEY = ['dishScores'];

const EMPTY_SCORES = new Map<string, DishScore>();

export const useDishScores = () => {
  const db = useDatabase();
  const query = useQuery({
    queryKey: DISH_SCORES_QUERY_KEY,
    queryFn: () => getDishScores(db),
  });
  return { loaded: query.isSuccess, scores: query.data ?? EMPTY_SCORES };
};

export const useDishRating = (
  locationName: string,
  dish: string,
  menuDate: string,
): DishRatingView => {
  const { loaded, scores } = useDishScores();
  const vote = useDishVote(locationName, dish);
  return dishRatingView({
    scoresLoaded: loaded,
    menuDate,
    today: getTodayInCentralTime(),
    score: scores.get(dishScoreKey(locationName, dish)),
    vote,
  });
};

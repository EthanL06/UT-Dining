import { type DishVote, dishScoreKey } from '@ut-dining/core';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { zustandStorage } from './rnmmkv-storage';

export type PendingDishVote = {
  key: string;
  locationName: string;
  dish: string;
  value: DishVote | 0;
  seq: number;
};

export type DishVoteResult = 'saved' | 'cleared' | 'limited' | 'not_served';

interface DishVotesState {
  votes: Record<string, DishVote>;
  pending: Record<string, PendingDishVote>;
  nextSeq: number;
  dismissedCheckins: string[];
  accountCreatedAt: number | null;
  scoresRevision: number;
  setAccountCreatedAt: (createdAt: number) => void;
  bumpScoresRevision: () => void;
  vote: (locationName: string, dish: string, value: DishVote | 0) => void;
  settle: (vote: PendingDishVote, result: DishVoteResult) => void;
  dismissCheckin: (key: string) => void;
}

const KEPT_DISMISSALS = 30;

const withoutKey = <T>(record: Record<string, T>, key: string) => {
  const { [key]: _removed, ...rest } = record;
  return rest;
};

export const useDishVotesStore = create<DishVotesState>()(
  persist(
    (set, get) => ({
      votes: {},
      pending: {},
      nextSeq: 1,
      dismissedCheckins: [],
      accountCreatedAt: null,
      scoresRevision: 0,
      setAccountCreatedAt: (createdAt) => set({ accountCreatedAt: createdAt }),
      bumpScoresRevision: () => set((state) => ({ scoresRevision: state.scoresRevision + 1 })),
      dismissCheckin: (key) =>
        set((state) => ({
          dismissedCheckins: [...state.dismissedCheckins.filter((item) => item !== key), key].slice(
            -KEPT_DISMISSALS,
          ),
        })),
      vote: (locationName, dish, value) => {
        const key = dishScoreKey(locationName, dish);
        const seq = get().nextSeq;
        set((state) => ({
          nextSeq: seq + 1,
          votes: value === 0 ? withoutKey(state.votes, key) : { ...state.votes, [key]: value },
          pending: { ...state.pending, [key]: { key, locationName, dish, value, seq } },
        }));
      },
      settle: (vote, result) => {
        if (get().pending[vote.key]?.seq !== vote.seq) return;
        set((state) => ({
          pending: withoutKey(state.pending, vote.key),
          votes: result === 'not_served' ? withoutKey(state.votes, vote.key) : state.votes,
        }));
      },
    }),
    {
      name: 'dish-votes-storage',
      storage: createJSONStorage(() => zustandStorage),
      partialize: (state) => ({
        votes: state.votes,
        pending: state.pending,
        nextSeq: state.nextSeq,
        dismissedCheckins: state.dismissedCheckins,
        accountCreatedAt: state.accountCreatedAt,
      }),
    },
  ),
);

export const useDishVote = (locationName: string, dish: string): DishVote | null =>
  useDishVotesStore((state) => state.votes[dishScoreKey(locationName, dish)] ?? null);

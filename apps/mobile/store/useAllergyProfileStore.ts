import {
  type AllergenKey,
  type AllergyProfile,
  type DietKey,
  EMPTY_ALLERGY_PROFILE,
  parseAllergyProfile,
  toggleProfileKey,
} from '@ut-dining/core';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { zustandStorage } from './rnmmkv-storage';

type AllergyProfileState = {
  profile: AllergyProfile;
  toggleAllergen: (key: AllergenKey) => void;
  toggleDiet: (key: DietKey) => void;
  setHideMatches: (hide: boolean) => void;
  resetProfile: () => void;
  setProfile: (profile: AllergyProfile) => void;
};

export const useAllergyProfileStore = create<AllergyProfileState>()(
  persist(
    (set) => ({
      profile: EMPTY_ALLERGY_PROFILE,
      toggleAllergen: (key) =>
        set((state) => ({
          profile: { ...state.profile, avoid: toggleProfileKey(state.profile.avoid, key) },
        })),
      toggleDiet: (key) =>
        set((state) => ({
          profile: { ...state.profile, diets: toggleProfileKey(state.profile.diets, key) },
        })),
      setHideMatches: (hide) =>
        set((state) => ({ profile: { ...state.profile, hideMatches: hide } })),
      resetProfile: () => set({ profile: EMPTY_ALLERGY_PROFILE }),
      setProfile: (profile) => set({ profile }),
    }),
    {
      name: 'allergy-profile',
      storage: createJSONStorage(() => zustandStorage),
      partialize: (state) => ({ profile: state.profile }),
      merge: (persisted, current) => ({
        ...current,
        profile: parseAllergyProfile((persisted as { profile?: unknown } | undefined)?.profile),
      }),
    },
  ),
);

export const useAllergyProfile = () => useAllergyProfileStore((state) => state.profile);

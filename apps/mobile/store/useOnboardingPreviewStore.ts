import { create } from 'zustand';

interface OnboardingPreviewState {
  step: number | null;
  setStep: (step: number | null) => void;
}

export const useOnboardingPreviewStore = create<OnboardingPreviewState>()((set) => ({
  step: null,
  setStep: (step) => set({ step }),
}));

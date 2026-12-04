import { create } from 'zustand';

interface ReportToastState {
  shownAt: number | null;
  show: () => void;
  hide: () => void;
}

export const useReportToastStore = create<ReportToastState>((set) => ({
  shownAt: null,
  show: () => set({ shownAt: Date.now() }),
  hide: () => set({ shownAt: null }),
}));

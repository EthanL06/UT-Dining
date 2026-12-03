import { create } from 'zustand';
import { miscStorage } from './misc-storage';

const TRACKED_KEY = 'closing-activity-tracked';

export type TrackedClosing = { location: string; closesAt: number };

export type ClosingNotice = { kind: 'started' | 'stopped'; location: string; id: number };

const readTracked = (): TrackedClosing | null => {
  const raw = miscStorage.getString(TRACKED_KEY);
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (
      typeof value === 'object' &&
      value !== null &&
      'location' in value &&
      'closesAt' in value &&
      typeof value.location === 'string' &&
      typeof value.closesAt === 'number'
    ) {
      return { location: value.location, closesAt: value.closesAt };
    }
  } catch {
    return null;
  }
  return null;
};

interface ClosingActivityState {
  tracked: TrackedClosing | null;
  setTracked: (tracked: TrackedClosing | null) => void;
  notice: ClosingNotice | null;
  showNotice: (kind: ClosingNotice['kind'], location: string) => void;
  clearNotice: (id: number) => void;
}

export const useClosingActivityStore = create<ClosingActivityState>((set) => ({
  tracked: readTracked(),
  setTracked: (tracked) => {
    if (tracked) miscStorage.set(TRACKED_KEY, JSON.stringify(tracked));
    else miscStorage.remove(TRACKED_KEY);
    set({ tracked });
  },
  notice: null,
  showNotice: (kind, location) => set({ notice: { kind, location, id: Date.now() } }),
  clearNotice: (id) => set((state) => (state.notice?.id === id ? { notice: null } : state)),
}));

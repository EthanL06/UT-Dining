import { create } from 'zustand';
import { miscStorage } from './misc-storage';

const TRACKED_KEY = 'closing-activity-tracked';

export type TrackedClosing = { location: string; closesAt: number };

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
}

export const useClosingActivityStore = create<ClosingActivityState>((set) => ({
  tracked: readTracked(),
  setTracked: (tracked) => {
    if (tracked) miscStorage.set(TRACKED_KEY, JSON.stringify(tracked));
    else miscStorage.remove(TRACKED_KEY);
    set({ tracked });
  },
}));

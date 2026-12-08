export type YearStoryState = {
  index: number;
  run: number;
  picked: string | null;
  held: boolean;
  overlay: 'none' | 'info';
};

export type YearStoryAction =
  | { type: 'next' }
  | { type: 'prev' }
  | { type: 'pick'; id: string }
  | { type: 'restart' }
  | { type: 'hold' }
  | { type: 'release' }
  | { type: 'info' }
  | { type: 'closeInfo' };

export const initialYearStory: YearStoryState = {
  index: 0,
  run: 0,
  picked: null,
  held: false,
  overlay: 'none',
};

export const yearStoryReducer =
  (total: number) =>
  (state: YearStoryState, action: YearStoryAction): YearStoryState => {
    switch (action.type) {
      case 'next':
        return { ...state, index: Math.min(total - 1, state.index + 1), overlay: 'none' };
      case 'prev':
        return { ...state, index: Math.max(0, state.index - 1), overlay: 'none' };
      case 'pick':
        return state.picked === null ? { ...state, picked: action.id } : state;
      case 'restart':
        return { ...initialYearStory, run: state.run + 1 };
      case 'hold':
        return { ...state, held: true };
      case 'release':
        return { ...state, held: false };
      case 'info':
        return { ...state, overlay: 'info' };
      case 'closeInfo':
        return { ...state, overlay: 'none' };
    }
  };

export const isPaused = (state: YearStoryState) => state.held || state.overlay === 'info';

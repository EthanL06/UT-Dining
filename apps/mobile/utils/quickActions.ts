export const QUICK_ACTION_HALL_LIMIT = 2;
export const HALL_ACTION_ID = 'hall';

export interface QuickActionHallInput {
  name: string;
  label: string;
  isDiningHall: boolean;
  hasMenus: boolean;
}

export interface QuickActionFavoriteInput {
  location: string;
  servedToday: boolean;
}

export interface HallQuickAction {
  id: typeof HALL_ACTION_ID;
  title: string;
  subtitle: string;
  icon: string;
  params: { location: string };
}

export type QuickActionTarget =
  | { kind: 'map' }
  | { kind: 'favorites' }
  | { kind: 'hall'; location: string };

interface QuickActionPayload {
  id: string;
  params?: Record<string, unknown> | null;
}

const countLabel = (count: number, today: boolean) => {
  const noun = count === 1 ? 'favorite' : 'favorites';
  return today ? `${count} ${noun} today` : `${count} ${noun}`;
};

export const hallQuickActions = (
  halls: QuickActionHallInput[],
  favorites: QuickActionFavoriteInput[],
): HallQuickAction[] =>
  halls
    .flatMap((hall, order) => {
      if (!hall.isDiningHall || !hall.hasMenus) return [];
      const saved = favorites.filter((favorite) => favorite.location === hall.name);
      if (saved.length === 0) return [];
      const today = saved.filter((favorite) => favorite.servedToday).length;
      return [{ hall, order, total: saved.length, today }];
    })
    .sort((a, b) => b.today - a.today || b.total - a.total || a.order - b.order)
    .slice(0, QUICK_ACTION_HALL_LIMIT)
    .map(({ hall, total, today }) => ({
      id: HALL_ACTION_ID,
      title: hall.label,
      subtitle: today > 0 ? countLabel(today, true) : countLabel(total, false),
      icon: 'symbol:fork.knife',
      params: { location: hall.name },
    }));

export const quickActionTarget = (action: QuickActionPayload): QuickActionTarget | null => {
  switch (action.id) {
    case 'map':
      return { kind: 'map' };
    case 'favorites':
      return { kind: 'favorites' };
    case HALL_ACTION_ID: {
      const location = action.params?.location;
      return typeof location === 'string' && location.length > 0
        ? { kind: 'hall', location }
        : null;
    }
    default:
      return null;
  }
};

import type { ServiceHours } from '@ut-dining/core';
import { describe, expect, it } from 'vitest';
import {
  buildWidgetTimeline,
  favoritesAt,
  hallKey,
  mealStatus,
  placeStatus,
  WIDGET_HORIZON_MS,
  type WidgetInput,
  type WidgetPlaceInput,
  widgetSnapshot,
} from './widgetTimeline';

const everyDay = (open: number, close: number): Partial<ServiceHours> => {
  const day = { isClosed: false, timeRanges: [{ open, close }] };
  return {
    sunday: day,
    monday: day,
    tuesday: day,
    wednesday: day,
    thursday: day,
    friday: day,
    saturday: day,
  };
};

const at = (time: string, date = '2026-12-02') => new Date(`${date}T${time}:00-06:00`);

const j2: WidgetPlaceInput = {
  name: 'J2 Dining',
  label: 'J2',
  hours: everyDay(700, 2100),
  mealTimes: [
    { name: 'Breakfast', start_time: 700, end_time: 1030 },
    { name: 'Lunch', start_time: 1100, end_time: 1400 },
    { name: 'Dinner', start_time: 1630, end_time: 2100 },
  ],
  forceClose: false,
  hasMenus: true,
  isDiningHall: true,
  menuDates: ['2026-12-02', '2026-12-03'],
};

const littlefield: WidgetPlaceInput = {
  name: 'Littlefield Patio Cafe',
  label: 'Littlefield Patio Cafe',
  hours: everyDay(700, 1300),
  mealTimes: [],
  forceClose: false,
  hasMenus: false,
  isDiningHall: false,
  menuDates: [],
};

const pizza: WidgetPlaceInput = {
  ...littlefield,
  name: "Jesta' Pizza",
  label: "Jesta' Pizza",
  hours: everyDay(1600, 2359),
};

const input: WidgetInput = {
  places: [pizza, j2, littlefield],
  menus: [
    {
      date: '2026-12-02',
      location: 'J2 Dining',
      meal: 'Lunch',
      dishes: [
        'Chicken Tikka Masala',
        'Basmati Rice',
        'Lentil Soup',
        'Salad',
        'Fries',
        'Cookie',
        'Pie',
      ],
    },
    { date: '2026-12-02', location: 'J2 Dining', meal: 'Dinner', dishes: ['Mac and Cheese'] },
    { date: '2026-12-03', location: 'J2 Dining', meal: 'Breakfast', dishes: ['Pancakes'] },
  ],
  favorites: [
    { date: '2026-12-02', dish: 'Mac and Cheese', location: 'J2 Dining', meal: 'Dinner' },
    { date: '2026-12-02', dish: 'Chicken Tikka Masala', location: 'J2 Dining', meal: 'Lunch' },
    { date: '2026-12-02', dish: 'Chicken Tikka Masala', location: 'J2 Dining', meal: 'Lunch' },
    { date: '2026-12-02', dish: 'Pancakes', location: 'J2 Dining', meal: 'Breakfast' },
    { date: '2026-12-03', dish: 'Waffles', location: 'J2 Dining', meal: 'Breakfast' },
  ],
  scheme: 'ut-dining',
};

describe('placeStatus', () => {
  it('shows the closing time while open', () => {
    expect(placeStatus(j2, at('12:35'))).toMatchObject({ tone: 'open', time: 'Until 9:00 PM' });
  });

  it('marks the last 30 minutes as closing soon', () => {
    expect(placeStatus(littlefield, at('12:35'))).toMatchObject({
      tone: 'soon',
      time: 'Until 1:00 PM',
    });
  });

  it('says when a closed place opens later today', () => {
    expect(placeStatus(pizza, at('12:35'))).toMatchObject({
      tone: 'closed',
      time: 'Opens at 4:00 PM',
    });
  });

  it('keeps a hall closed on a day with no menu', () => {
    expect(placeStatus({ ...j2, menuDates: [] }, at('12:35'))).toMatchObject({
      tone: 'closed',
      time: 'Opens tomorrow',
    });
  });

  it('keeps a force-closed place closed', () => {
    expect(placeStatus({ ...j2, forceClose: true }, at('12:35')).time).toBe('Closed');
  });
});

describe('mealStatus', () => {
  it('shows the meal being served with its dishes', () => {
    const meal = mealStatus(input, j2, at('12:35'));
    expect(meal).toMatchObject({ meal: 'Lunch', time: 'Until 2:00 PM', serving: true });
    expect(meal.dishes).toHaveLength(6);
    expect(meal.left).toBeCloseTo(0.47, 1);
  });

  it('shows the next meal between meals', () => {
    expect(mealStatus(input, j2, at('15:00'))).toMatchObject({
      meal: 'Dinner',
      time: 'At 4:30 PM',
      serving: false,
      dishes: ['Mac and Cheese'],
    });
  });

  it('skips a meal with no posted menu', () => {
    expect(mealStatus(input, j2, at('08:00')).meal).toBe('Lunch');
  });

  it("shows tomorrow's first meal after the last one", () => {
    expect(mealStatus(input, j2, at('22:00'))).toMatchObject({
      meal: 'Breakfast',
      time: 'Tomorrow at 7:00 AM',
      dishes: ['Pancakes'],
    });
  });

  it('links to the hall menu', () => {
    expect(mealStatus(input, j2, at('12:35')).link).toBe('ut-dining://location/J2%20Dining');
  });
});

describe('favoritesAt', () => {
  it("lists today's favorites still to come, serving now first, without repeats", () => {
    expect(favoritesAt(input, at('12:35'))).toEqual([
      expect.objectContaining({ dish: 'Chicken Tikka Masala', time: 'Now', now: true, hall: 'J2' }),
      expect.objectContaining({ dish: 'Mac and Cheese', time: '4:30 PM', now: false }),
    ]);
  });

  it('drops favorites whose meal is over', () => {
    expect(favoritesAt(input, at('21:30'))).toEqual([]);
  });
});

describe('widgetSnapshot', () => {
  it('lists open places first, then the ones opening soonest', () => {
    const snapshot = widgetSnapshot(input, at('12:35'));
    expect(snapshot.places.map((place) => place.name)).toEqual([
      'J2 Dining',
      'Littlefield Patio Cafe',
      "Jesta' Pizza",
    ]);
    expect(snapshot.openCount).toBe(2);
    expect(snapshot.halls.map((hall) => hall.name)).toEqual(['J2 Dining']);
    expect(snapshot.places[2].link).toBe("ut-dining://location_generic/Jesta'%20Pizza");
  });
});

describe('buildWidgetTimeline', () => {
  const entries = buildWidgetTimeline(input, at('12:32'));

  it('starts now and stays within 12 hours', () => {
    expect(entries[0].date).toEqual(at('12:32'));
    const last = entries[entries.length - 1].date.getTime();
    expect(last - at('12:32').getTime()).toBeLessThanOrEqual(WIDGET_HORIZON_MS);
  });

  it('adds an entry at each opening and closing', () => {
    const times = entries.map((entry) => entry.date.getTime());
    expect(times).toContain(at('12:30', '2026-12-02').getTime() + 30 * 60_000);
    expect(times).toContain(at('14:00').getTime());
    expect(times).toContain(at('16:00').getTime());
    expect(times).toContain(at('21:00').getTime());
  });

  it('refreshes at least every 30 minutes', () => {
    const gaps = entries
      .slice(1)
      .map((entry, i) => entry.date.getTime() - entries[i].date.getTime());
    expect(Math.max(...gaps)).toBeLessThanOrEqual(30 * 60_000);
  });

  it('matches a brute-force 5-minute sweep across midnight and both DST transitions', () => {
    const bruteForce = (source: WidgetInput, start: Date) => {
      const strip = (s: ReturnType<typeof widgetSnapshot>) =>
        JSON.stringify({
          ...s,
          places: s.places.map(({ left: _left, ...rest }) => rest),
          halls: s.halls.map(({ left: _left, ...rest }) => rest),
          meals: s.meals.map(({ left: _left, ...rest }) => rest),
        });
      const startMs = start.getTime();
      const first = widgetSnapshot(source, start);
      const out = [{ date: start, props: first }];
      let lastKey = strip(first);
      let lastAt = startMs;
      for (
        let tick = Math.ceil((startMs + 1) / (5 * 60_000)) * (5 * 60_000);
        tick <= startMs + WIDGET_HORIZON_MS;
        tick += 5 * 60_000
      ) {
        const props = widgetSnapshot(source, new Date(tick));
        const key = strip(props);
        if (key !== lastKey || tick - lastAt >= 30 * 60_000) {
          out.push({ date: new Date(tick), props });
          lastKey = key;
          lastAt = tick;
        }
      }
      return out;
    };

    const trickyInput: WidgetInput = {
      ...input,
      places: [
        { ...pizza, hours: everyDay(1601, 2359) },
        {
          ...j2,
          menuDates: ['2026-03-07', '2026-03-08', '2026-10-31', '2026-11-01', '2026-12-02'],
        },
        { ...littlefield, hours: everyDay(701, 703) },
        { ...littlefield, name: 'Closed Cafe', label: 'Closed Cafe', forceClose: true },
      ],
    };

    for (const iso of [
      '2026-12-02T22:17:00-06:00',
      '2026-03-08T05:30:00Z',
      '2026-11-01T04:30:00Z',
    ]) {
      const start = new Date(iso);
      expect(buildWidgetTimeline(trickyInput, start)).toEqual(bruteForce(trickyInput, start));
    }
  });
});

describe('hallKey', () => {
  it('turns a hall name into a widget setting value', () => {
    expect(hallKey('J2 Dining')).toBe('J2_Dining');
    expect(hallKey("Jesta' Pizza")).toBe('Jesta__Pizza');
  });
});

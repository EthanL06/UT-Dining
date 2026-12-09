'use client';

import {
  addDaysToKey,
  DEFAULT_MENU_SORT,
  type MenuFilters,
  type MenuFood,
  type MenuSort,
  menuPaneView,
  NO_MENU_FILTERS,
  pickDefaultMeal,
  searchMenuDay,
  toCentralTime,
  type ZonedNow,
} from '@ut-dining/core';
import { Search } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import type { MenuSource, Place } from '@/lib/menus';
import { placePath } from '@/lib/place-page';
import { DayStrip } from './DayStrip';
import { DownloadMenu } from './DownloadMenu';
import { FoodPanel } from './FoodPanel';
import { dayLabel } from './format';
import { MealPlanPanel } from './MealPlanPanel';
import { MenuBody, MenuSkeleton, SearchResults } from './MenuBody';
import { MenuToolbar } from './MenuToolbar';
import { PlaceList, PlaceStatusLine } from './PlaceList';
import { useMenuCalendar, useMenuDay } from './useMenuData';
import { useFavorites, useMealPlan } from './useSaved';

type Selection =
  | { status: 'starting' }
  | { status: 'ready'; placeId: string; date: string; meal: string | null; foodId: string | null };

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;

function readUrl(places: Place[], today: string): Selection {
  const params = new URLSearchParams(window.location.search);
  const place = places.find((entry) => entry.slug === params.get('place')) ?? places[0];
  const date = params.get('date') ?? '';
  return {
    status: 'ready',
    placeId: place.id,
    date: DATE_KEY.test(date) ? date : today,
    meal: params.get('meal'),
    foodId: null,
  };
}

function writeUrl(place: Place, date: string, today: string, meal: string | null) {
  const params = new URLSearchParams({ place: place.slug });
  if (date !== today) params.set('date', date);
  if (meal) params.set('meal', meal);
  window.history.replaceState(window.history.state, '', `${window.location.pathname}?${params}`);
}

function Unavailable() {
  return (
    <main className="mx-auto max-w-360 px-6 pb-16">
      <div className="bg-tile flex flex-col items-center gap-3 rounded-[28px] px-8 py-16 text-center">
        <h1 className="text-2xl font-bold">Menus aren't available right now</h1>
        <p className="text-muted max-w-sm">Try again in a few minutes, or open the app.</p>
      </div>
    </main>
  );
}

function Starting() {
  return (
    <main className="mx-auto flex max-w-360 flex-col gap-5 px-6 pb-16 lg:flex-row">
      <div className="bg-tile hidden h-96 w-64 shrink-0 animate-pulse rounded-[22px] lg:block" />
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        <div className="bg-line/70 h-11 w-64 animate-pulse rounded-xl" />
        <div className="bg-tile h-20 rounded-[22px]" />
        <MenuSkeleton />
      </div>
    </main>
  );
}

export function MenusApp({ places, source }: { places: Place[]; source: MenuSource | null }) {
  const [now, setNow] = useState<ZonedNow | null>(null);
  const [selection, setSelection] = useState<Selection>({ status: 'starting' });
  const [filters, setFilters] = useState<MenuFilters>(NO_MENU_FILTERS);
  const [sort, setSort] = useState<MenuSort>(DEFAULT_MENU_SORT);
  const [menuSearch, setMenuSearch] = useState('');
  const [globalSearch, setGlobalSearch] = useState('');

  useEffect(() => {
    const tick = () => setNow(toCentralTime());
    tick();
    const timer = window.setInterval(tick, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (places.length > 0) setSelection(readUrl(places, toCentralTime().date));
  }, [places]);

  const ready = selection.status === 'ready' ? selection : null;
  const place = places.find((entry) => entry.id === ready?.placeId) ?? null;
  const today = now?.date ?? null;
  const date = ready?.date ?? null;
  const { state: day, retry } = useMenuDay(source, date);
  const { state: calendar } = useMenuCalendar(source);
  const favorites = useFavorites();
  const mealPlan = useMealPlan(date);

  const mealNames = useMemo(
    () =>
      day.status === 'ready' && place
        ? (day.value.places[place.id] ?? []).map((entry) => entry.meal)
        : [],
    [day, place],
  );
  const meal =
    ready?.meal && mealNames.includes(ready.meal)
      ? ready.meal
      : pickDefaultMeal(
          mealNames,
          place?.meal_times ?? null,
          date === today && now ? now.time : null,
        );

  useEffect(() => {
    if (place && date && today) writeUrl(place, date, today, ready?.meal ?? null);
  }, [place, date, today, ready?.meal]);

  const days = useMemo(() => {
    if (!today) return [];
    const known = calendar.status === 'ready' ? calendar.value.map((entry) => entry.date) : [];
    const around = Array.from({ length: 10 }, (_, index) => addDaysToKey(today, index - 3));
    const all = new Set([...known, ...around, ...(date ? [date] : [])]);
    return [...all].sort();
  }, [calendar, today, date]);

  const withMenu = useMemo(() => {
    if (calendar.status !== 'ready' || !place) return null;
    return new Set(
      calendar.value
        .filter((entry) => entry.locations.includes(place.id))
        .map((entry) => entry.date),
    );
  }, [calendar, place]);

  if (!source || places.length === 0) return <Unavailable />;
  if (!ready || !place || !now || !today || !date) return <Starting />;

  const query = {
    filters,
    sort,
    search: menuSearch,
    favorites: favorites.names,
    mealPlan: mealPlan.ids,
  };
  const view = menuPaneView({ day, placeId: place.id, meal, query });
  const dayText = dayLabel(date, today);
  const loadedDay = day.status === 'ready' ? day.value : null;

  const select = (next: Partial<Omit<Extract<Selection, { status: 'ready' }>, 'status'>>) =>
    setSelection({ ...ready, foodId: null, ...next });

  const found = (() => {
    if (!loadedDay || !ready.foodId) return null;
    for (const entry of loadedDay.places[place.id] ?? []) {
      for (const section of entry.sections) {
        const food = section.foods.find((item) => item.id === ready.foodId);
        if (food) return { food, meal: entry.meal, section: section.title };
      }
    }
    return null;
  })();

  const openFood = (food: MenuFood) => select({ meal, foodId: food.id });
  const searching = globalSearch.trim() !== '';

  return (
    <main className="mx-auto flex max-w-360 flex-col items-start gap-5 px-6 pb-16 lg:flex-row">
      <PlaceList
        places={places}
        selectedId={place.id}
        now={now}
        search={globalSearch}
        onSearch={setGlobalSearch}
        onSelect={(placeId) => {
          setGlobalSearch('');
          select({ placeId, meal: null });
        }}
      />

      <section className="flex w-full min-w-0 flex-1 flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-[clamp(32px,4vw,44px)] leading-[1.05] font-extrabold tracking-[-0.02em]">
              {place.name}
            </h1>
            <p className="mt-2 flex flex-wrap items-baseline gap-x-3">
              <PlaceStatusLine place={place} now={now} />
              <Link
                href={placePath(place)}
                className="text-accent-text text-[15px] font-semibold hover:underline"
              >
                Hours and Info
              </Link>
            </p>
          </div>
          <div className="flex gap-2">
            <label className="bg-tile text-muted focus-within:text-accent-text focus-within:ring-accent/25 flex h-11 w-56 items-center gap-2 rounded-full px-3.5 transition-[box-shadow,color] duration-200 focus-within:ring-2">
              <Search size={16} aria-hidden />
              <span className="sr-only">Search this menu</span>
              <input
                type="search"
                value={menuSearch}
                onChange={(event) => setMenuSearch(event.target.value)}
                placeholder="Search this menu"
                className="text-ink min-w-0 flex-1 bg-transparent outline-none"
              />
            </label>
            <DownloadMenu
              day={loadedDay}
              place={place}
              meal={meal}
              places={places}
              dayText={dayText}
            />
          </div>
        </div>

        <DayStrip
          dates={days}
          today={today}
          selected={date}
          withMenu={withMenu}
          onSelect={(next) => select({ date: next, meal: ready.meal })}
        />

        {searching ? (
          <>
            <h2 className="mx-1.5 text-xl font-bold">
              Everywhere on {dayText === 'Today' ? 'today’s menus' : dayText}
            </h2>
            {day.status === 'error' ? (
              <MenuBody
                view={{ kind: 'error' }}
                dayText={dayText}
                places={places}
                isToday={date === today}
                selectedFoodId={ready.foodId}
                favorites={favorites.names}
                onOpen={openFood}
                onPlace={(placeId) => select({ placeId, meal: null })}
                onToday={() => select({ date: today })}
                onClearFilters={() => setFilters(NO_MENU_FILTERS)}
                onRetry={retry}
              />
            ) : (
              <SearchResults
                hits={loadedDay ? searchMenuDay(loadedDay, globalSearch) : null}
                query={globalSearch.trim()}
                places={places}
                selectedFoodId={ready.foodId}
                favorites={favorites.names}
                onOpen={(hit) =>
                  select({ placeId: hit.placeId, meal: hit.meal, foodId: hit.food.id })
                }
              />
            )}
          </>
        ) : (
          <>
            <MenuToolbar
              meals={view.kind === 'ready' || view.kind === 'no-matches' ? view.meals : []}
              meal={meal}
              onMeal={(name) => select({ meal: name })}
              filters={filters}
              sort={sort}
              onFilters={setFilters}
              onSort={setSort}
            />
            <MenuBody
              view={view}
              dayText={dayText}
              places={places}
              isToday={date === today}
              selectedFoodId={ready.foodId}
              favorites={favorites.names}
              onOpen={openFood}
              onPlace={(placeId) => select({ placeId, meal: null })}
              onToday={() => select({ date: today })}
              onClearFilters={() => {
                setFilters(NO_MENU_FILTERS);
                setSort(DEFAULT_MENU_SORT);
                setMenuSearch('');
              }}
              onRetry={retry}
            />
          </>
        )}
      </section>

      {found && (
        <button
          type="button"
          aria-label="Close"
          onClick={() => select({})}
          className="animate-fade-in fixed inset-0 z-30 bg-black/40 lg:hidden"
        />
      )}
      <aside
        className={
          found
            ? 'bg-tile max-lg:animate-sheet-up fixed inset-x-0 bottom-0 z-40 flex max-h-[85vh] flex-col overflow-hidden rounded-t-[28px] lg:sticky lg:top-4 lg:z-auto lg:max-h-[calc(100vh-32px)] lg:w-85 lg:shrink-0 lg:rounded-[28px]'
            : 'bg-tile w-full rounded-[28px] p-5.5 lg:sticky lg:top-4 lg:w-85 lg:shrink-0'
        }
      >
        {found ? (
          <FoodPanel
            key={found.food.id}
            food={found.food}
            where={`${found.section} · ${found.meal}`}
            favorite={favorites.names.has(found.food.name)}
            inMealPlan={mealPlan.ids.has(found.food.id)}
            onFavorite={() => favorites.toggle(found.food.name)}
            onMealPlan={() =>
              mealPlan.toggle({
                id: found.food.id,
                date,
                placeId: place.id,
                meal: found.meal,
                name: found.food.name,
                nutrition: found.food.nutrition,
              })
            }
            onClose={() => select({})}
          />
        ) : (
          <MealPlanPanel
            entries={mealPlan.entries}
            dayText={dayText}
            places={places}
            onRemove={(entry) => mealPlan.toggle(entry)}
          />
        )}
      </aside>
    </main>
  );
}

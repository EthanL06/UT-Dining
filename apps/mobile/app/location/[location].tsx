import { useIsFetching } from '@tanstack/react-query';
import { isHidingAllergies } from '@ut-dining/core';
import { Stack, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EdgeSwipeDismissal } from '~/components/EdgeSwipeDismissal';
import type { RowPosition } from '~/components/FoodComponent';
import { MenuFreshnessToast, useMenuFreshnessToast } from '~/components/MenuFreshnessToast';
import { StaggerIn } from '~/components/motion/StaggerIn';
import { ReportMenuFooter } from '~/components/report/ReportMenuFooter';
import { ReportSentToast } from '~/components/report/ReportSentToast';
import { SavedToast } from '~/components/SavedToast';
import { pushedScreenHeaderOptions } from '~/components/TabStack';
import { headerGlassBackOptions } from '~/components/ui/HeaderGlass';
import { SectionBoundary } from '~/components/ui/SectionBoundary';
import { Text, type TextInputHandle } from '~/components/ui/Text';
import type { ListItem } from '~/hooks/useCategoryExpansion';
import { useCategoryExpansion } from '~/hooks/useCategoryExpansion';
import { useDebounce } from '~/hooks/useDebounce';
import { useDishScores } from '~/hooks/useDishScores';
import { useFavoriteActions, useLocationFavorites } from '~/hooks/useFavorites';
import { useMenuData } from '~/hooks/useMenuData';
import { MENU_SYNC_QUERY_KEY } from '~/hooks/useMenuSync';
import { useMultiSelect } from '~/hooks/useMultiSelect';
import { useRatingPromptOnMenuView } from '~/hooks/useRatingPromptOnMenuView';
import { SCROLL_TO_TOP_CLEARANCE, useScrollToTop } from '~/hooks/useScrollToTop';
import { analytics } from '~/services/analytics/posthog';
import type { FoodItem } from '~/services/database/database';
import { useAllergyProfile } from '~/store/useAllergyProfileStore';
import { useFiltersStore } from '~/store/useFiltersStore';
import { mealPlanItemId, useMealPlanItems } from '~/store/useMealPlanStore';
import { useMealStripStore } from '~/store/useMealStripStore';
import { useSettingsStore } from '~/store/useSettingsStore';
import { getTodayInCentralTime } from '~/utils/date';
import { hasActiveFilters } from '~/utils/filter';
import { addFoodsToMealPlan } from '~/utils/foodActions';
import { haptics } from '~/utils/haptics';
import { useLocationName } from '~/utils/locations';
import { log } from '~/utils/log';
import { menuEmptyState, rowsToShow } from '~/utils/menuList';
import { buildMenuRows, foodMatcher } from '~/utils/menuRows';
import { menuFoodNames, menuShareContent } from '~/utils/shareContent';
import { useTheme } from '~/utils/theme';
import CategoryHeader from './components/CategoryHeader';
import CountdownToast from './components/CountdownToast';
import FloatingButtons from './components/FloatingButtons';
import FoodItemRow from './components/FoodItemRow';
import LocationHeader, { useLocationHeaderItems } from './components/LocationHeader';
import SelectionBar from './components/SelectionBar';
import SkeletonItem from './components/SkeletonItem';

const inMealPlan =
  (ids: ReadonlySet<string>, locationName: string, menuName: string) =>
  (food: FoodItem, categoryName: string) =>
    ids.has(mealPlanItemId({ name: food.name ?? '', locationName, menuName, categoryName }));

const SKELETON_SECTIONS = [4, 3];
const MENU_WINDOW_SIZE = 5;
const FRESHNESS_TOAST_CLEARANCE = 80;

const useSkeletonItems = (): ListItem[] => {
  return React.useMemo(() => {
    const items: ListItem[] = [];
    for (const [i, itemCount] of SKELETON_SECTIONS.entries()) {
      items.push({ type: 'skeleton_header', id: `skeleton-header-${i}` } as const);
      for (let j = 0; j < itemCount; j++) {
        const position = j === 0 ? 'first' : j === itemCount - 1 ? 'last' : 'middle';
        items.push({ type: 'skeleton_item', id: `skeleton-item-${i}-${j}-${position}` } as const);
      }
    }
    return items;
  }, []);
};

const Location = () => {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const setLastOpenedLocation = useMealStripStore((state) => state.setLastOpenedLocation);
  const {
    location,
    date: linkedDate,
    menu: linkedMenu,
  } = useLocalSearchParams<{ location: string; date?: string; menu?: string }>();
  const [selectedDate, setSelectedDate] = useState(linkedDate ?? getTodayInCentralTime());
  const {
    menuData: data,
    status: menuStatus,
    selectedMenu,
    setSelectedMenu,
    filters: menuFilters,
  } = useMenuData(location, selectedDate, linkedMenu);
  const isSyncing = useIsFetching({ queryKey: MENU_SYNC_QUERY_KEY }) > 0;
  const freshnessToastNow = useMenuFreshnessToast();
  const { collapsed, toggleCategory, resetExpandedCategories, source, cache } =
    useCategoryExpansion(data);
  const favoriteActions = useFavoriteActions();
  const {
    selecting,
    selectedIds,
    start: startSelecting,
    toggle: toggleSelected,
    stop: stopSelecting,
  } = useMultiSelect();
  const canMealPlan = selectedDate >= getTodayInCentralTime();
  const menuShare = useMemo(() => {
    const categories = data?.menus[0]?.menu_categories;
    if (!selectedMenu || !categories) return null;
    return menuShareContent(
      {
        location,
        meal: selectedMenu,
        date: selectedDate,
        categories: menuFoodNames(categories),
      },
      getTodayInCentralTime(),
    );
  }, [data, selectedMenu, location, selectedDate]);
  const headerRightItems = useLocationHeaderItems({
    location,
    selecting,
    onDoneSelecting: stopSelecting,
    menuShare,
  });

  useEffect(() => {
    if (location) setLastOpenedLocation(location);
  }, [location, setLastOpenedLocation]);

  const favorites = useLocationFavorites(location);
  const { scoreFor } = useDishScores();

  const foodNames = useMemo(
    () => source.flatMap((category) => category.foods.map((food) => food.data.name ?? null)),
    [source],
  );
  useRatingPromptOnMenuView(menuStatus === 'ready', foodNames, favorites);

  const activeFilters = useDeferredValue(useFiltersStore((state) => state.filters));
  const activeSort = useDeferredValue(useFiltersStore((state) => state.sort));
  const allergyProfile = useAllergyProfile();

  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const searchInputRef = useRef<TextInputHandle>(null);
  const useColloquialNames = useSettingsStore((state) => state.useColloquialNames);
  const displayName = useLocationName(location, useColloquialNames);
  const debouncedSearchQuery = useDebounce(searchQuery, 300);

  const favoriteNames = useMemo(
    () => new Set(favorites.map((favorite) => favorite.name)),
    [favorites],
  );
  const mealPlanItems = useMealPlanItems(selectedDate);
  const matches = useMemo(
    () =>
      foodMatcher({
        query: debouncedSearchQuery,
        filters: activeFilters,
        favorites,
        allergyProfile,
        isInMealPlan: inMealPlan(
          new Set(mealPlanItems.map((item) => item.id)),
          location as string,
          selectedMenu ?? '',
        ),
      }),
    [
      debouncedSearchQuery,
      activeFilters,
      favorites,
      allergyProfile,
      mealPlanItems,
      location,
      selectedMenu,
    ],
  );
  const rows = useMemo(
    () => buildMenuRows(source, { collapsed, matches, sort: activeSort, favoriteNames }, cache),
    [source, collapsed, matches, activeSort, favoriteNames, cache],
  );
  const skeletonItems = useSkeletonItems();

  const extraData = useMemo(
    () => [favoriteNames, scoreFor, canMealPlan, selecting, selectedIds],
    [favoriteNames, scoreFor, canMealPlan, selecting, selectedIds],
  );

  const listRef = useRef<FlatList<ListItem>>(null);
  const {
    showScrollToTop,
    scrollButtonAnimation,
    handleScroll,
    handleScrollBeginDrag,
    handleMomentumScrollEnd,
    scrollToTop,
  } = useScrollToTop(listRef);

  const handleDateChange = (date: string) => {
    stopSelecting();
    setSelectedDate(date);
  };

  const handleMenuChange = useCallback(
    (menu: string) => {
      stopSelecting();
      setSelectedMenu(menu);
    },
    [stopSelecting, setSelectedMenu],
  );

  useEffect(() => {
    try {
      setSearchQuery('');
      if (resetExpandedCategories) {
        resetExpandedCategories();
      }
    } catch (error) {
      log.error('Error resetting menu state', error);
    }
  }, [resetExpandedCategories]);

  useEffect(() => {
    analytics.screen(location);
  }, [location]);

  const menuKey = `${selectedMenu ?? ''}|${selectedDate}`;
  const [drawnKey, setDrawnKey] = useState(menuKey);
  useEffect(() => {
    if (drawnKey === menuKey) return;
    const frame = requestAnimationFrame(() => setDrawnKey(menuKey));
    return () => cancelAnimationFrame(frame);
  }, [drawnKey, menuKey]);
  const shownRows = useMemo(() => rowsToShow(rows, drawnKey, menuKey), [rows, drawnKey, menuKey]);

  const displayedItems: ListItem[] =
    menuStatus === 'loading' ? skeletonItems : menuStatus === 'error' ? [] : shownRows;

  const selectedEntries = useMemo(
    () =>
      source.flatMap((category) =>
        category.foods
          .filter((food) => selectedIds.has(food.id))
          .map((food) => ({ food: food.data, category: category.id })),
      ),
    [source, selectedIds],
  );
  const selectedCalories = selectedEntries.reduce(
    (total, { food }) => total + (Number.parseFloat(food.nutrition?.calories ?? '') || 0),
    0,
  );

  const handleToggleCategory = useCallback(
    (id: string) => {
      toggleCategory(id);
      haptics.tap();
    },
    [toggleCategory],
  );

  const handleQueryChange = useCallback(
    (query: string) => {
      resetExpandedCategories();
      setSearchQuery(query);
    },
    [resetExpandedCategories],
  );

  const handleSearchFocus = useCallback(() => {
    stopSelecting();
    setSearching(true);
  }, [stopSelecting]);

  const handleSearchCancel = useCallback(() => {
    searchInputRef.current?.blur();
    setSearching(false);
    handleQueryChange('');
  }, [handleQueryChange]);

  const renderItem = useCallback(
    ({ item, index }: { item: ListItem; index: number }) => {
      switch (item.type) {
        case 'category_header':
          return (
            <StaggerIn index={index} trigger={menuKey}>
              <CategoryHeader
                id={item.id}
                title={item.title}
                isExpanded={item.isExpanded}
                onToggle={handleToggleCategory}
              />
            </StaggerIn>
          );

        case 'food_item': {
          return (
            <StaggerIn index={index} trigger={menuKey}>
              <SectionBoundary name="menu-food-row">
                <FoodItemRow
                  item={item}
                  selectedMenu={selectedMenu ?? ''}
                  location={location as string}
                  date={selectedDate}
                  isFavorite={favoriteNames.has(item.data.name ?? '')}
                  dishScore={scoreFor(location, item.data.name ?? '')}
                  canMealPlan={canMealPlan}
                  selecting={selecting}
                  selected={selectedIds.has(item.id)}
                  onToggleSelect={toggleSelected}
                  onSelectMultiple={startSelecting}
                />
              </SectionBoundary>
            </StaggerIn>
          );
        }

        case 'skeleton_header':
          return <SkeletonItem isHeader />;

        case 'skeleton_item':
          return <SkeletonItem position={item.id.split('-').pop() as RowPosition} />;

        default:
          return null;
      }
    },
    [
      menuKey,
      selectedMenu,
      location,
      selectedDate,
      handleToggleCategory,
      favoriteNames,
      scoreFor,
      canMealPlan,
      selecting,
      selectedIds,
      toggleSelected,
      startSelecting,
    ],
  );

  const EmptyState = useCallback(() => {
    const empty = menuEmptyState({
      menu: menuStatus,
      syncing: isSyncing,
      searching: debouncedSearchQuery !== '',
      filtering: hasActiveFilters(activeFilters),
      hidingAllergies: isHidingAllergies(allergyProfile),
    });
    if (empty.kind === 'skeleton') return null;
    if (empty.kind === 'syncing') {
      return (
        <View testID="menu-syncing">
          <SkeletonItem isHeader />
          <SkeletonItem position="first" />
          <SkeletonItem />
          <SkeletonItem />
          <SkeletonItem position="last" />
        </View>
      );
    }
    return (
      <View className="mt-12 flex-1 items-center justify-center">
        <Text variant="headline">{empty.title}</Text>
        <Text variant="subheadline" tone="secondary" className="mt-1">
          {empty.subtitle}
        </Text>
      </View>
    );
  }, [menuStatus, isSyncing, debouncedSearchQuery, activeFilters, allergyProfile]);

  const freshnessToast = selecting ? null : freshnessToastNow;

  return (
    <>
      <EdgeSwipeDismissal />
      <Stack.Screen
        options={{
          title: displayName,
          ...pushedScreenHeaderOptions(theme),
          ...headerGlassBackOptions,
          unstable_headerRightItems: headerRightItems,
        }}
      />
      <FlatList
        alwaysBounceVertical={false}
        contentInsetAdjustmentBehavior="automatic"
        scrollToOverflowEnabled
        keyboardDismissMode="on-drag"
        extraData={extraData}
        ref={listRef}
        onScroll={handleScroll}
        onScrollBeginDrag={handleScrollBeginDrag}
        onMomentumScrollEnd={handleMomentumScrollEnd}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator
        data={displayedItems}
        keyExtractor={(item) => `${item.type}|${item.id}`}
        removeClippedSubviews
        windowSize={MENU_WINDOW_SIZE}
        contentContainerStyle={{
          paddingBottom:
            insets.bottom +
            (selecting ? 96 : SCROLL_TO_TOP_CLEARANCE) +
            (freshnessToast ? FRESHNESS_TOAST_CLEARANCE : 0),
        }}
        ListHeaderComponent=<LocationHeader
          location={location}
          selectedMenu={selectedMenu ?? null}
          setSelectedMenu={handleMenuChange}
          filters={menuFilters}
          selectedDate={selectedDate}
          onDateChange={handleDateChange}
          searching={searching}
          searchInputRef={searchInputRef}
          query={searchQuery}
          onQueryChange={handleQueryChange}
          onSearchFocus={handleSearchFocus}
          onSearchCancel={handleSearchCancel}
        />
        ListEmptyComponent={<EmptyState />}
        ListFooterComponent={
          menuStatus === 'ready' && shownRows.length > 0 && !selecting && !searching ? (
            <ReportMenuFooter location={location} date={selectedDate} meal={selectedMenu ?? null} />
          ) : undefined
        }
        renderItem={renderItem}
        keyboardShouldPersistTaps="always"
        style={{ flex: 1, backgroundColor: theme.background }}
      />

      {selecting ? (
        <SelectionBar
          count={selectedEntries.length}
          calories={selectedCalories}
          canMealPlan={canMealPlan}
          onFavorite={async () => {
            haptics.success();
            await favoriteActions.favoriteMany(
              selectedEntries.map((entry) => ({
                ...entry,
                isFavorite: favoriteNames.has(entry.food.name ?? ''),
              })),
              { location, menu: selectedMenu ?? '' },
            );
            stopSelecting();
          }}
          onAddToMealPlan={() => {
            haptics.success();
            addFoodsToMealPlan(selectedEntries, {
              location,
              menu: selectedMenu ?? '',
              date: selectedDate,
            });
            stopSelecting();
          }}
        />
      ) : (
        <FloatingButtons
          visible={showScrollToTop}
          animationValue={scrollButtonAnimation}
          onScrollToTop={() => {
            scrollToTop();
            haptics.tap();
          }}
          onSearch={() => {
            scrollToTop();
            searchInputRef.current?.focus();
          }}
        />
      )}
      <MenuFreshnessToast
        toast={freshnessToast}
        bottom={showScrollToTop ? SCROLL_TO_TOP_CLEARANCE : insets.bottom + 16}
      />
      <CountdownToast location={location} bottom={insets.bottom + 16} />
      <ReportSentToast bottom={insets.bottom + 12} />
      <SavedToast
        bottom={
          (showScrollToTop ? SCROLL_TO_TOP_CLEARANCE : insets.bottom + 16) +
          (freshnessToast ? FRESHNESS_TOAST_CLEARANCE : 0)
        }
      />
    </>
  );
};

export default Location;

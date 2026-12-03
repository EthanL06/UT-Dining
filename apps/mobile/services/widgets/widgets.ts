import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';
import type { DrizzleDB } from '~/services/database/database';
import { isDevVariant } from '~/utils/appVariant';
import {
  buildWidgetTimeline,
  currentMealProps,
  favoritesProps,
  hallKey,
  openNowProps,
  statusGridProps,
  type WidgetEntry,
  type WidgetSnapshot,
} from '~/utils/widgetTimeline';
import { readWidgetInput } from './widgetData';

const loadWidgets = async () => {
  if (Platform.OS !== 'ios' || !requireOptionalNativeModule('ExpoWidgets')) return null;
  const { OpenNowWidget } = await import('~/widgets/OpenNowWidget');
  const { CurrentMealWidget } = await import('~/widgets/CurrentMealWidget');
  const { FavoritesWidget } = await import('~/widgets/FavoritesWidget');
  const { StatusGridWidget } = await import('~/widgets/StatusGridWidget');
  return {
    openNow: OpenNowWidget,
    currentMeal: CurrentMealWidget,
    favorites: FavoritesWidget,
    statusGrid: StatusGridWidget,
  };
};

let widgets: ReturnType<typeof loadWidgets> | undefined;

const timelineFor = <T extends object>(
  entries: WidgetEntry[],
  pick: (snapshot: WidgetSnapshot) => T,
) => {
  let last = '';
  return entries.flatMap((entry) => {
    const props = pick(entry.props);
    const key = JSON.stringify(props);
    if (key === last) return [];
    last = key;
    return [{ date: entry.date, props }];
  });
};

export const updateHomeWidgets = async (db: DrizzleDB, useColloquialNames: boolean) => {
  widgets ??= loadWidgets();
  const loaded = await widgets;
  if (!loaded) return;

  const now = new Date();
  const input = readWidgetInput(db, now, {
    scheme: isDevVariant ? 'ut-dining-dev' : 'ut-dining',
    useColloquialNames,
  });
  const entries = buildWidgetTimeline(input, now);

  loaded.openNow.updateTimeline(timelineFor(entries, openNowProps));
  loaded.currentMeal.updateTimeline(timelineFor(entries, currentMealProps));
  loaded.favorites.updateTimeline(timelineFor(entries, favoritesProps));
  loaded.statusGrid.updateTimeline(timelineFor(entries, statusGridProps));

  const halls = (entries[0]?.props.halls ?? []).map((hall) => ({
    name: hall.label,
    value: hallKey(hall.name),
  }));
  if (halls.length > 0) {
    loaded.currentMeal.setConfigurationParameterEnum('hall', halls);
    loaded.statusGrid.setConfigurationParameterEnum('hall', halls);
  }
};

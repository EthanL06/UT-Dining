import { type MenuAction, MenuView } from '@expo/ui/community/menu';
import { ArrowDownUp, ChevronsUpDown } from 'lucide-react-native';
import { View } from 'react-native';
import { Text } from '~/components/ui/Text';
import { useFiltersStore } from '~/store/useFiltersStore';
import { haptics } from '~/utils/haptics';
import { isSortBy, type SortMenuItem, sortMenu, sortSummary } from '~/utils/menuSort';
import { useTheme } from '~/utils/theme';

const actionId = (item: SortMenuItem) => {
  switch (item.kind) {
    case 'by':
      return `by:${item.by}`;
    case 'direction':
      return `direction:${item.direction}`;
    case 'favorites':
      return 'favorites';
  }
};

const toAction = (item: SortMenuItem): MenuAction => ({
  id: actionId(item),
  title: item.title,
  state: item.selected ? 'on' : 'off',
});

export const SortSection = () => {
  const theme = useTheme();
  const sort = useFiltersStore((state) => state.sort);
  const setSortBy = useFiltersStore((state) => state.setSortBy);
  const setSortDirection = useFiltersStore((state) => state.setSortDirection);
  const toggleFavoritesFirst = useFiltersStore((state) => state.toggleFavoritesFirst);
  const menu = sortMenu(sort);
  const summary = sortSummary(sort);

  const actions: MenuAction[] = [
    {
      id: 'sort-by',
      title: 'Sort by',
      displayInline: true,
      subactions: [
        ...menu.main.map(toAction),
        { id: 'more', title: 'More Nutrients', subactions: menu.more.map(toAction) },
      ],
    },
    ...(menu.directions.length > 0
      ? [
          {
            id: 'order',
            title: 'Order',
            displayInline: true,
            subactions: menu.directions.map(toAction),
          },
        ]
      : []),
    {
      id: 'extras',
      title: '',
      displayInline: true,
      subactions: [toAction(menu.favorites)],
    },
  ];

  const onPressAction = (id: string) => {
    const [kind, value] = id.split(':');
    if (kind === 'by' && isSortBy(value) && value !== sort.by) {
      haptics.selection();
      setSortBy(value);
      return;
    }
    if (kind === 'direction' && (value === 'asc' || value === 'desc') && value !== sort.direction) {
      haptics.selection();
      setSortDirection(value);
      return;
    }
    if (kind === 'favorites') {
      haptics.selection();
      toggleFavoritesFirst();
    }
  };

  return (
    <View className="mt-6">
      <MenuView
        testID="filter-sort-button"
        actions={actions}
        onPressAction={({ nativeEvent }) => onPressAction(nativeEvent.event)}
      >
        <View
          accessible
          accessibilityRole="button"
          accessibilityLabel={`Sort by, ${summary}`}
          className="h-[52px] flex-row items-center gap-x-3 rounded-2xl px-4"
          style={{ backgroundColor: theme.card }}
        >
          <ArrowDownUp size={19} color={theme.tint} />
          <Text variant="body" className="flex-1">
            Sort by
          </Text>
          <Text variant="body" tone="secondary" numberOfLines={1}>
            {summary}
          </Text>
          <ChevronsUpDown size={16} color={theme.tertiaryLabel} />
        </View>
      </MenuView>
    </View>
  );
};

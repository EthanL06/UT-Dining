import { type MenuAction, MenuView } from '@expo/ui/community/menu';
import { Button, Host, Menu, RNHostView, Section, Toggle } from '@expo/ui/swift-ui';
import { buttonStyle } from '@expo/ui/swift-ui/modifiers';
import { ArrowDownUp, ChevronDown } from 'lucide-react-native';
import type React from 'react';
import { Platform, View } from 'react-native';
import { Text } from '~/components/ui/Text';
import { useFiltersStore } from '~/store/useFiltersStore';
import { haptics } from '~/utils/haptics';
import {
  DEFAULT_MENU_SORT,
  isSortBy,
  isSorting,
  type SortMenuItem,
  sortMenu,
  sortSummary,
} from '~/utils/menuSort';
import { useTheme } from '~/utils/theme';
import { SectionTitle } from './FilterChip';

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

type Group = { id: string; title: string; items: SortMenuItem[] };

const RESET_ID = 'reset';
const RESET_TITLE = 'Reset to Menu Order';

const SwiftItem = ({ item, onPress }: { item: SortMenuItem; onPress: (id: string) => void }) => (
  <Toggle label={item.title} isOn={item.selected} onIsOnChange={() => onPress(actionId(item))} />
);

type SortMenuProps = {
  groups: Group[];
  more: SortMenuItem[];
  canReset: boolean;
  onPress: (id: string) => void;
  children: React.ReactElement;
};

const IosSortMenu = ({ groups, more, canReset, onPress, children }: SortMenuProps) => (
  <Host testID="filter-sort-button" ignoreSafeArea="all">
    <Menu
      modifiers={[buttonStyle('plain')]}
      label={
        <RNHostView matchContents boundedByHost>
          {children}
        </RNHostView>
      }
    >
      {groups.map((group) => (
        <Section key={group.id} title={group.title}>
          {group.items.map((item) => (
            <SwiftItem key={actionId(item)} item={item} onPress={onPress} />
          ))}
          {group.id === 'sort-by' && (
            <Menu label="More Nutrients">
              {more.map((item) => (
                <SwiftItem key={actionId(item)} item={item} onPress={onPress} />
              ))}
            </Menu>
          )}
        </Section>
      ))}
      {canReset && (
        <Section title="">
          <Button
            label={RESET_TITLE}
            systemImage="arrow.counterclockwise"
            onPress={() => onPress(RESET_ID)}
          />
        </Section>
      )}
    </Menu>
  </Host>
);

const toAction = (item: SortMenuItem): MenuAction => ({
  id: actionId(item),
  title: item.title,
  state: item.selected ? 'on' : 'off',
});

const FallbackSortMenu = ({ groups, more, canReset, onPress, children }: SortMenuProps) => (
  <MenuView
    testID="filter-sort-button"
    actions={[
      ...groups.map((group) => ({
        id: group.id,
        title: group.title,
        displayInline: true,
        subactions: [
          ...group.items.map(toAction),
          ...(group.id === 'sort-by'
            ? [{ id: 'more', title: 'More Nutrients', subactions: more.map(toAction) }]
            : []),
        ],
      })),
      ...(canReset ? [{ id: RESET_ID, title: RESET_TITLE }] : []),
    ]}
    onPressAction={({ nativeEvent }) => onPress(nativeEvent.event)}
  >
    {children}
  </MenuView>
);

const SortMenu = Platform.OS === 'ios' ? IosSortMenu : FallbackSortMenu;

export const SortSection = () => {
  const theme = useTheme();
  const sort = useFiltersStore((state) => state.sort);
  const setSort = useFiltersStore((state) => state.setSort);
  const setSortBy = useFiltersStore((state) => state.setSortBy);
  const setSortDirection = useFiltersStore((state) => state.setSortDirection);
  const toggleFavoritesFirst = useFiltersStore((state) => state.toggleFavoritesFirst);
  const menu = sortMenu(sort);
  const summary = sortSummary(sort);
  const active = isSorting(sort);
  const foreground = active ? '#FFFFFF' : theme.tint;

  const groups: Group[] = [
    { id: 'sort-by', title: 'Sort by', items: menu.main },
    ...(menu.directions.length > 0
      ? [{ id: 'order', title: 'Order', items: menu.directions }]
      : []),
    { id: 'extras', title: '', items: [menu.favorites] },
  ];

  const onPress = (id: string) => {
    if (id === RESET_ID) {
      haptics.selection();
      setSort(DEFAULT_MENU_SORT);
      return;
    }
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
    <View>
      <SectionTitle title="Sort by" />
      <View className="flex-row">
        <SortMenu groups={groups} more={menu.more} canReset={active} onPress={onPress}>
          <View
            accessible
            accessibilityRole="button"
            accessibilityLabel={`Sort by, ${summary}`}
            className="h-10 flex-row items-center gap-x-1.5 rounded-full pr-3 pl-1.5"
            style={{ backgroundColor: active ? theme.tint : theme.card }}
          >
            <View className="size-7 items-center justify-center">
              <ArrowDownUp size={16} color={foreground} />
            </View>
            <Text variant="subheadline" emphasized tone={active ? 'onTint' : 'primary'}>
              {summary}
            </Text>
            <ChevronDown size={16} color={active ? '#FFFFFF' : theme.secondaryLabel} />
          </View>
        </SortMenu>
      </View>
    </View>
  );
};

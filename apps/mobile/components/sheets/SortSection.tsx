import { type MenuAction, MenuView } from '@expo/ui/community/menu';
import { Host, HStack, Image, Menu, Section, Text as SwiftText, Toggle } from '@expo/ui/swift-ui';
import {
  background,
  buttonStyle,
  font,
  foregroundStyle,
  padding,
  shapes,
} from '@expo/ui/swift-ui/modifiers';
import { ArrowDownUp, ChevronDown } from 'lucide-react-native';
import { Platform, View } from 'react-native';
import { Text } from '~/components/ui/Text';
import { useFiltersStore } from '~/store/useFiltersStore';
import { haptics } from '~/utils/haptics';
import { isSortBy, isSorting, type SortMenuItem, sortMenu, sortSummary } from '~/utils/menuSort';
import { useTheme } from '~/utils/theme';
import { SheetSectionTitle } from './SheetParts';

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

const SwiftItem = ({ item, onPress }: { item: SortMenuItem; onPress: (id: string) => void }) => (
  <Toggle label={item.title} isOn={item.selected} onIsOnChange={() => onPress(actionId(item))} />
);

type Theme = ReturnType<typeof useTheme>;

type SortMenuProps = {
  groups: Group[];
  more: SortMenuItem[];
  summary: string;
  active: boolean;
  theme: Theme;
  onPress: (id: string) => void;
};

const IosSortMenu = ({ groups, more, summary, active, theme, onPress }: SortMenuProps) => (
  <Host testID="filter-sort-button" matchContents ignoreSafeArea="all" style={{ minHeight: 40 }}>
    <Menu
      modifiers={[buttonStyle('plain')]}
      label={
        <HStack
          spacing={6}
          modifiers={[
            padding({ leading: 12, trailing: 14, vertical: 10 }),
            background(theme.sheetCard, shapes.capsule()),
          ]}
        >
          <Image systemName="arrow.up.arrow.down" size={14} color={theme.tint} />
          <SwiftText
            modifiers={[
              font({ textStyle: 'subheadline', weight: 'semibold' }),
              foregroundStyle(active ? theme.tint : theme.label),
            ]}
          >
            {summary}
          </SwiftText>
          <Image systemName="chevron.down" size={11} color={theme.secondaryLabel} />
        </HStack>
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
    </Menu>
  </Host>
);

const toAction = (item: SortMenuItem): MenuAction => ({
  id: actionId(item),
  title: item.title,
  state: item.selected ? 'on' : 'off',
});

const FallbackSortMenu = ({ groups, more, summary, active, theme, onPress }: SortMenuProps) => (
  <MenuView
    testID="filter-sort-button"
    actions={groups.map((group) => ({
      id: group.id,
      title: group.title,
      displayInline: true,
      subactions: [
        ...group.items.map(toAction),
        ...(group.id === 'sort-by'
          ? [{ id: 'more', title: 'More Nutrients', subactions: more.map(toAction) }]
          : []),
      ],
    }))}
    onPressAction={({ nativeEvent }) => onPress(nativeEvent.event)}
  >
    <View
      accessible
      accessibilityRole="button"
      accessibilityLabel={`Sort by, ${summary}`}
      className="h-10 flex-row items-center gap-x-1.5 rounded-full pr-3 pl-1.5"
      style={{ backgroundColor: theme.sheetCard }}
    >
      <View className="size-7 items-center justify-center">
        <ArrowDownUp size={16} color={theme.tint} />
      </View>
      <Text variant="subheadline" emphasized tone={active ? 'tint' : 'primary'}>
        {summary}
      </Text>
      <ChevronDown size={16} color={theme.tertiaryLabel} />
    </View>
  </MenuView>
);

const SortMenu = Platform.OS === 'ios' ? IosSortMenu : FallbackSortMenu;

export const SortSection = () => {
  const theme = useTheme();
  const sort = useFiltersStore((state) => state.sort);
  const setSortBy = useFiltersStore((state) => state.setSortBy);
  const setSortDirection = useFiltersStore((state) => state.setSortDirection);
  const toggleFavoritesFirst = useFiltersStore((state) => state.toggleFavoritesFirst);
  const menu = sortMenu(sort);
  const summary = sortSummary(sort);
  const active = isSorting(sort);

  const groups: Group[] = [
    { id: 'sort-by', title: 'Sort by', items: menu.main },
    ...(menu.directions.length > 0
      ? [{ id: 'order', title: 'Order', items: menu.directions }]
      : []),
    { id: 'extras', title: '', items: [menu.favorites] },
  ];

  const onPress = (id: string) => {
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
      <SheetSectionTitle title="Sort by" />
      <View className="flex-row">
        <SortMenu
          groups={groups}
          more={menu.more}
          summary={summary}
          active={active}
          theme={theme}
          onPress={onPress}
        />
      </View>
    </View>
  );
};

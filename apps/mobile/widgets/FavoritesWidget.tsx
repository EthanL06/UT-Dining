import {
  AccessoryWidgetBackground,
  Circle,
  HStack,
  Image,
  Link,
  Rectangle,
  Spacer,
  Text,
  VStack,
  ZStack,
} from '@expo/ui/swift-ui';
import {
  containerBackground,
  font,
  foregroundStyle,
  frame,
  lineLimit,
  widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';
import type { FavoritesProps, WidgetFavorite } from '~/utils/widgetTimeline';

const Favorites = (props: FavoritesProps, env: WidgetEnvironment) => {
  'widget';
  const c =
    env.colorScheme === 'dark'
      ? {
          bg: '#1C1C1E',
          text: '#FFFFFF',
          sub: '#98989F',
          hair: '#38383A',
          accent: '#E8762B',
          open: '#30D158',
          closed: '#636366',
        }
      : {
          bg: '#FFFFFF',
          text: '#000000',
          sub: '#6E6E73',
          hair: '#E5E5EA',
          accent: '#BF5700',
          open: '#34C759',
          closed: '#AEAEB2',
        };
  const family = env.widgetFamily ?? 'systemSmall';
  const top = props.favorites[0];
  const when = (favorite: WidgetFavorite) =>
    favorite.now ? 'now' : favorite.time ? `at ${favorite.time}` : 'today';
  const place = (favorite: WidgetFavorite) =>
    favorite.time ? `${favorite.hall} · ${favorite.time}` : favorite.hall;

  if (family === 'accessoryInline') {
    return (
      <Text modifiers={[widgetURL(props.favoritesLink)]}>
        {top ? `${top.dish} ${when(top)}` : 'No favorites today'}
      </Text>
    );
  }

  if (family === 'accessoryCircular') {
    return (
      <ZStack modifiers={[widgetURL(props.favoritesLink)]}>
        <AccessoryWidgetBackground />
        <VStack spacing={1}>
          <Image systemName="heart.fill" size={12} />
          <Text modifiers={[font({ size: 22, weight: 'bold' })]}>
            {String(props.favorites.length)}
          </Text>
        </VStack>
      </ZStack>
    );
  }

  if (family === 'accessoryRectangular') {
    return (
      <VStack
        alignment="leading"
        spacing={2}
        modifiers={[
          frame({ maxWidth: Number.POSITIVE_INFINITY, alignment: 'leading' }),
          widgetURL(top?.link ?? props.favoritesLink),
        ]}
      >
        <HStack spacing={4}>
          <Image systemName="heart.fill" size={12} />
          <Text modifiers={[font({ size: 15, weight: 'bold' }), lineLimit(1)]}>
            {top ? top.dish : 'Favorites'}
          </Text>
        </HStack>
        <Text modifiers={[font({ size: 14 }), lineLimit(2)]}>
          {top ? place(top) : 'None on the menu today'}
        </Text>
      </VStack>
    );
  }

  const root = (url: string) => [
    frame({
      maxWidth: Number.POSITIVE_INFINITY,
      maxHeight: Number.POSITIVE_INFINITY,
      alignment: 'topLeading',
    }),
    containerBackground(c.bg, 'widget'),
    widgetURL(url),
  ];
  const heart = (size: number) => <Image systemName="heart.fill" size={size} color={c.accent} />;
  const dot = (favorite: WidgetFavorite) => (
    <Circle
      modifiers={[
        foregroundStyle(favorite.now ? c.open : c.closed),
        frame({ width: 8, height: 8 }),
      ]}
    />
  );
  const empty = (
    <Text modifiers={[font({ size: 13 }), foregroundStyle(c.sub)]}>
      None of your favorites are on today's menus
    </Text>
  );

  if (family === 'systemSmall') {
    return (
      <VStack alignment="leading" spacing={0} modifiers={root(top?.link ?? props.favoritesLink)}>
        <HStack>
          <Spacer />
          {heart(18)}
        </HStack>
        <Spacer />
        {top ? (
          <VStack alignment="leading" spacing={3}>
            <Text
              modifiers={[
                font({ size: 20, weight: 'bold' }),
                foregroundStyle(c.text),
                lineLimit(3),
              ]}
            >
              {top.dish}
            </Text>
            <Text modifiers={[font({ size: 13 }), foregroundStyle(c.sub), lineLimit(1)]}>
              {place(top)}
            </Text>
          </VStack>
        ) : (
          empty
        )}
      </VStack>
    );
  }

  const large = family === 'systemLarge';
  const rows = props.favorites.slice(0, large ? 5 : 3);
  return (
    <VStack alignment="leading" spacing={0} modifiers={root(props.favoritesLink)}>
      <HStack spacing={8}>
        <Text
          modifiers={[font({ size: large ? 20 : 17, weight: 'bold' }), foregroundStyle(c.text)]}
        >
          Favorites
        </Text>
        {heart(large ? 18 : 15)}
        <Spacer />
      </HStack>
      <Spacer />
      {rows.length === 0 ? empty : null}
      {rows.map((favorite, index) => (
        <Link key={`${favorite.dish}|${favorite.hall}`} destination={favorite.link}>
          <VStack spacing={0}>
            <HStack spacing={10} modifiers={[frame({ height: large ? 52 : 30 })]}>
              {dot(favorite)}
              {large ? (
                <VStack alignment="leading" spacing={1}>
                  <Text modifiers={[font({ size: 15 }), foregroundStyle(c.text), lineLimit(1)]}>
                    {favorite.dish}
                  </Text>
                  <Text modifiers={[font({ size: 13 }), foregroundStyle(c.sub), lineLimit(1)]}>
                    {favorite.hall}
                  </Text>
                </VStack>
              ) : (
                <Text modifiers={[font({ size: 15 }), foregroundStyle(c.text), lineLimit(1)]}>
                  {favorite.dish}
                </Text>
              )}
              <Spacer />
              <Text modifiers={[font({ size: 13 }), foregroundStyle(c.sub), lineLimit(1)]}>
                {large || !favorite.now ? favorite.time : favorite.hall}
              </Text>
            </HStack>
            {index < rows.length - 1 ? (
              <Rectangle modifiers={[foregroundStyle(c.hair), frame({ height: 0.5 })]} />
            ) : null}
          </VStack>
        </Link>
      ))}
      <Spacer />
    </VStack>
  );
};

export const FavoritesWidget = createWidget<FavoritesProps>('Favorites', Favorites, {
  favorites: [],
  favoritesLink: 'ut-dining://favorites',
});

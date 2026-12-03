import {
  AccessoryWidgetBackground,
  Circle,
  Gauge,
  HStack,
  Link,
  RoundedRectangle,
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
  gaugeStyle,
  lineLimit,
  padding,
  scaleEffect,
  tint,
  widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';
import type { StatusGridProps, WidgetPlace } from '~/utils/widgetTimeline';

type HallConfiguration = { hall?: string };

const StatusGrid = (props: StatusGridProps, env: WidgetEnvironment<HallConfiguration>) => {
  'widget';
  const c =
    env.colorScheme === 'dark'
      ? {
          bg: '#1C1C1E',
          tile: '#2C2C2E',
          ring: '#E8762B',
          text: '#FFFFFF',
          sub: '#98989F',
          open: '#30D158',
          soon: '#FF9F0A',
          closed: '#636366',
        }
      : {
          bg: '#FFFFFF',
          tile: '#F2F2F7',
          ring: '#BF5700',
          text: '#000000',
          sub: '#6E6E73',
          open: '#34C759',
          soon: '#FF9F0A',
          closed: '#AEAEB2',
        };
  const family = env.widgetFamily ?? 'systemSmall';
  const wanted = env.configuration?.hall;
  const key = (name: string) => name.replace(/[^A-Za-z0-9_]/g, '_');
  const hall = props.halls.find((entry) => key(entry.name) === wanted) ?? props.halls[0];
  const lower = (value: string) => `${value.charAt(0).toLowerCase()}${value.slice(1)}`;
  const toneColor = (place: WidgetPlace) =>
    place.tone === 'open' ? c.open : place.tone === 'soon' ? c.soon : c.closed;

  if (family === 'accessoryInline') {
    return (
      <Text modifiers={[widgetURL(hall?.link ?? props.homeLink)]}>
        {hall ? `${hall.label} ${lower(hall.time)}` : 'UT Dining'}
      </Text>
    );
  }

  if (family === 'accessoryCircular') {
    return (
      <ZStack modifiers={[widgetURL(hall?.link ?? props.homeLink)]}>
        <AccessoryWidgetBackground />
        <Gauge
          value={hall?.left ?? 0}
          currentValueLabel={
            <Text modifiers={[font({ size: 15, weight: 'bold' }), lineLimit(1)]}>
              {hall?.label ?? ''}
            </Text>
          }
          modifiers={[gaugeStyle('circularCapacity')]}
        />
      </ZStack>
    );
  }

  const root = (url: string) => [
    frame({ maxWidth: Number.POSITIVE_INFINITY, maxHeight: Number.POSITIVE_INFINITY }),
    containerBackground(c.bg, 'widget'),
    widgetURL(url),
  ];

  if (family === 'systemSmall') {
    return (
      <ZStack modifiers={root(hall?.link ?? props.homeLink)}>
        <Gauge
          value={hall?.left ?? 0}
          modifiers={[gaugeStyle('circularCapacity'), tint(c.ring), scaleEffect(2.3)]}
        />
        <VStack spacing={4}>
          <Text
            modifiers={[font({ size: 22, weight: 'bold' }), foregroundStyle(c.text), lineLimit(1)]}
          >
            {hall?.label ?? ''}
          </Text>
          <Text modifiers={[font({ size: 12 }), foregroundStyle(c.sub), lineLimit(1)]}>
            {hall?.time ?? ''}
          </Text>
        </VStack>
      </ZStack>
    );
  }

  const tile = (place: WidgetPlace) => (
    <Link key={place.name} destination={place.link}>
      <ZStack
        modifiers={[
          frame({ maxWidth: Number.POSITIVE_INFINITY, maxHeight: Number.POSITIVE_INFINITY }),
        ]}
      >
        <RoundedRectangle cornerRadius={14} modifiers={[foregroundStyle(c.tile)]} />
        <VStack
          alignment="leading"
          spacing={2}
          modifiers={[
            padding({ horizontal: 12, vertical: 10 }),
            frame({ maxWidth: Number.POSITIVE_INFINITY, alignment: 'leading' }),
          ]}
        >
          <HStack spacing={7}>
            <Circle
              modifiers={[foregroundStyle(toneColor(place)), frame({ width: 8, height: 8 })]}
            />
            <Text
              modifiers={[
                font({ size: 15, weight: 'semibold' }),
                foregroundStyle(place.tone === 'closed' ? c.sub : c.text),
                lineLimit(1),
              ]}
            >
              {place.label}
            </Text>
          </HStack>
          <Text
            modifiers={[
              font({ size: 13 }),
              foregroundStyle(c.sub),
              lineLimit(1),
              padding({ leading: 15 }),
            ]}
          >
            {place.time}
          </Text>
        </VStack>
      </ZStack>
    </Link>
  );
  const grid = (places: WidgetPlace[]) => {
    const pairs = places.flatMap((_place, index) =>
      index % 2 === 0 ? [places.slice(index, index + 2)] : [],
    );
    return (
      <VStack spacing={6}>
        {pairs.map((pair) => (
          <HStack key={pair[0]?.name ?? ''} spacing={6}>
            {pair.map(tile)}
            {pair.length === 1 ? <Spacer /> : null}
          </HStack>
        ))}
      </VStack>
    );
  };

  if (family === 'systemMedium') {
    return (
      <VStack spacing={0} modifiers={root(props.homeLink)}>
        {grid(props.places.slice(0, 4))}
      </VStack>
    );
  }

  return (
    <VStack alignment="leading" spacing={8} modifiers={root(props.homeLink)}>
      <Text modifiers={[font({ size: 17, weight: 'bold' }), foregroundStyle(c.text)]}>
        {`${props.openCount} open now`}
      </Text>
      {grid(props.places.slice(0, 8))}
    </VStack>
  );
};

export const StatusGridWidget = createWidget<StatusGridProps, HallConfiguration>(
  'StatusGrid',
  StatusGrid,
  {
    places: [],
    halls: [],
    openCount: 0,
    homeLink: 'ut-dining://',
  },
);

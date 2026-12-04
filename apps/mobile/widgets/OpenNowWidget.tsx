import {
  AccessoryWidgetBackground,
  Circle,
  HStack,
  Image,
  Link,
  Rectangle,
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
  lineLimit,
  widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';
import type { OpenNowProps, WidgetPlace } from '~/utils/widgetTimeline';

const OpenNow = (props: OpenNowProps, env: WidgetEnvironment) => {
  'widget';
  const c =
    env.colorScheme === 'dark'
      ? {
          bg: '#1C1C1E',
          text: '#FFFFFF',
          sub: '#98989F',
          hair: '#38383A',
          open: '#30D158',
          soon: '#FF9F0A',
          closed: '#636366',
        }
      : {
          bg: '#FFFFFF',
          text: '#000000',
          sub: '#6E6E73',
          hair: '#E5E5EA',
          open: '#34C759',
          soon: '#FF9F0A',
          closed: '#AEAEB2',
        };
  const family = env.widgetFamily ?? 'systemSmall';
  const toneColor = (place: WidgetPlace) =>
    place.tone === 'open' ? c.open : place.tone === 'soon' ? c.soon : c.closed;
  const dot = (place: WidgetPlace) => (
    <Circle modifiers={[foregroundStyle(toneColor(place)), frame({ width: 8, height: 8 })]} />
  );
  const logo = (size: number) => (
    <ZStack modifiers={[frame({ width: size, height: size })]}>
      <RoundedRectangle cornerRadius={size * 0.3} modifiers={[foregroundStyle('#BF5700')]} />
      <Image systemName="fork.knife" size={size * 0.48} color="#FFFFFF" />
    </ZStack>
  );
  const hairline = () => (
    <Rectangle modifiers={[foregroundStyle(c.hair), frame({ height: 0.5 })]} />
  );

  if (family === 'accessoryInline') {
    return (
      <Text modifiers={[widgetURL(props.homeLink)]}>
        {props.places.length === 0 ? 'UT Dining' : `${props.openCount} open now`}
      </Text>
    );
  }

  if (family === 'accessoryCircular') {
    return (
      <ZStack modifiers={[widgetURL(props.homeLink)]}>
        <AccessoryWidgetBackground />
        <VStack spacing={1}>
          <Image systemName="fork.knife" size={12} />
          <Text modifiers={[font({ size: 22, weight: 'bold' })]}>{String(props.openCount)}</Text>
        </VStack>
      </ZStack>
    );
  }

  const root = [
    frame({ maxWidth: Number.POSITIVE_INFINITY, maxHeight: Number.POSITIVE_INFINITY }),
    containerBackground(c.bg, 'widget'),
    widgetURL(props.homeLink),
  ];

  if (props.places.length === 0) {
    return (
      <VStack spacing={8} modifiers={root}>
        {logo(32)}
        <Text modifiers={[font({ size: 13 }), foregroundStyle(c.sub)]}>
          Open UT Dining to load today's hours
        </Text>
      </VStack>
    );
  }

  const header = (size: number) => (
    <HStack spacing={8}>
      <Text modifiers={[font({ size, weight: 'bold' }), foregroundStyle(c.text)]}>Open now</Text>
      <Spacer />
      {logo(size + 5)}
    </HStack>
  );

  if (family === 'systemSmall') {
    return (
      <VStack alignment="leading" spacing={6} modifiers={root}>
        {header(17)}
        <Spacer />
        {props.places.slice(0, 3).map((place) => (
          <HStack key={place.name} spacing={8}>
            {dot(place)}
            <VStack alignment="leading" spacing={0}>
              <Text modifiers={[font({ size: 14 }), foregroundStyle(c.text), lineLimit(1)]}>
                {place.label}
              </Text>
              <Text modifiers={[font({ size: 12 }), foregroundStyle(c.sub), lineLimit(1)]}>
                {place.time}
              </Text>
            </VStack>
            <Spacer />
          </HStack>
        ))}
        <Spacer />
      </VStack>
    );
  }

  const rows = props.places.slice(0, family === 'systemLarge' ? 8 : 3);
  return (
    <VStack alignment="leading" spacing={0} modifiers={root}>
      {header(family === 'systemLarge' ? 20 : 17)}
      <Spacer />
      {rows.map((place, index) => (
        <Link key={place.name} destination={place.link}>
          <VStack spacing={0}>
            <HStack
              spacing={10}
              modifiers={[frame({ height: family === 'systemLarge' ? 36 : 30 })]}
            >
              {dot(place)}
              <Text
                modifiers={[
                  font({ size: 15 }),
                  foregroundStyle(place.tone === 'closed' ? c.sub : c.text),
                  lineLimit(1),
                ]}
              >
                {place.label}
              </Text>
              <Spacer />
              <Text modifiers={[font({ size: 13 }), foregroundStyle(c.sub), lineLimit(1)]}>
                {place.time}
              </Text>
            </HStack>
            {index < rows.length - 1 ? hairline() : null}
          </VStack>
        </Link>
      ))}
      <Spacer />
    </VStack>
  );
};

export const OpenNowWidget = createWidget<OpenNowProps>('OpenNow', OpenNow, {
  places: [],
  openCount: 0,
  homeLink: 'ut-dining://',
});

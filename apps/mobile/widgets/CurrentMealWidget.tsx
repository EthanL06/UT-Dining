import { HStack, ProgressView, Rectangle, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import {
  containerBackground,
  font,
  foregroundStyle,
  frame,
  lineLimit,
  minimumScaleFactor,
  progressViewStyle,
  tint,
  widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';
import type { CurrentMealProps } from '~/utils/widgetTimeline';

type HallConfiguration = { hall?: string };

const CurrentMeal = (props: CurrentMealProps, env: WidgetEnvironment<HallConfiguration>) => {
  'widget';
  const c =
    env.colorScheme === 'dark'
      ? {
          bg: '#1C1C1E',
          title: '#E8762B',
          text: '#FFFFFF',
          soft: '#98989F',
          bar: '#E8762B',
          hair: '#38383A',
        }
      : {
          bg: '#BF5700',
          title: '#FFFFFF',
          text: '#FFFFFF',
          soft: '#FFFFFFE0',
          bar: '#FFFFFF',
          hair: '#FFFFFF38',
        };
  const family = env.widgetFamily ?? 'systemSmall';
  const wanted = env.configuration?.hall;
  const key = (name: string) => name.replace(/[^A-Za-z0-9_]/g, '_');
  const meal = props.meals.find((entry) => key(entry.hall) === wanted) ?? props.meals[0];
  const lower = (value: string) => `${value.charAt(0).toLowerCase()}${value.slice(1)}`;

  if (!meal) {
    return (
      <Text
        modifiers={[
          font({ size: 13 }),
          foregroundStyle(c.soft),
          frame({ maxWidth: Number.POSITIVE_INFINITY, maxHeight: Number.POSITIVE_INFINITY }),
          containerBackground(c.bg, 'widget'),
        ]}
      >
        Open UT Dining to load today's menus
      </Text>
    );
  }

  const link = widgetURL(meal.link);
  const bar = () =>
    meal.serving ? (
      <ProgressView value={1 - meal.left} modifiers={[progressViewStyle('linear'), tint(c.bar)]} />
    ) : null;

  if (family === 'accessoryInline') {
    return (
      <Text modifiers={[link]}>
        {meal.time
          ? `${meal.label} · ${meal.meal} ${lower(meal.time)}`
          : `${meal.label} · ${meal.meal}`}
      </Text>
    );
  }

  if (family === 'accessoryRectangular') {
    return (
      <VStack
        alignment="leading"
        spacing={3}
        modifiers={[frame({ maxWidth: Number.POSITIVE_INFINITY, alignment: 'leading' }), link]}
      >
        <Text modifiers={[font({ size: 15, weight: 'bold' }), lineLimit(1)]}>
          {`${meal.label} · ${meal.meal}`}
        </Text>
        <Text modifiers={[font({ size: 14 }), lineLimit(1)]}>{meal.dishes[0] ?? meal.time}</Text>
        {bar()}
      </VStack>
    );
  }

  const root = [
    frame({
      maxWidth: Number.POSITIVE_INFINITY,
      maxHeight: Number.POSITIVE_INFINITY,
      alignment: 'topLeading',
    }),
    containerBackground(c.bg, 'widget'),
    link,
  ];
  const hall = (
    <Text
      modifiers={[font({ size: 14, weight: 'semibold' }), foregroundStyle(c.soft), lineLimit(1)]}
    >
      {meal.label}
    </Text>
  );
  const title = (
    <Text
      modifiers={[
        font({ size: 34, weight: 'bold' }),
        foregroundStyle(c.title),
        lineLimit(1),
        minimumScaleFactor(0.6),
      ]}
    >
      {meal.meal}
    </Text>
  );
  const time = (
    <Text modifiers={[font({ size: 12 }), foregroundStyle(c.soft), lineLimit(1)]}>{meal.time}</Text>
  );
  const dishList = (count: number, size: number) => {
    const shown = meal.dishes.slice(0, count);
    return shown.map((dish, index) => (
      <VStack key={dish} alignment="leading" spacing={0}>
        <Text
          modifiers={[
            font({ size }),
            foregroundStyle(c.text),
            lineLimit(1),
            frame({
              maxWidth: Number.POSITIVE_INFINITY,
              minHeight: size * 2,
              alignment: 'leading',
            }),
          ]}
        >
          {dish}
        </Text>
        {index < shown.length - 1 ? (
          <Rectangle modifiers={[foregroundStyle(c.hair), frame({ height: 0.5 })]} />
        ) : null}
      </VStack>
    ));
  };
  const summary = (
    <VStack alignment="leading" spacing={0}>
      {hall}
      <Spacer />
      <VStack alignment="leading" spacing={8}>
        {title}
        {bar()}
        {time}
      </VStack>
    </VStack>
  );

  if (family === 'systemSmall') {
    return (
      <VStack alignment="leading" modifiers={root}>
        {summary}
      </VStack>
    );
  }

  if (family === 'systemMedium') {
    return (
      <HStack spacing={18} modifiers={root}>
        <VStack alignment="leading" modifiers={[frame({ width: 124, alignment: 'leading' })]}>
          {summary}
        </VStack>
        <VStack alignment="leading" spacing={0}>
          <Spacer />
          {dishList(4, 14)}
          <Spacer />
        </VStack>
      </HStack>
    );
  }

  return (
    <VStack alignment="leading" spacing={12} modifiers={root}>
      {hall}
      <HStack alignment="firstTextBaseline">
        {title}
        <Spacer />
        <Text modifiers={[font({ size: 13 }), foregroundStyle(c.soft), lineLimit(1)]}>
          {meal.time}
        </Text>
      </HStack>
      {bar()}
      <VStack alignment="leading" spacing={0}>
        {dishList(6, 15)}
      </VStack>
      <Spacer />
    </VStack>
  );
};

export const CurrentMealWidget = createWidget<CurrentMealProps, HallConfiguration>(
  'CurrentMeal',
  CurrentMeal,
  {
    meals: [],
  },
);

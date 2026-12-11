import { formatCentralDateKey } from '@ut-dining/core';
import {
  type ComponentRef,
  memo,
  type ReactNode,
  startTransition,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  ScrollView,
  useWindowDimensions,
  View,
} from 'react-native';
import Reanimated, {
  Easing,
  type SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { RollingText } from '~/components/motion/RollingText';
import { Text } from '~/components/ui/Text';
import { haptics } from '~/utils/haptics';
import { useTheme } from '~/utils/theme';

const DAY_WIDTH = 46;
const DAY_STEP = DAY_WIDTH + 4;
const FADE_DISTANCE = 24;
const SLIDE_MS = 260;
const EDGE_DISTANCE = DAY_WIDTH * 4;

const centerOn = (index: number, bleed: number, viewport: number) =>
  bleed + index * DAY_STEP + DAY_STEP / 2 - viewport / 2;

type Circle = { x: number; y: number; size: number };

type Frames = {
  dayX: Record<string, number>;
  circle: Circle | null;
};

type DayStripProps = {
  dates: string[];
  selectedDate: string;
  today: string;
  onDateChange: (date: string) => void;
  label: string | ((date: string) => string);
  labelTestID?: string;
  labelAccessory?: ReactNode;
  dayTestID?: (date: string) => string;
  markedDates?: ReadonlySet<string>;
  mutedDates?: ReadonlySet<string>;
  scrollable?: boolean;
  bleed?: number;
  onReachStart?: () => void;
  onReachEnd?: () => void;
};

type DayNumberProps = {
  label: string;
  color: string;
  circleLeft: number | null;
  indicatorLeft: SharedValue<number>;
  animated: boolean;
  selected: boolean;
};

const AnimatedDayNumber = ({
  label,
  color,
  circleLeft,
  indicatorLeft,
  selected,
}: DayNumberProps) => {
  const onTintStyle = useAnimatedStyle(() => {
    if (circleLeft === null) return { opacity: selected ? 1 : 0 };
    const distance = Math.abs(indicatorLeft.value - circleLeft);
    return { opacity: Math.max(0, 1 - distance / FADE_DISTANCE) };
  });

  return (
    <View className="flex-1 items-center justify-center">
      <Text variant="callout" emphasized color={color} style={{ fontVariant: ['tabular-nums'] }}>
        {label}
      </Text>
      <Reanimated.View
        pointerEvents="none"
        style={[
          {
            position: 'absolute',
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
            alignItems: 'center',
            justifyContent: 'center',
          },
          onTintStyle,
        ]}
      >
        <Text
          variant="callout"
          emphasized
          color="#FFFFFF"
          style={{ fontVariant: ['tabular-nums'] }}
        >
          {label}
        </Text>
      </Reanimated.View>
    </View>
  );
};

const DayNumber = (props: DayNumberProps) => {
  if (props.animated) return <AnimatedDayNumber {...props} />;
  return (
    <View className="flex-1 items-center justify-center">
      <Text
        variant="callout"
        emphasized
        tone={props.selected ? 'onTint' : undefined}
        color={props.selected ? undefined : props.color}
        style={{ fontVariant: ['tabular-nums'] }}
      >
        {props.label}
      </Text>
    </View>
  );
};

type DayCellProps = {
  value: string;
  testID: string | undefined;
  width: number;
  selected: boolean;
  isToday: boolean;
  muted: boolean;
  marked: boolean | null;
  fallbackCircle: boolean;
  circleLeft: number | null;
  indicatorLeft: SharedValue<number>;
  animated: boolean;
  measureCircle: boolean;
  onPressDay: (value: string) => void;
  onDayLayout: ((value: string, x: number) => void) | null;
  onCircleLayout: (circle: Circle) => void;
};

const DAY_LABEL_OPTIONS: Intl.DateTimeFormatOptions = {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
};
const WEEKDAY_NARROW_OPTIONS: Intl.DateTimeFormatOptions = { weekday: 'narrow' };
const DAY_NUMBER_OPTIONS: Intl.DateTimeFormatOptions = { day: 'numeric' };

const DayCell = memo(
  ({
    value,
    testID,
    width,
    selected,
    isToday,
    muted,
    marked,
    fallbackCircle,
    circleLeft,
    indicatorLeft,
    animated,
    measureCircle,
    onPressDay,
    onDayLayout,
    onCircleLayout,
  }: DayCellProps) => {
    const theme = useTheme();
    return (
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityState={{ selected }}
        accessibilityLabel={formatCentralDateKey(value, DAY_LABEL_OPTIONS)}
        onLayout={
          onDayLayout === null
            ? undefined
            : (event) => onDayLayout(value, event.nativeEvent.layout.x)
        }
        onPress={() => onPressDay(value)}
        className="items-center gap-y-1"
        style={{ width }}
      >
        <Text variant="caption" tone="secondary">
          {formatCentralDateKey(value, WEEKDAY_NARROW_OPTIONS)}
        </Text>
        <View
          onLayout={
            measureCircle
              ? (event) => {
                  const { x, y, width: size } = event.nativeEvent.layout;
                  onCircleLayout({ x, y, size });
                }
              : undefined
          }
          className="size-10 rounded-full"
          style={{
            backgroundColor: fallbackCircle ? theme.tint : 'transparent',
            borderWidth: isToday && !selected ? 1.5 : 0,
            borderColor: theme.tint,
          }}
        >
          <DayNumber
            label={formatCentralDateKey(value, DAY_NUMBER_OPTIONS)}
            color={isToday ? theme.tint : muted ? theme.tertiaryLabel : theme.label}
            circleLeft={circleLeft}
            indicatorLeft={indicatorLeft}
            animated={animated}
            selected={selected}
          />
        </View>
        {marked !== null && (
          <View
            className="size-1 rounded-full"
            style={{ backgroundColor: marked ? theme.tint : 'transparent' }}
          />
        )}
      </Pressable>
    );
  },
);

export const DayStrip = ({
  dates,
  selectedDate: committedDate,
  today,
  onDateChange,
  label,
  labelTestID,
  labelAccessory,
  dayTestID,
  markedDates,
  mutedDates,
  scrollable = false,
  bleed = 0,
  onReachStart,
  onReachEnd,
}: DayStripProps) => {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const [frames, setFrames] = useState<Frames>({ dayX: {}, circle: null });
  const [picked, setPicked] = useState<{ date: string; from: string } | null>(null);
  if (picked !== null && picked.from !== committedDate) setPicked(null);
  const selectedDate = picked?.from === committedDate ? picked.date : committedDate;
  const [shownDate, setShownDate] = useState({
    date: selectedDate,
    prevDate: selectedDate,
    direction: 1 as 1 | -1,
  });
  if (shownDate.date !== selectedDate) {
    setShownDate({
      date: selectedDate,
      prevDate: shownDate.date,
      direction: selectedDate > shownDate.date ? 1 : -1,
    });
  }
  const left = useSharedValue(0);
  const placed = useSharedValue(false);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const viewportWidth = useRef(0);
  const centered = useRef<string | null>(null);
  const aimed = useRef<number | null>(null);
  const aimedDate = useRef<string | null>(null);
  const scrollX = useRef(0);
  const firstDate = useRef(dates[0]);
  const pendingShift = useRef<number | null>(null);
  const screen = useWindowDimensions();
  const [initialOffset] = useState(() => {
    const index = dates.indexOf(committedDate);
    if (!scrollable || index < 0) return undefined;
    const content = bleed * 2 + dates.length * DAY_STEP;
    const maxX = Math.max(0, content - screen.width);
    return { x: Math.min(Math.max(0, centerOn(index, bleed, screen.width)), maxX), y: 0 };
  });

  useLayoutEffect(() => {
    const previous = firstDate.current;
    firstDate.current = dates[0];
    if (!scrollable || previous === dates[0]) return;
    const added = dates.indexOf(previous);
    if (added <= 0) return;
    pendingShift.current = scrollX.current + added * DAY_STEP;
  }, [dates, scrollable]);

  const handleContentSize = (width: number) => {
    const viewport = viewportWidth.current;
    const shift = pendingShift.current;
    pendingShift.current = null;
    if (viewport === 0) return;
    const maxX = Math.max(0, width - viewport);
    const index = dates.indexOf(selectedDate);
    const shifted = shift === null ? scrollX.current : Math.min(Math.max(0, shift), maxX);
    const dayLeft = bleed + index * DAY_STEP;
    const visible = index < 0 || (dayLeft >= shifted && dayLeft + DAY_STEP <= shifted + viewport);
    const x = visible ? shifted : Math.min(Math.max(0, centerOn(index, bleed, viewport)), maxX);
    if (x === scrollX.current && shift === null) return;
    scrollX.current = x;
    scrollRef.current?.scrollTo({ x, animated: false });
  };

  const dayIndex = useMemo(() => new Map(dates.map((date, index) => [date, index])), [dates]);
  const selectedIdx = dayIndex.get(selectedDate) ?? -1;
  const prevIdx = dayIndex.get(shownDate.prevDate) ?? selectedIdx;
  const sweepMin = Math.min(selectedIdx, prevIdx);
  const sweepMax = Math.max(selectedIdx, prevIdx);
  const dayX = (date: string) => {
    if (!scrollable) return frames.dayX[date];
    const index = dayIndex.get(date);
    return index === undefined ? undefined : index * DAY_STEP;
  };
  const circleLeft = (date: string) => {
    const x = dayX(date);
    return x === undefined || frames.circle === null ? null : x + frames.circle.x;
  };
  const selectedLeft = circleLeft(selectedDate);
  const ready = selectedLeft !== null && frames.circle !== null;

  useEffect(() => {
    if (selectedLeft === null) return;
    if (!placed.value || reduceMotion || aimedDate.current === selectedDate) {
      if (aimed.current !== selectedLeft || !placed.value) left.value = selectedLeft;
      placed.value = true;
    } else if (aimed.current !== selectedLeft) {
      left.value = withTiming(selectedLeft, {
        duration: SLIDE_MS,
        easing: Easing.out(Easing.cubic),
      });
    }
    aimed.current = selectedLeft;
    aimedDate.current = selectedDate;
    if (!scrollable || viewportWidth.current === 0 || centered.current === selectedDate) return;
    const firstCentering = centered.current === null;
    centered.current = selectedDate;
    const index = dates.indexOf(selectedDate);
    if (index < 0) return;
    scrollRef.current?.scrollTo({
      x: Math.max(0, centerOn(index, bleed, viewportWidth.current)),
      animated: !firstCentering && !reduceMotion,
    });
  }, [selectedLeft, selectedDate, reduceMotion, left, placed, scrollable, bleed, dates]);

  const pressDay = (value: string) => {
    if (value === selectedDate) return;
    haptics.selection();
    const target = circleLeft(value);
    if (target !== null && placed.value && !reduceMotion) {
      aimed.current = target;
      aimedDate.current = value;
      left.value = withTiming(target, {
        duration: SLIDE_MS,
        easing: Easing.out(Easing.cubic),
      });
    }
    setPicked({ date: value, from: committedDate });
    startTransition(() => onDateChange(value));
  };
  const latestPressDay = useRef(pressDay);
  useLayoutEffect(() => {
    latestPressDay.current = pressDay;
  });
  const handlePressDay = useCallback((value: string) => latestPressDay.current(value), []);
  const handleDayLayout = useCallback((value: string, x: number) => {
    setFrames((current) =>
      current.dayX[value] === x ? current : { ...current, dayX: { ...current.dayX, [value]: x } },
    );
  }, []);
  const handleCircleLayout = useCallback((circle: Circle) => {
    setFrames((current) =>
      current.circle?.x === circle.x &&
      current.circle.y === circle.y &&
      current.circle.size === circle.size
        ? current
        : { ...current, circle },
    );
  }, []);

  const indicatorStyle = useAnimatedStyle(() => ({ transform: [{ translateX: left.value }] }));

  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
    scrollX.current = contentOffset.x;
    if (contentOffset.x < EDGE_DISTANCE) onReachStart?.();
    if (contentOffset.x + layoutMeasurement.width > contentSize.width - EDGE_DISTANCE) {
      onReachEnd?.();
    }
  };

  const row = (
    <View>
      {ready && frames.circle !== null && (
        <Reanimated.View
          pointerEvents="none"
          testID="day-strip-indicator"
          style={[
            {
              position: 'absolute',
              top: frames.circle.y,
              left: 0,
              width: frames.circle.size,
              height: frames.circle.size,
              borderRadius: frames.circle.size / 2,
              backgroundColor: theme.tint,
            },
            indicatorStyle,
          ]}
        />
      )}
      <View className={scrollable ? 'flex-row' : 'flex-row justify-between'}>
        {dates.map((value, index) => (
          <DayCell
            key={value}
            value={value}
            testID={dayTestID?.(value)}
            width={scrollable ? DAY_STEP : DAY_WIDTH}
            selected={value === selectedDate}
            isToday={value === today}
            muted={mutedDates?.has(value) ?? false}
            marked={markedDates ? markedDates.has(value) : null}
            fallbackCircle={!ready && value === selectedDate}
            circleLeft={circleLeft(value)}
            indicatorLeft={left}
            animated={ready && !reduceMotion && index >= sweepMin && index <= sweepMax}
            measureCircle={index === 0}
            onPressDay={handlePressDay}
            onDayLayout={scrollable ? null : handleDayLayout}
            onCircleLayout={handleCircleLayout}
          />
        ))}
      </View>
    </View>
  );

  return (
    <View>
      <View className="mb-2 min-h-8 flex-row items-center justify-between">
        <RollingText
          text={typeof label === 'function' ? label(selectedDate) : label}
          direction={shownDate.direction}
          variant="subheadline"
          emphasized
          testID={labelTestID}
          className="flex-1"
        />
        {labelAccessory}
      </View>
      {scrollable ? (
        <ScrollView
          ref={scrollRef}
          horizontal
          style={{ marginHorizontal: -bleed }}
          contentContainerStyle={{ paddingHorizontal: bleed }}
          showsHorizontalScrollIndicator={false}
          onLayout={(event) => {
            viewportWidth.current = event.nativeEvent.layout.width;
          }}
          onScroll={handleScroll}
          onContentSizeChange={handleContentSize}
          contentOffset={initialOffset}
          scrollEventThrottle={64}
        >
          {row}
        </ScrollView>
      ) : (
        row
      )}
    </View>
  );
};

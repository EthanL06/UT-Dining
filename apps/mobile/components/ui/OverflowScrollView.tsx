import { type ReactElement, useState } from 'react';
import {
  ScrollView as NativeScrollView,
  type ScrollViewProps,
  type StyleProp,
  View,
  type ViewStyle,
} from 'react-native';
import { useTheme } from '~/utils/theme';

export const OverflowScrollView = ({
  as: Scroll = NativeScrollView,
  divider = true,
  containerStyle,
  containerClassName,
  style,
  onScroll,
  onScrollBeginDrag,
  wrap = (scroll) => scroll,
  ...props
}: ScrollViewProps & {
  wrap?: (scroll: ReactElement) => ReactElement;
  as?: typeof NativeScrollView;
  divider?: boolean;
  containerStyle?: StyleProp<ViewStyle>;
  containerClassName?: string;
}) => {
  const theme = useTheme();
  const [position, setPosition] = useState<'untouched' | 'top' | 'scrolled'>('untouched');
  const isScrolled = position === 'scrolled';

  const scroll = wrap(
    <Scroll
      scrollEventThrottle={32}
      {...props}
      style={divider ? [{ flexShrink: 1 }, style] : style}
      alwaysBounceVertical={position !== 'untouched'}
      onScrollBeginDrag={(event) => {
        setPosition((current) => (current === 'untouched' ? 'top' : current));
        onScrollBeginDrag?.(event);
      }}
      onScroll={(event) => {
        const y = event.nativeEvent.contentOffset.y;
        setPosition((current) => (y > 0 ? 'scrolled' : current === 'untouched' ? current : 'top'));
        onScroll?.(event);
      }}
    />,
  );

  if (!divider) return scroll;

  return (
    <View className={containerClassName} style={[{ flexShrink: 1 }, containerStyle]}>
      {scroll}
      {isScrolled && (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: 0.5,
            backgroundColor: theme.separator,
          }}
        />
      )}
    </View>
  );
};

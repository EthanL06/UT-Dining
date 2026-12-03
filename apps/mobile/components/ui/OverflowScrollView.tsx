import { type ReactElement, type Ref, useState } from 'react';
import {
  ScrollView as NativeScrollView,
  type ScrollViewInstance,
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
  wrap = (scroll) => scroll,
  ref,
  ...props
}: ScrollViewProps & {
  ref?: Ref<ScrollViewInstance>;
  wrap?: (scroll: ReactElement) => ReactElement;
  as?: typeof NativeScrollView;
  divider?: boolean;
  containerStyle?: StyleProp<ViewStyle>;
  containerClassName?: string;
}) => {
  const theme = useTheme();
  const [isScrolled, setIsScrolled] = useState(false);

  const scroll = wrap(
    <Scroll
      ref={ref}
      scrollEventThrottle={32}
      {...props}
      style={divider ? [{ flexShrink: 1 }, style] : style}
      alwaysBounceVertical={false}
      onScroll={(event) => {
        if (divider) setIsScrolled(event.nativeEvent.contentOffset.y > 0);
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

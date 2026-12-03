import { ArrowUp, Search } from 'lucide-react-native';
import { Animated, View } from 'react-native';
import { IconButton } from '~/components/ui/IconButton';
import { SCROLL_TO_TOP_POSITION } from '~/hooks/useScrollToTop';

interface FloatingButtonsProps {
  visible: boolean;
  animationValue: Animated.Value;
  onScrollToTop: () => void;
  onSearch: () => void;
}

const FloatingButtons = ({
  visible,
  animationValue,
  onScrollToTop,
  onSearch,
}: FloatingButtonsProps) => {
  const scale = animationValue.interpolate({
    inputRange: [0, 1],
    outputRange: [0.5, 1],
  });
  const animatedStyle = {
    opacity: animationValue,
    transform: [{ scale }],
    pointerEvents: visible ? ('auto' as const) : ('none' as const),
  };

  return (
    <View
      pointerEvents="box-none"
      className="absolute right-0 left-0 flex-row items-center justify-center"
      style={{ bottom: SCROLL_TO_TOP_POSITION.bottom }}
    >
      <Animated.View style={animatedStyle}>
        <IconButton
          testID="scroll-to-top-button"
          icon={ArrowUp}
          accessibilityLabel="Scroll to top"
          size="xl"
          surface="glass"
          elevated
          onPress={onScrollToTop}
        />
      </Animated.View>
      <Animated.View style={[animatedStyle, { position: 'absolute', right: 20 }]}>
        <IconButton
          testID="menu-search-button"
          icon={Search}
          accessibilityLabel="Search this menu"
          size="xl"
          surface="glass"
          iconSize={21}
          elevated
          onPress={onSearch}
        />
      </Animated.View>
    </View>
  );
};

export default FloatingButtons;

// biome-ignore lint/style/noRestrictedImports: expo-image cannot tile an image, and the grain needs resizeMode repeat
import { Image, StyleSheet } from 'react-native';

const TILE = require('~/assets/year-in-food/grain.png');

export const GRAIN_OPACITY = 0.36;

export const Grain = () => (
  <Image
    source={TILE}
    resizeMode="repeat"
    pointerEvents="none"
    accessible={false}
    style={[StyleSheet.absoluteFill, { opacity: GRAIN_OPACITY, mixBlendMode: 'overlay' }]}
  />
);

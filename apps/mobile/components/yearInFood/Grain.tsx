import { useState } from 'react';
// biome-ignore lint/style/noRestrictedImports: the grain tile needs mixBlendMode on a plain native image; expo-image does not take it
import { Image, StyleSheet, View } from 'react-native';

const TILE_IMAGE = require('~/assets/year-in-food/grain.png');

const TILE = 128;

export const GRAIN_OPACITY = 0.22;

const tilesFor = (size: { width: number; height: number }) => {
  const columns = Math.ceil(size.width / TILE);
  const rows = Math.ceil(size.height / TILE);
  return Array.from({ length: columns * rows }, (_, index) => ({
    key: `t${index}`,
    left: (index % columns) * TILE,
    top: Math.floor(index / columns) * TILE,
  }));
};

export const Grain = () => {
  const [size, setSize] = useState({ width: 0, height: 0 });
  return (
    <View
      pointerEvents="none"
      accessible={false}
      style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}
      onLayout={(event) => {
        const { width, height } = event.nativeEvent.layout;
        setSize({ width, height });
      }}
    >
      {tilesFor(size).map((tile) => (
        <Image
          key={tile.key}
          source={TILE_IMAGE}
          style={{
            position: 'absolute',
            left: tile.left,
            top: tile.top,
            width: TILE,
            height: TILE,
            opacity: GRAIN_OPACITY,
            mixBlendMode: 'overlay',
          }}
        />
      ))}
    </View>
  );
};

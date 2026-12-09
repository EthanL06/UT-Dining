import React from 'react';
import { View } from 'react-native';

import type { RowPosition } from '~/components/FoodComponent';
import { SkeletonBar, SkeletonPulse } from '~/components/ui/Skeleton';
import { useTheme } from '~/utils/theme';

const RADIUS = 26;

const SkeletonItem = React.memo(
  ({ isHeader = false, position = 'middle' }: { isHeader?: boolean; position?: RowPosition }) => {
    const theme = useTheme();
    const bar = (width: number | `${number}%`, height: number) => (
      <SkeletonBar width={width} height={height} />
    );

    if (isHeader) {
      return (
        <SkeletonPulse label="Loading the menu">
          <View className="mx-5 mt-6 mb-3">{bar(160, 20)}</View>
        </SkeletonPulse>
      );
    }

    const top = position === 'first' || position === 'single';
    const bottom = position === 'last' || position === 'single';

    return (
      <View
        className="mx-4 min-h-[60px] justify-center px-4 py-3"
        style={{
          backgroundColor: theme.card,
          borderTopLeftRadius: top ? RADIUS : 0,
          borderTopRightRadius: top ? RADIUS : 0,
          borderBottomLeftRadius: bottom ? RADIUS : 0,
          borderBottomRightRadius: bottom ? RADIUS : 0,
        }}
      >
        {!top && (
          <View
            style={{
              position: 'absolute',
              top: 0,
              right: 0,
              left: 16,
              height: 0.5,
              backgroundColor: theme.separator,
            }}
          />
        )}
        <SkeletonPulse announce={false}>
          <View className="gap-y-2">
            {bar('62%', 14)}
            {bar('40%', 11)}
          </View>
        </SkeletonPulse>
      </View>
    );
  },
);

export default SkeletonItem;

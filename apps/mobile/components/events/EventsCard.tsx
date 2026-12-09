import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useTheme } from '~/utils/theme';

export const EventsCard = ({
  testID,
  className,
  children,
}: {
  testID: string;
  className?: string;
  children: ReactNode;
}) => {
  const theme = useTheme();
  return (
    <View
      testID={testID}
      className={`overflow-hidden ${className ?? ''}`}
      style={{ backgroundColor: theme.card, borderRadius: 22, borderCurve: 'continuous' }}
    >
      {children}
    </View>
  );
};

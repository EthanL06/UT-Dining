import { View } from 'react-native';
import { useTheme } from '~/utils/theme';

export const HAIRLINE = 0.5;

export const RowSeparator = ({ inset = 16 }: { inset?: number }) => {
  const theme = useTheme();
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: 0,
        right: 0,
        left: inset,
        height: HAIRLINE,
        backgroundColor: theme.separator,
      }}
    />
  );
};

export const Divider = ({
  vertical = false,
  thickness = HAIRLINE,
  length,
  className,
}: {
  vertical?: boolean;
  thickness?: number;
  length?: number;
  className?: string;
}) => {
  const theme = useTheme();
  return (
    <View
      className={className}
      style={{
        backgroundColor: theme.separator,
        ...(vertical ? { width: thickness } : { height: thickness }),
        ...(length === undefined ? {} : vertical ? { height: length } : { width: length }),
      }}
    />
  );
};

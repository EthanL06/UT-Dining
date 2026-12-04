import { Switch as NativeSwitch, type SwitchProps } from 'react-native';
import { useTheme } from '~/utils/theme';

export const Switch = ({ style, ...props }: SwitchProps) => {
  const theme = useTheme();

  return (
    <NativeSwitch
      trackColor={{ true: theme.tint }}
      {...props}
      style={[{ alignSelf: 'center' }, style]}
    />
  );
};

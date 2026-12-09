import { View } from 'react-native';
import { useTheme } from '~/utils/theme';
import { Text } from './Text';

export const Notice = ({
  tone,
  title,
  body,
  testID,
}: {
  tone: 'warning' | 'danger';
  title: string;
  body: string;
  testID?: string;
}) => {
  const theme = useTheme();
  const strong = tone === 'warning' ? theme.warning : theme.danger;
  const soft = tone === 'warning' ? theme.warningSoft : theme.dangerSoft;
  return (
    <View
      testID={testID}
      accessibilityLiveRegion="polite"
      className="px-4 py-3"
      style={{ backgroundColor: soft, borderRadius: 20, borderCurve: 'continuous' }}
    >
      <Text variant="subheadline" emphasized color={strong}>
        {title}
      </Text>
      <Text variant="footnote" tone="secondary" className="mt-0.5">
        {body}
      </Text>
    </View>
  );
};

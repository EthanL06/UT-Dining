import { CalendarDays } from 'lucide-react-native';
import { View } from 'react-native';
import { Image } from '~/components/ui/Image';
import { useTheme } from '~/utils/theme';

export const EventThumb = ({
  url,
  alt,
  size,
  radius,
}: {
  url: string | null;
  alt: string | null;
  size: number;
  radius: number;
}) => {
  const theme = useTheme();
  const frame = {
    width: size,
    height: size,
    borderRadius: radius,
    borderCurve: 'continuous' as const,
  };
  if (!url) {
    return (
      <View
        accessible={false}
        className="items-center justify-center"
        style={[frame, { backgroundColor: theme.tintSoft }]}
      >
        <CalendarDays
          size={Math.round(size * 0.42)}
          color={theme.tint}
          fill={theme.tint}
          strokeWidth={1.6}
        />
      </View>
    );
  }
  return (
    <Image
      source={{ uri: url }}
      accessibilityLabel={alt ?? undefined}
      contentFit="cover"
      transition={150}
      style={[frame, { backgroundColor: theme.fill }]}
    />
  );
};

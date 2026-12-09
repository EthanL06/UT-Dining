import { COUNT_MS, countedText, countProgress } from '@ut-dining/core/year-in-food';
import { useEffect, useState } from 'react';
import type { TextStyle } from 'react-native';
import { Text } from '~/components/ui/Text';

const FRAME_MS = 33;

export const Counter = ({
  text,
  delay,
  still,
  style,
}: {
  text: string;
  delay: number;
  still: boolean;
  style: TextStyle;
}) => {
  const [shown, setShown] = useState(still ? text : countedText(text, 0));

  useEffect(() => {
    if (still) {
      setShown(text);
      return;
    }
    const start = Date.now();
    const timer = setInterval(() => {
      const elapsed = Date.now() - start;
      setShown(countedText(text, countProgress(elapsed, delay)));
      if (elapsed >= delay + COUNT_MS) clearInterval(timer);
    }, FRAME_MS);
    return () => clearInterval(timer);
  }, [text, delay, still]);

  return (
    <Text style={[style, { fontVariant: ['tabular-nums'] }]} numberOfLines={1}>
      {shown}
    </Text>
  );
};

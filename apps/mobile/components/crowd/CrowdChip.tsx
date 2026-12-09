import { Users } from 'lucide-react-native';
import { View } from 'react-native';
import { Chip } from '~/components/ui/Chip';
import { useCrowdNow } from '~/hooks/useCrowd';
import { crowdChipView } from '~/utils/crowdView';
import { useTheme } from '~/utils/theme';
import { CrowdBars } from './CrowdBars';
import { openCrowd } from './openCrowd';

export const CrowdChip = ({
  location,
  locationId,
  isOpen,
}: {
  location: string;
  locationId: string | null;
  isOpen: boolean;
}) => {
  const theme = useTheme();
  const { enabled, crowd } = useCrowdNow();
  const view = crowdChipView({ enabled, isOpen, locationId, crowd });

  switch (view.kind) {
    case 'hidden':
      return null;
    case 'pending':
      return <View className="h-[32px] w-px" />;
    case 'ask':
      return (
        <Chip
          testID="crowd-chip"
          label="How Busy?"
          size="xs"
          surface="tinted"
          leading={<Users size={14} color={theme.tint} strokeWidth={2.4} />}
          onPress={() => openCrowd(location)}
        />
      );
    case 'level':
      return (
        <Chip
          testID="crowd-chip"
          label={view.label}
          size="xs"
          surface="tinted"
          leading={<CrowdBars level={view.level} />}
          accessibilityLabel={`${view.label}. Show how busy it is`}
          onPress={() => openCrowd(location)}
        />
      );
  }
};

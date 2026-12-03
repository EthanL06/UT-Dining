import {
  CirclePlus,
  Download,
  Ellipsis,
  Link as LinkIcon,
  type LucideIcon,
  MessageCircle,
  X,
} from 'lucide-react-native';
import { type ComponentRef, useMemo, useRef, useState } from 'react';
import { Alert, Linking, View } from 'react-native';
import ActionSheet, { type SheetProps, useSheetRef } from 'react-native-actions-sheet';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SHARE_LOOKS, ShareCard, type ShareLook } from '~/components/share/ShareCard';
import { PressableScale } from '~/components/ui/PressableScale';
import { Text } from '~/components/ui/Text';
import { analytics } from '~/services/analytics/posthog';
import {
  captureCard,
  copyLink,
  openMessages,
  saveImage,
  shareAbilities,
  shareImage,
  shareText,
} from '~/services/share/shareActions';
import { useSettingsStore } from '~/store/useSettingsStore';
import { haptics } from '~/utils/haptics';
import { log } from '~/utils/log';
import { SHARE_KIND_TITLE, type ShareContent } from '~/utils/shareContent';
import { useTheme } from '~/utils/theme';

type Destination = 'messages' | 'stories' | 'copy' | 'save' | 'more';
type Done = 'none' | 'copied' | 'saved';

const LOOKS = Object.keys(SHARE_LOOKS) as ShareLook[];

const DestinationButton = ({
  testID,
  label,
  Icon,
  background,
  iconColor,
  onPress,
}: {
  testID: string;
  label: string;
  Icon: LucideIcon;
  background: string;
  iconColor: string;
  onPress: () => void;
}) => (
  <PressableScale
    testID={testID}
    accessibilityRole="button"
    accessibilityLabel={label}
    onPress={onPress}
    containerStyle={{ flex: 1 }}
    className="items-center gap-y-1.5"
  >
    <View
      className="size-14 items-center justify-center rounded-full"
      style={{ backgroundColor: background }}
    >
      <Icon size={24} color={iconColor} />
    </View>
    <Text variant="caption" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>
      {label}
    </Text>
  </PressableScale>
);

const ShareSheetBody = ({ content }: { content: ShareContent }) => {
  const sheetRef = useSheetRef();
  const theme = useTheme();
  const isDark = useSettingsStore((state) => state.isDarkMode);
  const cardRef = useRef<ComponentRef<typeof View>>(null);
  const [look, setLook] = useState<ShareLook>('orange');
  const [done, setDone] = useState<Done>('none');
  const abilities = useMemo(shareAbilities, []);
  const buttonFill = isDark ? '#2C2C2E' : theme.card;

  const track = (destination: Destination) => {
    analytics.capture('share', { kind: content.kind, destination, look });
  };

  const withCard = async (action: (uri: string) => Promise<void>) => {
    const view = cardRef.current;
    if (!view) return;
    await action(await captureCard(view));
  };

  const run = (destination: Destination, action: () => Promise<void>) => {
    track(destination);
    action().catch((error: unknown) => {
      log.error('Share failed', error, { destination, kind: content.kind });
      haptics.error();
      Alert.alert("Couldn't share", 'Try again, or use More to share the link.');
    });
  };

  const destinations = [
    {
      id: 'messages' as const,
      label: 'Messages',
      Icon: MessageCircle,
      background: '#34C759',
      iconColor: '#FFFFFF',
      shown: true,
      action: () => openMessages(content.message),
    },
    {
      id: 'stories' as const,
      label: 'Stories',
      Icon: CirclePlus,
      background: '#3A3A3C',
      iconColor: '#FFFFFF',
      shown: abilities.image,
      action: () => withCard(shareImage),
    },
    {
      id: 'copy' as const,
      label: done === 'copied' ? 'Copied' : 'Copy Link',
      Icon: LinkIcon,
      background: buttonFill,
      iconColor: theme.label,
      shown: abilities.copy,
      action: async () => {
        await copyLink(content.url);
        haptics.success();
        setDone('copied');
      },
    },
    {
      id: 'save' as const,
      label: done === 'saved' ? 'Saved' : 'Save Image',
      Icon: Download,
      background: buttonFill,
      iconColor: theme.label,
      shown: abilities.save,
      action: () =>
        withCard(async (uri) => {
          const result = await saveImage(uri);
          if (result === 'saved') {
            haptics.success();
            setDone('saved');
            return;
          }
          Alert.alert(
            'Allow adding photos',
            'Turn on photo access for UT Dining in Settings to save cards.',
            [
              { text: 'Not Now', style: 'cancel' },
              { text: 'Open Settings', onPress: () => void Linking.openSettings() },
            ],
          );
        }),
    },
    {
      id: 'more' as const,
      label: 'More',
      Icon: Ellipsis,
      background: buttonFill,
      iconColor: theme.label,
      shown: true,
      action: () => (abilities.image ? withCard(shareImage) : shareText(content.message)),
    },
  ].filter((destination) => destination.shown);

  return (
    <View className="gap-y-5 px-5 pt-1 pb-6">
      <View className="flex-row items-center justify-between">
        <View className="size-[30px]" />
        <Text variant="headline">{SHARE_KIND_TITLE[content.kind]}</Text>
        <PressableScale
          testID="share-close-button"
          accessibilityRole="button"
          accessibilityLabel="Close"
          hitSlop={8}
          onPress={() => sheetRef.current?.hide()}
          className="size-[30px] items-center justify-center rounded-full"
          style={{ backgroundColor: buttonFill }}
        >
          <X size={14} color={theme.secondaryLabel} strokeWidth={3} />
        </PressableScale>
      </View>

      <ShareCard ref={cardRef} content={content} look={look} />

      {abilities.image && (
        <View className="flex-row justify-center gap-x-2.5" accessibilityRole="radiogroup">
          {LOOKS.map((option) => (
            <PressableScale
              key={option}
              testID={`share-look-${option}`}
              accessibilityRole="radio"
              accessibilityLabel={SHARE_LOOKS[option].label}
              accessibilityState={{ selected: option === look }}
              hitSlop={4}
              onPress={() => {
                if (option === look) return;
                haptics.selection();
                setLook(option);
              }}
              className="size-9 items-center justify-center rounded-full"
              style={{
                borderWidth: 2,
                borderColor: option === look ? theme.label : 'transparent',
              }}
            >
              <View
                className="size-7 rounded-full"
                style={{
                  backgroundColor: SHARE_LOOKS[option].swatch,
                  borderWidth: 1,
                  borderColor: theme.separator,
                }}
              />
            </PressableScale>
          ))}
        </View>
      )}

      <View className="flex-row justify-between">
        {destinations.map((destination) => (
          <DestinationButton
            key={destination.id}
            testID={`share-${destination.id}`}
            label={destination.label}
            Icon={destination.Icon}
            background={destination.background}
            iconColor={destination.iconColor}
            onPress={() => run(destination.id, destination.action)}
          />
        ))}
      </View>
    </View>
  );
};

const ShareSheet = ({ sheetId, payload }: SheetProps<'share'>) => {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const isDark = useSettingsStore((state) => state.isDarkMode);
  const lastContent = useRef<ShareContent | null>(null);
  if (payload?.content) lastContent.current = payload.content;
  const content = payload?.content ?? lastContent.current;

  return (
    <ActionSheet
      id={sheetId}
      defaultOverlayOpacity={0.3}
      containerStyle={{
        backgroundColor: isDark ? theme.card : theme.background,
        borderTopLeftRadius: 34,
        borderTopRightRadius: 34,
      }}
      indicatorStyle={{ backgroundColor: theme.tertiaryLabel, width: 36 }}
      gestureEnabled
      safeAreaInsets={insets}
      useBottomSafeAreaPadding
    >
      {content && <ShareSheetBody content={content} />}
    </ActionSheet>
  );
};

export default ShareSheet;

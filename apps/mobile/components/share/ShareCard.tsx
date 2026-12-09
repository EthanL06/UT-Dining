import { SHARE_LOOK_COLORS, type ShareLook, type ShareLookColors } from '@ut-dining/core';
import type { ComponentRef, Ref } from 'react';
import { View } from 'react-native';
import { Text } from '~/components/ui/Text';
import { YearSharePreview } from '~/components/yearInFood/YearShareImage';
import type { ShareContent } from '~/utils/shareContent';

export type { ShareLook };

const YEAR_PREVIEW_HEIGHT = 360;
const EYEBROW_STYLE = { opacity: 0.85 };

export const SHARE_LOOKS: Record<ShareLook, ShareLookColors & { label: string; swatch: string }> = {
  orange: {
    ...SHARE_LOOK_COLORS.orange,
    label: 'Orange card',
    swatch: SHARE_LOOK_COLORS.orange.background,
  },
  light: {
    ...SHARE_LOOK_COLORS.light,
    label: 'Light card',
    swatch: SHARE_LOOK_COLORS.light.background,
  },
  dark: {
    ...SHARE_LOOK_COLORS.dark,
    label: 'Dark card',
    swatch: SHARE_LOOK_COLORS.dark.background,
  },
};

const Body = ({ content, color, open }: { content: ShareContent; color: string; open: string }) => {
  switch (content.kind) {
    case 'dish':
      return (
        <>
          <Text variant="subheadline" color={color} style={{ opacity: 0.85 }}>
            {content.eyebrow}
          </Text>
          <Text variant="largeTitle" color={color} numberOfLines={3}>
            {content.name}
          </Text>
          {content.facts.length > 0 && (
            <View className="flex-row gap-x-5">
              {content.facts.map((fact) => (
                <View key={fact.label}>
                  <Text variant="title1" color={color}>
                    {fact.value}
                  </Text>
                  <Text variant="footnote" color={color} style={{ opacity: 0.8 }}>
                    {fact.label}
                  </Text>
                </View>
              ))}
            </View>
          )}
        </>
      );
    case 'menu':
      return (
        <>
          <Text variant="subheadline" color={color} style={{ opacity: 0.85 }}>
            {content.eyebrow}
          </Text>
          <Text variant="largeTitle" color={color} numberOfLines={2}>
            {content.location}
          </Text>
          <View className="gap-y-1">
            {content.dishes.map((dish) => (
              <Text key={dish} variant="headline" color={color} numberOfLines={1}>
                {dish}
              </Text>
            ))}
            {content.more > 0 && (
              <Text variant="subheadline" color={color} style={{ opacity: 0.8 }}>
                +{content.more} more
              </Text>
            )}
          </View>
        </>
      );
    case 'year':
      return null;
    case 'event':
      return (
        <>
          <Text variant="subheadline" color={color} style={EYEBROW_STYLE}>
            {content.eyebrow}
          </Text>
          <Text variant="largeTitle" color={color} numberOfLines={3}>
            {content.title}
          </Text>
          {content.place && (
            <Text variant="headline" color={color} numberOfLines={2}>
              {content.place}
            </Text>
          )}
        </>
      );
    case 'place':
      return (
        <>
          <Text variant="largeTitle" color={color} numberOfLines={2}>
            {content.location}
          </Text>
          <View className="flex-row items-center gap-x-2">
            {content.openNow && (
              <View className="size-2.5 rounded-full" style={{ backgroundColor: open }} />
            )}
            <Text variant="headline" color={color} className="flex-1">
              {content.hours}
            </Text>
          </View>
        </>
      );
  }
};

export const ShareCard = ({
  content,
  look,
  ref,
}: {
  content: ShareContent;
  look: ShareLook;
  ref?: Ref<ComponentRef<typeof View>>;
}) => {
  const colors = SHARE_LOOKS[look];
  if (content.kind === 'year') {
    return <YearSharePreview card={content.card} height={YEAR_PREVIEW_HEIGHT} ref={ref} />;
  }
  return (
    <View
      ref={ref}
      collapsable={false}
      testID="share-card"
      className="gap-y-[18px] p-6"
      style={{
        backgroundColor: colors.background,
        borderRadius: 24,
        borderCurve: 'continuous',
        borderWidth: look === 'orange' ? 0 : 0.5,
        borderColor: colors.rule,
      }}
    >
      <Body content={content} color={colors.text} open={colors.open} />
      <View
        className="flex-row items-center justify-between pt-2"
        style={{ borderTopWidth: 1, borderTopColor: colors.rule }}
      >
        <Text variant="subheadline" emphasized color={colors.text}>
          UT Dining
        </Text>
        <Text variant="footnote" color={colors.text} style={{ opacity: 0.8 }}>
          utdining.app
        </Text>
      </View>
    </View>
  );
};

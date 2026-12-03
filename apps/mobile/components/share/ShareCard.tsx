import { BRAND_COLORS } from '@ut-dining/core';
import type { ComponentRef, Ref } from 'react';
import { View } from 'react-native';
import { Text } from '~/components/ui/Text';
import type { ShareContent } from '~/utils/shareContent';

export type ShareLook = 'orange' | 'light' | 'dark';

export const SHARE_LOOKS: Record<
  ShareLook,
  { label: string; background: string; text: string; rule: string; swatch: string; open: string }
> = {
  orange: {
    label: 'Orange card',
    background: BRAND_COLORS.burntOrange,
    text: '#FFFFFF',
    rule: 'rgba(255, 255, 255, 0.3)',
    swatch: BRAND_COLORS.burntOrange,
    open: '#FFFFFF',
  },
  light: {
    label: 'Light card',
    background: '#FFFFFF',
    text: '#000000',
    rule: 'rgba(60, 60, 67, 0.18)',
    swatch: '#FFFFFF',
    open: '#248A3D',
  },
  dark: {
    label: 'Dark card',
    background: '#1C1C1E',
    text: '#FFFFFF',
    rule: 'rgba(255, 255, 255, 0.2)',
    swatch: '#1C1C1E',
    open: '#30D158',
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

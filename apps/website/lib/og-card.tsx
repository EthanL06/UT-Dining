import {
  parseSharePath,
  roundShareNumber,
  SHARE_LOOK_COLORS,
  type ShareLook,
  type ShareLookColors,
  splitShareImageSlug,
} from '@ut-dining/core';
import { ImageResponse } from 'next/og';
import type { ReactNode } from 'react';
import { formatDay, getShareView, type ShareView } from '@/lib/share-data';

const SIZE = { width: 1200, height: 630 };

type Font = { name: string; data: ArrayBuffer; weight: 400 | 600 | 700; style: 'normal' };

const loadFont = async (weight: 400 | 600 | 700): Promise<Font | null> => {
  try {
    const css = await (
      await fetch(`https://fonts.googleapis.com/css2?family=Inter:wght@${weight}`, {
        next: { revalidate: 86_400 },
      })
    ).text();
    const url = css.match(/src: url\((.+?)\) format\('(?:truetype|opentype)'\)/)?.[1];
    if (!url) return null;
    const data = await (await fetch(url, { next: { revalidate: 86_400 } })).arrayBuffer();
    return { name: 'Inter', data, weight, style: 'normal' };
  } catch {
    return null;
  }
};

const SCALE: Record<ShareView['kind'], number> = {
  dish: 2.2,
  menu: 1.95,
  place: 2.6,
  missing: 2.6,
};

const TYPE = {
  largeTitle: { size: 34, weight: 700, line: 41 },
  title1: { size: 28, weight: 700, line: 34 },
  headline: { size: 17, weight: 600, line: 22 },
  subheadline: { size: 15, weight: 400, line: 20 },
  footnote: { size: 13, weight: 400, line: 18 },
} as const;

type TextKind = keyof typeof TYPE;

const textStyle = (kind: TextKind, scale: number) => ({
  fontSize: TYPE[kind].size * scale,
  fontWeight: TYPE[kind].weight,
  lineHeight: `${TYPE[kind].line * scale}px`,
});

type LineProps = { kind: TextKind; text: string; scale: number; lines?: number; opacity?: number };

const Line = ({ kind, text, scale, lines = 1, opacity = 1 }: LineProps) => (
  <div
    style={{
      ...textStyle(kind, scale),
      display: 'block',
      lineClamp: lines,
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      opacity,
    }}
  >
    {text}
  </div>
);

const MENU_DISHES = 4;

const Column = ({ gap, children }: { gap: number; children: ReactNode }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap }}>{children}</div>
);

const Body = ({
  view,
  colors,
  scale,
}: {
  view: ShareView;
  colors: ShareLookColors;
  scale: number;
}) => {
  const gap = 18 * scale;
  switch (view.kind) {
    case 'dish': {
      const facts = [
        { value: roundShareNumber(view.dish.calories), label: 'cal' },
        { value: roundShareNumber(view.dish.protein), label: 'protein' },
        { value: roundShareNumber(view.dish.carbs), label: 'carbs' },
      ].filter((fact) => fact.value);
      return (
        <Column gap={gap}>
          <Line
            kind="subheadline"
            scale={scale}
            opacity={0.85}
            text={`${view.place.name} · ${view.meal} · ${formatDay(view.date)}`}
          />
          <Line kind="largeTitle" scale={scale} lines={2} text={view.dish.name} />
          {facts.length > 0 && (
            <div style={{ display: 'flex', gap: 20 * scale }}>
              {facts.map((fact) => (
                <Column key={fact.label} gap={0}>
                  <Line kind="title1" scale={scale} text={fact.value ?? ''} />
                  <Line kind="footnote" scale={scale} opacity={0.8} text={fact.label} />
                </Column>
              ))}
            </div>
          )}
        </Column>
      );
    }
    case 'menu': {
      const total = view.categories.reduce((sum, category) => sum + category.dishes.length, 0);
      const dishes = view.categories
        .flatMap((category) => category.dishes.slice(0, 1))
        .slice(0, MENU_DISHES);
      const more = Math.max(0, total - dishes.length);
      return (
        <Column gap={gap}>
          <Line
            kind="subheadline"
            scale={scale}
            opacity={0.85}
            text={`${view.meal} · ${formatDay(view.date)}`}
          />
          <Line kind="largeTitle" scale={scale} text={view.place.name} />
          <Column gap={4 * scale}>
            {dishes.map((dish) => (
              <Line key={dish} kind="headline" scale={scale} text={dish} />
            ))}
            {more > 0 && (
              <Line kind="subheadline" scale={scale} opacity={0.8} text={`+${more} more`} />
            )}
          </Column>
        </Column>
      );
    }
    case 'place':
      return (
        <Column gap={gap}>
          <Line kind="largeTitle" scale={scale} lines={2} text={view.place.name} />
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 * scale }}>
            {view.place.openNow && (
              <div
                style={{
                  width: 10 * scale,
                  height: 10 * scale,
                  borderRadius: 5 * scale,
                  background: colors.open,
                }}
              />
            )}
            <Line kind="headline" scale={scale} lines={2} text={view.place.todayHours} />
          </div>
        </Column>
      );
    case 'missing':
      return (
        <Line
          kind="largeTitle"
          scale={scale}
          lines={2}
          text="Menus and hours for every place to eat at UT Austin"
        />
      );
  }
};

const card = (view: ShareView, look: ShareLook) => {
  const colors = SHARE_LOOK_COLORS[look];
  const scale = SCALE[view.kind];
  return (
    <div
      style={{
        ...SIZE,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        gap: 18 * scale,
        padding: 24 * scale,
        background: colors.background,
        color: colors.text,
        fontFamily: 'Inter',
      }}
    >
      <Body view={view} colors={colors} scale={scale} />
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingTop: 8 * scale,
          borderTop: `${scale}px solid ${colors.rule}`,
        }}
      >
        <div style={{ ...textStyle('subheadline', scale), display: 'flex', fontWeight: 600 }}>
          UT Dining
        </div>
        <div style={{ ...textStyle('footnote', scale), display: 'flex', opacity: 0.8 }}>
          utdining.app
        </div>
      </div>
    </div>
  );
};

export const shareImage = async (slug: string[]) => {
  const { look, path } = splitShareImageSlug(slug);
  const target = parseSharePath(`/${path.join('/')}`);
  const view: ShareView = target ? await getShareView(target) : { kind: 'missing' };
  const fonts = (await Promise.all([loadFont(400), loadFont(600), loadFont(700)])).filter(
    (font): font is Font => font !== null,
  );
  return new ImageResponse(card(view, look), {
    ...SIZE,
    fonts,
    headers: {
      'Cache-Control': 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400',
    },
  });
};

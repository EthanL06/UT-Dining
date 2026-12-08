// biome-ignore lint/plugin: share images are prebuilt at build time in Node (force-static), never rendered on the Worker, and satori needs the font bytes
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  isCountable,
  QUIZ_OPTIONS,
  SHARE_FRAME,
  YEAR_BIG_TRACKING,
  YEAR_IN_FOOD_COLORS,
  YEAR_SCALE_COMPACT,
  YEAR_TEXT_TRACKING,
  type YearBlock,
  type YearCard,
} from '@ut-dining/core/year-in-food';
import { ImageResponse } from 'next/og';
import type { CSSProperties } from 'react';

const CREAM = YEAR_IN_FOOD_COLORS.text;
const FAINT = YEAR_IN_FOOD_COLORS.faint;
const DESIGN_WIDTH = 360;
const CHAR_WIDTH = 0.44 + YEAR_BIG_TRACKING;
const NATURAL_LINE = 1.172;
const BIG_TRIM = 0.156;

const FONT_FILES = {
  YearBig: 'RobotoFlex-YearBig.ttf',
  YearHead: 'RobotoFlex-YearHead.ttf',
  YearBody: 'RobotoFlex-YearBody.ttf',
  YearBold: 'RobotoFlex-YearBold.ttf',
  YearRow: 'RobotoFlex-YearRow.ttf',
  YearQuestion: 'RobotoFlex-YearQuestion.ttf',
} as const;

type Family = keyof typeof FONT_FILES;

const loadFonts = () =>
  Promise.all(
    (Object.entries(FONT_FILES) as [Family, string][]).map(async ([name, file]) => ({
      name,
      data: await readFile(join(process.cwd(), 'node_modules/@ut-dining/fonts/fonts', file)),
      weight: 400 as const,
      style: 'normal' as const,
    })),
  );

const GRAIN_TILE = 128;

const loadGrain = async () =>
  `data:image/png;base64,${(await readFile(join(process.cwd(), 'public/year-in-food/grain.png'))).toString('base64')}`;

const grain = (url: string, scale: number): CSSProperties => ({
  backgroundImage: `url(${url})`,
  backgroundSize: `${GRAIN_TILE * scale}px ${GRAIN_TILE * scale}px`,
  backgroundRepeat: 'repeat',
});

const JUSTIFY = { start: 'flex-start', center: 'center', end: 'flex-end' } as const;

const t = (family: Family, size: number, line: number, scale: number): CSSProperties => ({
  fontFamily: family,
  fontSize: size * scale,
  lineHeight: `${line * scale}px`,
  ...(family === 'YearBody' || family === 'YearHead'
    ? { letterSpacing: size * scale * YEAR_TEXT_TRACKING }
    : {}),
  ...(family === 'YearBig' ? { letterSpacing: size * scale * YEAR_BIG_TRACKING } : {}),
  display: 'flex',
});

const rule = (color: string, scale: number): CSSProperties => ({
  borderTop: `${2 * scale}px solid ${color}`,
});

const PREVIEW_BIG = 120;

const bigSize = (text: string, size: 'xl' | 'l' | 'q', width: number, wide: boolean) => {
  if (size === 'l') return YEAR_SCALE_COMPACT.bigLarge;
  if (size === 'q') return 44;
  return Math.min(
    wide ? PREVIEW_BIG : YEAR_SCALE_COMPACT.bigBase,
    Math.floor(width / (Math.max(1, text.length) * CHAR_WIDTH)),
  );
};

const Block = ({
  block,
  width,
  scale,
  wide = false,
}: {
  block: YearBlock;
  width: number;
  scale: number;
  wide?: boolean;
}) => {
  switch (block.kind) {
    case 'head':
      return <div style={t('YearHead', 17, 23, scale)}>{block.text}</div>;
    case 'big': {
      const size = bigSize(block.text, block.size, width, wide);
      return (
        <div
          style={{
            ...(block.size === 'xl'
              ? {
                  ...t('YearBig', size, size * NATURAL_LINE, scale),
                  margin: `${-size * BIG_TRIM * scale}px 0`,
                }
              : t(block.size === 'q' ? 'YearQuestion' : 'YearBig', size, size * 0.92, scale)),
            flexWrap: isCountable(block.text) ? 'nowrap' : 'wrap',
          }}
        >
          {block.text}
        </div>
      );
    }
    case 'line':
      return <div style={t('YearBody', 18, 25, scale)}>{block.text}</div>;
    case 'rows':
      return (
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          {block.rows.map((row) => (
            <div
              key={row.label}
              style={{
                ...rule(CREAM, scale),
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'baseline',
                padding: `${10 * scale}px 0`,
              }}
            >
              <div style={t('YearBody', 18, 24, scale)}>{row.label}</div>
              <div style={t('YearRow', 24, 28, scale)}>{row.value}</div>
            </div>
          ))}
        </div>
      );
    case 'bars': {
      const max = Math.max(...block.values);
      return (
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'flex-end',
              height: YEAR_SCALE_COMPACT.barHeight * scale,
              gap: 3 * scale,
            }}
          >
            {block.values.map((value, index) => (
              <div
                // biome-ignore lint/suspicious/noArrayIndexKey: bars are a fixed series in order
                key={index}
                style={{
                  flex: 1,
                  height:
                    Math.max(3, Math.round((YEAR_SCALE_COMPACT.barHeight * value) / max)) * scale,
                  background: index === block.highlight ? CREAM : YEAR_IN_FOOD_COLORS.bar,
                }}
              />
            ))}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8 * scale }}>
            {block.axis.map((tick, index) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: axis ticks can be blank and never reorder
              <div key={index} style={t('YearBody', 13, 16, scale)}>
                {tick}
              </div>
            ))}
          </div>
        </div>
      );
    }
    case 'list':
      return (
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          {block.items.map((item) => (
            <div
              key={item}
              style={{
                ...t('YearRow', 24, 30, scale),
                ...rule(FAINT, scale),
                padding: `${6 * scale}px 0`,
              }}
            >
              {item}
            </div>
          ))}
        </div>
      );
    case 'quiz':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 * scale }}>
          <div style={t('YearQuestion', 44, 40, scale)}>{block.question}</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 * scale }}>
            {QUIZ_OPTIONS.map((option) => (
              <div
                key={option.id}
                style={{
                  ...t('YearBold', 18, 22, scale),
                  alignItems: 'center',
                  height: 52 * scale,
                  padding: `0 ${16 * scale}px`,
                  border: `${2 * scale}px solid ${CREAM}`,
                }}
              >
                {option.label}
              </div>
            ))}
          </div>
        </div>
      );
    case 'summary':
      return (
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between' }}>
          {block.tiles.map((tile) => (
            <div
              key={tile.label}
              style={{
                ...rule(CREAM, scale),
                display: 'flex',
                flexDirection: 'column',
                width: wide ? '31%' : '47%',
                padding: `${6 * scale}px 0 ${10 * scale}px`,
              }}
            >
              <div style={t('YearBig', 44, 44, scale)}>{tile.value}</div>
              <div style={t('YearBody', 14, 18, scale)}>{tile.label}</div>
            </div>
          ))}
        </div>
      );
    case 'start':
    case 'end':
      return null;
  }
};

const Footer = ({ scale }: { scale: number }) => (
  <div
    style={{
      ...rule(CREAM, scale),
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginTop: SHARE_FRAME.footerGap * scale,
      paddingTop: 8 * scale,
    }}
  >
    <div style={t('YearBold', 17, 22, scale)}>UT Dining</div>
    <div style={t('YearBody', 15, 21, scale)}>utdining.app</div>
  </div>
);

const storyImage = (card: YearCard, grainUrl: string) => {
  const scale = 1080 / DESIGN_WIDTH;
  return (
    <div
      style={{
        width: 1080,
        height: 1920,
        display: 'flex',
        flexDirection: 'column',
        padding: `${SHARE_FRAME.top * scale}px ${SHARE_FRAME.side * scale}px`,
        background: YEAR_IN_FOOD_COLORS.background,
        ...grain(grainUrl, scale),
        color: CREAM,
      }}
    >
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          flex: 1,
          gap: 24 * scale,
          justifyContent: JUSTIFY[card.align],
        }}
      >
        {card.blocks.map((block, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: a card's blocks are fixed and never reorder
          <div key={index} style={{ display: 'flex', flexDirection: 'column', flexShrink: 0 }}>
            <Block block={block} width={DESIGN_WIDTH - 48} scale={scale} />
          </div>
        ))}
      </div>
      <Footer scale={scale} />
    </div>
  );
};

const previewImage = (card: YearCard, grainUrl: string) => {
  const scale = 2;
  const blocks = card.blocks.filter(
    (block) => block.kind !== 'rows' && block.kind !== 'bars' && block.kind !== 'list',
  );
  return (
    <div
      style={{
        width: 1200,
        height: 630,
        display: 'flex',
        flexDirection: 'column',
        padding: `${28 * scale}px ${32 * scale}px`,
        background: YEAR_IN_FOOD_COLORS.background,
        ...grain(grainUrl, scale),
        color: CREAM,
      }}
    >
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          flex: 1,
          gap: 14 * scale,
          justifyContent: 'center',
        }}
      >
        {blocks.map((block) => (
          <Block
            key={`${block.kind}-${'text' in block ? block.text : ''}`}
            block={block.kind === 'quiz' ? { kind: 'big', text: block.question, size: 'q' } : block}
            width={536}
            scale={scale}
            wide
          />
        ))}
      </div>
      <Footer scale={scale} />
    </div>
  );
};

export const yearImage = async (card: YearCard, kind: 'og' | 'story') => {
  const grainUrl = await loadGrain();
  return new ImageResponse(
    kind === 'story' ? storyImage(card, grainUrl) : previewImage(card, grainUrl),
    {
      ...(kind === 'story' ? { width: 1080, height: 1920 } : { width: 1200, height: 630 }),
      fonts: await loadFonts(),
    },
  );
};

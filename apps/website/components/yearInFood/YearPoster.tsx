import {
  isCountable,
  QUIZ_OPTIONS,
  SHARE_FRAME,
  YEAR_BIG_TRACKING,
  YEAR_IN_FOOD_COLORS,
  YEAR_SCALE_COMPACT,
  YEAR_TEXT_TRACKING,
  type YearAlign,
  type YearBlock,
  type YearCard,
} from '@ut-dining/core/year-in-food';
import type { CSSProperties } from 'react';

const WIDTH = 360;
const SIDE = 24;
const CHAR_WIDTH = 0.44 + YEAR_BIG_TRACKING;

const GRAIN_TILE = 128;
const u = (px: number) => `${((px / WIDTH) * 100).toFixed(3)}cqw`;

const CREAM = YEAR_IN_FOOD_COLORS.text;
const FAINT = YEAR_IN_FOOD_COLORS.faint;

const JUSTIFY: Record<YearAlign, CSSProperties['justifyContent']> = {
  start: 'flex-start',
  center: 'center',
  end: 'flex-end',
};

const font = {
  big: 'var(--font-year-big)',
  head: 'var(--font-year-head)',
  body: 'var(--font-year-body)',
  bold: 'var(--font-year-bold)',
  row: 'var(--font-year-row)',
  question: 'var(--font-year-question)',
};

const text = (family: string, size: number, line: number): CSSProperties => ({
  fontFamily: family,
  fontSize: u(size),
  lineHeight: u(line),
  letterSpacing:
    family === font.big
      ? `${YEAR_BIG_TRACKING}em`
      : family === font.body || family === font.head
        ? `${YEAR_TEXT_TRACKING}em`
        : undefined,
});

const bigSize = (value: string, size: 'xl' | 'l' | 'q') => {
  if (size === 'l') return YEAR_SCALE_COMPACT.bigLarge;
  if (size === 'q') return 44;
  return Math.min(
    YEAR_SCALE_COMPACT.bigBase,
    Math.floor((WIDTH - SIDE * 2) / (Math.max(1, value.length) * CHAR_WIDTH)),
  );
};

const rule = (color: string): CSSProperties => ({ borderTop: `${u(2)} solid ${color}` });

function Block({ block }: { block: YearBlock }) {
  switch (block.kind) {
    case 'head':
      return <p style={text(font.head, 17, 23)}>{block.text}</p>;
    case 'big': {
      const size = bigSize(block.text, block.size);
      return (
        <p
          style={{
            ...text(font.big, size, Math.round(size * 0.92)),
            whiteSpace: isCountable(block.text) ? 'nowrap' : 'normal',
          }}
        >
          {block.text}
        </p>
      );
    }
    case 'line':
      return <p style={text(font.body, 18, 25)}>{block.text}</p>;
    case 'rows':
      return (
        <div>
          {block.rows.map((row) => (
            <div
              key={row.label}
              className="flex items-baseline justify-between"
              style={{ ...rule(CREAM), paddingBlock: u(10) }}
            >
              <span style={text(font.body, 18, 24)}>{row.label}</span>
              <span style={text(font.row, 24, 28)}>{row.value}</span>
            </div>
          ))}
        </div>
      );
    case 'bars': {
      const max = Math.max(...block.values);
      return (
        <figure aria-label={block.label}>
          <div
            className="flex items-end"
            style={{ height: u(YEAR_SCALE_COMPACT.barHeight), gap: u(3) }}
          >
            {block.values.map((value, index) => (
              <div
                // biome-ignore lint/suspicious/noArrayIndexKey: bars are a fixed series in order
                key={index}
                className="flex-1"
                style={{
                  height: u(Math.max(3, Math.round((YEAR_SCALE_COMPACT.barHeight * value) / max))),
                  background: index === block.highlight ? CREAM : YEAR_IN_FOOD_COLORS.bar,
                }}
              />
            ))}
          </div>
          <div className="flex justify-between" style={{ marginTop: u(8) }}>
            {block.axis.map((tick, index) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: axis ticks can be blank and never reorder
              <span key={index} style={text(font.body, 13, 16)}>
                {tick}
              </span>
            ))}
          </div>
        </figure>
      );
    }
    case 'list':
      return (
        <ul>
          {block.items.map((item) => (
            <li
              key={item}
              style={{ ...text(font.row, 24, 30), ...rule(FAINT), paddingBlock: u(6) }}
            >
              {item}
            </li>
          ))}
        </ul>
      );
    case 'quiz':
      return (
        <div className="flex flex-col" style={{ gap: u(24) }}>
          <p style={text(font.question, 44, 40)}>{block.question}</p>
          <div className="flex flex-col" style={{ gap: u(12) }}>
            {QUIZ_OPTIONS.map((option) => (
              <div
                key={option.id}
                className="flex items-center"
                style={{
                  ...text(font.bold, 18, 22),
                  height: u(52),
                  paddingInline: u(16),
                  border: `${u(2)} solid ${CREAM}`,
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
        <div className="grid grid-cols-2" style={{ columnGap: u(16) }}>
          {block.tiles.map((tile) => (
            <div key={tile.label} style={{ ...rule(CREAM), padding: `${u(6)} 0 ${u(10)}` }}>
              <p style={text(font.big, 44, 44)}>{tile.value}</p>
              <p style={text(font.body, 14, 18)}>{tile.label}</p>
            </div>
          ))}
        </div>
      );
    case 'start':
    case 'end':
      return null;
  }
}

export function YearPoster({ card, className = '' }: { card: YearCard; className?: string }) {
  return (
    <div className={`@container aspect-[9/16] w-full select-none ${className}`}>
      <div
        className="flex h-full flex-col"
        style={{
          backgroundColor: YEAR_IN_FOOD_COLORS.background,
          backgroundImage: 'url(/year-in-food/grain.png)',
          backgroundSize: `${u(GRAIN_TILE)} ${u(GRAIN_TILE)}`,
          color: CREAM,
          padding: `${u(SHARE_FRAME.top)} ${u(SIDE)}`,
        }}
      >
        <div
          className="flex flex-1 flex-col"
          style={{ gap: u(24), justifyContent: JUSTIFY[card.align] }}
        >
          {card.blocks.map((block, index) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: a card's blocks are fixed and never reorder
            <div key={index} className="shrink-0">
              <Block block={block} />
            </div>
          ))}
        </div>
        <div
          className="flex items-center justify-between"
          style={{ ...rule(CREAM), marginTop: u(SHARE_FRAME.footerGap), paddingTop: u(8) }}
        >
          <span style={text(font.bold, 17, 22)}>UT Dining</span>
          <span style={text(font.body, 15, 21)}>utdining.app</span>
        </div>
      </div>
    </div>
  );
}

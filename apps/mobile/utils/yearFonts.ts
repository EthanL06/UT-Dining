import { YEAR_IN_FOOD_COLORS } from '@ut-dining/core/year-in-food';
import type { TextStyle } from 'react-native';

export const YEAR_FONTS = {
  big: 'RobotoFlex-YearBig',
  head: 'RobotoFlex-YearHead',
  body: 'RobotoFlex-YearBody',
  bold: 'RobotoFlex-YearBold',
  row: 'RobotoFlex-YearRow',
} as const;

const CHAR_WIDTH = 0.44;

export const fitBigSize = (text: string, base: number, width: number) =>
  Math.min(base, Math.floor(width / (Math.max(1, text.length) * CHAR_WIDTH)));

const cream = YEAR_IN_FOOD_COLORS.text;

export const bigStyle = (size: number): TextStyle => ({
  fontFamily: YEAR_FONTS.big,
  fontSize: size,
  lineHeight: Math.round(size * 0.92),
  color: cream,
});

export const YEAR_TEXT = {
  head: { fontFamily: YEAR_FONTS.head, fontSize: 17, lineHeight: 23, color: cream },
  line: { fontFamily: YEAR_FONTS.body, fontSize: 18, lineHeight: 25, color: cream },
  rowLabel: { fontFamily: YEAR_FONTS.body, fontSize: 18, lineHeight: 24, color: cream },
  rowValue: { fontFamily: YEAR_FONTS.row, fontSize: 24, lineHeight: 28, color: cream },
  listItem: { fontFamily: YEAR_FONTS.row, fontSize: 24, lineHeight: 30, color: cream },
  axis: { fontFamily: YEAR_FONTS.body, fontSize: 13, lineHeight: 16, color: cream },
  tileValue: { fontFamily: YEAR_FONTS.big, fontSize: 44, lineHeight: 44, color: cream },
  tileLabel: { fontFamily: YEAR_FONTS.body, fontSize: 14, lineHeight: 18, color: cream },
  option: { fontFamily: YEAR_FONTS.bold, fontSize: 18, lineHeight: 22 },
  verdict: { fontFamily: YEAR_FONTS.bold, fontSize: 18, lineHeight: 24, color: cream },
  mark: { fontFamily: YEAR_FONTS.bold, fontSize: 17, lineHeight: 22, color: cream },
  footnote: { fontFamily: YEAR_FONTS.body, fontSize: 15, lineHeight: 21, color: cream },
} satisfies Record<string, TextStyle>;

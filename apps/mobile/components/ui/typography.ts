import type { TextStyle } from 'react-native';

type Weight = NonNullable<TextStyle['fontWeight']>;

type VariantSpec = {
  fontSize: number;
  fontWeight: FontWeightValue;
  lineHeight?: number;
  paragraphLineHeight?: number;
  letterSpacing?: number;
  textTransform?: TextStyle['textTransform'];
};

export const WEIGHTS = {
  regular: '400',
  semibold: '600',
  bold: '700',
  heavy: '800',
} as const satisfies Record<string, Weight>;

type FontWeightValue = (typeof WEIGHTS)[keyof typeof WEIGHTS];

export const TEXT_VARIANTS = {
  display: { fontSize: 38, fontWeight: WEIGHTS.heavy, lineHeight: 45, letterSpacing: -0.5 },
  largeTitle: { fontSize: 34, fontWeight: WEIGHTS.heavy, lineHeight: 40, letterSpacing: -0.5 },
  title1: { fontSize: 28, fontWeight: WEIGHTS.heavy, lineHeight: 33, letterSpacing: -0.3 },
  title2: { fontSize: 22, fontWeight: WEIGHTS.heavy, lineHeight: 26 },
  title3: { fontSize: 20, fontWeight: WEIGHTS.bold, lineHeight: 23 },
  headline: { fontSize: 17, fontWeight: WEIGHTS.semibold },
  body: { fontSize: 17, fontWeight: WEIGHTS.regular, paragraphLineHeight: 23 },
  callout: { fontSize: 16, fontWeight: WEIGHTS.regular, paragraphLineHeight: 22 },
  subheadline: { fontSize: 15, fontWeight: WEIGHTS.regular, paragraphLineHeight: 22 },
  footnote: { fontSize: 13, fontWeight: WEIGHTS.regular, paragraphLineHeight: 18 },
  caption: { fontSize: 12, fontWeight: WEIGHTS.regular, paragraphLineHeight: 17 },
  caption2: { fontSize: 11, fontWeight: WEIGHTS.regular, paragraphLineHeight: 14 },
  eyebrow: {
    fontSize: 12,
    fontWeight: WEIGHTS.bold,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
} as const satisfies Record<string, VariantSpec>;

export type TextVariant = keyof typeof TEXT_VARIANTS;

export type TypographyOptions = {
  variant?: TextVariant;
  emphasized?: boolean;
  paragraph?: boolean;
};

export const fontFamilyFor = (fontSize: number, fontWeight: FontWeightValue) =>
  `RobotoFlex-${fontSize}-${fontWeight}`;

export function typography({
  variant = 'body',
  emphasized = false,
  paragraph = false,
}: TypographyOptions = {}): TextStyle {
  const spec: VariantSpec = TEXT_VARIANTS[variant];
  const lineHeight = paragraph ? (spec.paragraphLineHeight ?? spec.lineHeight) : spec.lineHeight;
  const fontWeight =
    emphasized && spec.fontWeight === WEIGHTS.regular ? WEIGHTS.semibold : spec.fontWeight;
  return {
    fontFamily: fontFamilyFor(spec.fontSize, fontWeight),
    fontSize: spec.fontSize,
    ...(lineHeight !== undefined && { lineHeight }),
    ...(spec.letterSpacing !== undefined && { letterSpacing: spec.letterSpacing }),
    ...(spec.textTransform !== undefined && { textTransform: spec.textTransform }),
  };
}

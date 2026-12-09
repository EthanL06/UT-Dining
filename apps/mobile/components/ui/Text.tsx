import type { ComponentRef, Ref } from 'react';
import {
  Text as NativeText,
  TextInput as NativeTextInput,
  type TextInputProps as NativeTextInputProps,
  type TextProps as NativeTextProps,
} from 'react-native';
import { type Theme, useTheme } from '~/utils/theme';
import { type TypographyOptions, typography } from './typography';

export const TONES = {
  primary: (theme: Theme) => theme.label,
  secondary: (theme: Theme) => theme.secondaryLabel,
  tertiary: (theme: Theme) => theme.tertiaryLabel,
  tint: (theme: Theme) => theme.tint,
  onTint: () => '#FFFFFF',
} as const;

export type TextTone = keyof typeof TONES;

export type TextProps = NativeTextProps &
  TypographyOptions & {
    tone?: TextTone;
    color?: string;
    className?: string;
    ref?: Ref<ComponentRef<typeof NativeText>>;
  };

export function Text({
  variant,
  emphasized,
  paragraph,
  tone = 'primary',
  color,
  style,
  ...props
}: TextProps) {
  const theme = useTheme();
  return (
    <NativeText
      {...props}
      style={[
        typography({ variant, emphasized, paragraph }),
        { color: color ?? TONES[tone](theme) },
        style,
      ]}
    />
  );
}

export type TextInputHandle = ComponentRef<typeof NativeTextInput>;

export type TextInputProps = NativeTextInputProps &
  Omit<TypographyOptions, 'paragraph'> & {
    tone?: TextTone;
    color?: string;
    className?: string;
    ref?: Ref<TextInputHandle>;
  };

export function TextInput({
  variant,
  emphasized,
  tone = 'primary',
  color,
  placeholderTextColor,
  style,
  ...props
}: TextInputProps) {
  const theme = useTheme();
  return (
    <NativeTextInput
      placeholderTextColor={placeholderTextColor ?? theme.secondaryLabel}
      {...props}
      style={[typography({ variant, emphasized }), { color: color ?? TONES[tone](theme) }, style]}
    />
  );
}

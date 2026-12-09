import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { TEXT_VARIANTS, type TextVariant, typography } from './typography';

const fontsDir = fileURLToPath(new URL('../../../../packages/fonts/fonts/', import.meta.url));
const appFonts = readFileSync(
  fileURLToPath(new URL('../../utils/appFonts.ts', import.meta.url)),
  'utf8',
);

const families = (Object.keys(TEXT_VARIANTS) as TextVariant[]).flatMap((variant) =>
  [false, true].map((emphasized) => String(typography({ variant, emphasized }).fontFamily)),
);

describe('typography', () => {
  it.each([...new Set(families)])('ships and loads %s', (family) => {
    expect(existsSync(`${fontsDir}${family}.ttf`)).toBe(true);
    expect(appFonts).toContain(`'${family}': require('@ut-dining/fonts/${family}.ttf')`);
  });

  it('sets titles in the heavy cut with tight tracking', () => {
    expect(typography({ variant: 'largeTitle' })).toMatchObject({
      fontFamily: 'RobotoFlex-34-800',
      fontSize: 34,
      letterSpacing: -0.5,
    });
  });

  it('turns regular text semibold when emphasized', () => {
    expect(typography({ variant: 'body', emphasized: true }).fontFamily).toBe('RobotoFlex-17-600');
    expect(typography({ variant: 'headline', emphasized: true }).fontFamily).toBe(
      'RobotoFlex-17-600',
    );
  });
});

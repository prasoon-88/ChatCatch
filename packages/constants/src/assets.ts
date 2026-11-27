/**
 * Paths of brand images. Source files live in the repo's `assets/` folder and are
 * copied to the same relative path in every build, so these paths work everywhere.
 */
export const ICON_SIZES = [16, 32, 48, 128] as const;
export type IconSize = (typeof ICON_SIZES)[number];

export const ASSETS = {
  logo: 'brand/logo.svg',
  icons: {
    16: 'brand/icon-16.png',
    32: 'brand/icon-32.png',
    48: 'brand/icon-48.png',
    128: 'brand/icon-128.png',
  } satisfies Record<IconSize, string>,
} as const;

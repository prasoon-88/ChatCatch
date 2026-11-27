import { BRAND, LAYOUT, RADIUS, THEME, TYPOGRAPHY, type ThemeName } from '@netsift/constants';

const kebab = (name: string) => name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

/** Writes the design tokens as CSS variables and follows the system light or dark setting. */
export function applyTheme(doc: Document = document): void {
  const style = doc.documentElement.style;
  style.setProperty('--font-ui', TYPOGRAPHY.fontUi);
  style.setProperty('--font-mono', TYPOGRAPHY.fontMono);
  style.setProperty('--size-small', TYPOGRAPHY.sizeSmall);
  style.setProperty('--size-base', TYPOGRAPHY.sizeBase);
  style.setProperty('--size-mono', TYPOGRAPHY.sizeMono);
  style.setProperty('--size-title', TYPOGRAPHY.sizeTitle);
  style.setProperty('--radius', RADIUS.control);
  style.setProperty('--row-height', LAYOUT.rowHeight);
  style.setProperty('--toolbar-height', LAYOUT.toolbarHeight);
  style.setProperty('--quick-height', LAYOUT.quickFilterHeight);
  style.setProperty('--status-height', LAYOUT.statusBarHeight);
  style.setProperty('--detail-width', LAYOUT.detailWidth);
  style.setProperty('--focus-ring', LAYOUT.focusRingWidth);
  style.setProperty('--brand', BRAND.colors.primary);
  const media = doc.defaultView?.matchMedia('(prefers-color-scheme: dark)');
  const set = (name: ThemeName) => {
    for (const [token, value] of Object.entries(THEME[name])) style.setProperty(`--${kebab(token)}`, value);
    doc.documentElement.dataset.theme = name;
  };
  set(media?.matches ? 'dark' : 'light');
  media?.addEventListener('change', (event) => set(event.matches ? 'dark' : 'light'));
}

/** Pixel value of a token like "24px". */
export const px = (token: string) => Number.parseFloat(token);

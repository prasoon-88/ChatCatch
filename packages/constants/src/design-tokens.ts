/**
 * Design tokens for the Agent panel, from the approved mockups.
 * Every pair of text and background colors below passes WCAG AA (4.5:1) in its theme;
 * the lowest is muted text on a selected row in dark mode at 4.6:1.
 */
export const THEME = {
  light: {
    bg: '#FFFFFF',
    surface: '#F1F3F4',
    border: '#DADCE0',
    text: '#1F1F24',
    muted: '#5F6368',
    accent: '#4B3FD1',
    accentSolid: '#4B3FD1',
    onAccent: '#FFFFFF',
    selected: '#E9E7FD',
    roleUser: '#1A5FB4',
    roleTool: '#8A5300',
    danger: '#B3261E',
    dangerBg: '#FCE8E6',
    warn: '#6B4500',
    warnBg: '#FEF4DC',
    codeBg: '#F8F9FA',
  },
  dark: {
    bg: '#202124',
    surface: '#2A2B2E',
    border: '#3C4043',
    text: '#E8EAED',
    muted: '#9AA0A6',
    accent: '#AFA6FF',
    accentSolid: '#4B3FD1',
    onAccent: '#FFFFFF',
    selected: '#34315C',
    roleUser: '#8AB4F8',
    roleTool: '#F2B759',
    danger: '#F28B82',
    dangerBg: '#3C2321',
    warn: '#F2C46D',
    warnBg: '#3A2F14',
    codeBg: '#292A2D',
  },
} as const;

export type ThemeName = keyof typeof THEME;
export type ThemeTokens = { [K in keyof (typeof THEME)['light']]: string };

export const TYPOGRAPHY = {
  fontUi: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
  fontMono: 'Menlo, Consolas, "DejaVu Sans Mono", monospace',
  sizeSmall: '11px',
  sizeBase: '12px',
  sizeMono: '11.5px',
  sizeTitle: '13px',
  lineHeight: 1.5,
} as const;

export const SPACING = { xs: '4px', sm: '8px', md: '12px', lg: '16px' } as const;
export const RADIUS = { control: '3px' } as const;

export const LAYOUT = {
  toolbarHeight: '30px',
  rowHeight: '26px',
  listWidth: '340px',
  /** Below this panel width the list stacks above the conversation. */
  stackBelowPx: 600,
  /** System prompts longer than this many lines start collapsed. */
  collapseAfterLines: 2,
  /** Oldest requests are dropped beyond this count. */
  maxRequests: 500,
  /** How long the copy button says "Copied". */
  copiedFeedbackMs: 2000,
  focusRingWidth: '2px',
} as const;

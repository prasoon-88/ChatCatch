/**
 * Design tokens for the Agent panel, from the approved mockups.
 * Every pair of text and background colors below passes WCAG AA (4.5:1) in its theme;
 * the lowest is muted text on a selected row in dark mode at 4.57:1.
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
    jsonKey: '#7A1FA2',
    jsonString: '#1D6B30',
    jsonNumber: '#1A5FB4',
    diffAddBg: '#E6F4EA',
    diffRemoveBg: '#FCE8E6',
    scrim: 'rgba(32, 33, 36, 0.32)',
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
    jsonKey: '#D7AEFB',
    jsonString: '#81C995',
    jsonNumber: '#8AB4F8',
    diffAddBg: '#1E3527',
    diffRemoveBg: '#3C2321',
    scrim: 'rgba(0, 0, 0, 0.5)',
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
  toolbarHeight: '32px',
  quickFilterHeight: '28px',
  statusBarHeight: '24px',
  rowHeight: '24px',
  detailWidth: '560px',
  /** Below this panel width the list stacks above the conversation. */
  stackBelowPx: 600,
  /** Bodies larger than this are parsed in a Web Worker. */
  workerParseBytes: 1_000_000,
  /** Requests kept in one session before the oldest are dropped. */
  maxRequests: 10_000,
  /** How long the copy button says "Copied". */
  copiedFeedbackMs: 2000,
  focusRingWidth: '2px',
} as const;

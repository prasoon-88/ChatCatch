/**
 * Single source of truth for every piece of brand content.
 * Nothing outside this package may hardcode these values: a test enforces it.
 */
export const BRAND = {
  name: 'PromptLens',
  tagline: 'Extract & copy AI agent context from DevTools.',
  /** Used for the Chrome Web Store and the manifest (Chrome limit: 132 characters). */
  description:
    'See what your AI agent actually sent and received, as a clean, copyable chat right inside DevTools.',
  /** Title of the tab PromptLens adds to Chrome DevTools. */
  panelTitle: 'Agent',
  /** Extension version. Bump here; the manifest is generated from it. */
  version: '0.1.0',
  links: {
    repo: 'https://github.com/prasoon-88/ChatCatch',
    issues: 'https://github.com/prasoon-88/ChatCatch/issues',
  },
  colors: {
    primary: '#6D5EF5',
    primaryStrong: '#4B3FD1',
    onPrimary: '#FFFFFF',
  },
} as const;

export type Brand = typeof BRAND;

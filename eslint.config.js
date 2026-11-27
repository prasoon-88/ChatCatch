import js from '@eslint/js';
import tseslint from 'typescript-eslint';

/**
 * Layer rule (docs/adr/0001): core is pure TypeScript. It may import constants and nothing
 * from the browser, Chrome or the UI, so it runs the same in tests, workers and any host.
 */
const coreBoundary = {
  files: ['packages/core/src/**/*.ts'],
  rules: {
    'no-restricted-imports': [
      'error',
      {
        patterns: [
          { group: ['preact', 'preact/*', '@preact/*'], message: 'core has no UI. Put rendering in packages/extension.' },
          { group: ['@promptlens/extension', '@promptlens/site', '**/extension/**', '**/site/**'], message: 'core must not depend on a host package.' },
          { group: ['chrome', '@types/chrome'], message: 'core must not use Chrome APIs. Add a CaptureSource in packages/extension.' },
        ],
      },
    ],
    'no-restricted-globals': [
      'error',
      ...['window', 'document', 'chrome', 'indexedDB', 'localStorage', 'navigator'].map((name) => ({
        name,
        message: `core runs outside the browser page. Pass ${name} in through a port from packages/extension.`,
      })),
    ],
  },
};

export default tseslint.config(
  { ignores: ['**/dist/**', '**/node_modules/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  coreBoundary,
);

/** Page locations inside the built extension, relative to its root. */
export const PAGES = {
  devtools: 'src/devtools/devtools.html',
  panel: 'src/panel/panel.html',
  popup: 'src/popup/popup.html',
  window: 'src/window/window.html',
} as const;

/** Script entry points. The background worker is an ES module; page scripts are classic scripts. */
export const SCRIPTS = {
  background: 'background.js',
} as const;

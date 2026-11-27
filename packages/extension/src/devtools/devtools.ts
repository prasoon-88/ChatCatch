import { ASSETS, BRAND } from '@promptlens/constants';
import { PAGES } from '../paths.ts';

// Adds our tab to Chrome DevTools. Network capture is wired up in milestone 1.
chrome.devtools.panels.create(BRAND.panelTitle, ASSETS.icons[32], PAGES.panel);

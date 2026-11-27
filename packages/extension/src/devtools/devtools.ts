import { ASSETS, BRAND } from '@netsift/constants';
import { PAGES } from '../paths.ts';

// Adds our tab to Chrome DevTools. It shows the background capture for the inspected tab.
chrome.devtools.panels.create(BRAND.panelTitle, ASSETS.icons[32], PAGES.panel);

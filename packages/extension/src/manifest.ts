import { ASSETS, BRAND, ICON_SIZES, UI_TEXT } from '@netsift/constants';
import { PAGES, SCRIPTS } from './paths.ts';

/** Chrome rejects manifest descriptions longer than this. */
export const MANIFEST_DESCRIPTION_LIMIT = 132;

/** Sites the extension may ask for, one at a time, when the user turns capture on. Never granted at install. */
export const OPTIONAL_HOSTS = ['http://*/*', 'https://*/*'];

/**
 * Builds manifest.json from the constants. Never edit a manifest by hand.
 *
 * Permissions are chosen so installing shows no warning: site access is optional and asked
 * per site (docs/adr/0005). `activeTab` lets the toolbar menu read the current tab's address.
 */
export function buildManifest(): chrome.runtime.ManifestV3 {
  if (BRAND.description.length > MANIFEST_DESCRIPTION_LIMIT) {
    throw new Error(
      `BRAND.description is ${BRAND.description.length} characters; Chrome allows ${MANIFEST_DESCRIPTION_LIMIT}.`,
    );
  }
  const icons = Object.fromEntries(ICON_SIZES.map((size) => [String(size), ASSETS.icons[size]]));
  return {
    manifest_version: 3,
    name: BRAND.name,
    version: BRAND.version,
    description: BRAND.description,
    homepage_url: BRAND.links.repo,
    icons,
    permissions: ['storage', 'scripting', 'webRequest', 'activeTab'],
    optional_host_permissions: OPTIONAL_HOSTS,
    background: { service_worker: SCRIPTS.background, type: 'module' },
    action: { default_popup: PAGES.popup, default_title: BRAND.name, default_icon: icons },
    commands: {
      'open-window': {
        suggested_key: { default: UI_TEXT.shortcutOpenWindow },
        description: UI_TEXT.commandOpenWindow,
      },
    },
    devtools_page: PAGES.devtools,
  };
}

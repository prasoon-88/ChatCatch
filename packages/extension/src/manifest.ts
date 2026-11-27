import { ASSETS, BRAND, ICON_SIZES } from '@promptlens/constants';
import { PAGES } from './paths.ts';

/** Chrome rejects manifest descriptions longer than this. */
export const MANIFEST_DESCRIPTION_LIMIT = 132;

/**
 * Builds manifest.json from the constants. Never edit a manifest by hand.
 * The extension asks for no permissions: DevTools pages can read network traffic on their own.
 */
export function buildManifest(): chrome.runtime.ManifestV3 {
  if (BRAND.description.length > MANIFEST_DESCRIPTION_LIMIT) {
    throw new Error(
      `BRAND.description is ${BRAND.description.length} characters; Chrome allows ${MANIFEST_DESCRIPTION_LIMIT}.`,
    );
  }
  return {
    manifest_version: 3,
    name: BRAND.name,
    version: BRAND.version,
    description: BRAND.description,
    homepage_url: BRAND.links.repo,
    devtools_page: PAGES.devtools,
    icons: Object.fromEntries(ICON_SIZES.map((size) => [String(size), ASSETS.icons[size]])),
  };
}

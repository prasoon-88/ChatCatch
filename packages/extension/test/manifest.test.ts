import { describe, expect, it } from 'vitest';
import { ASSETS, BRAND } from '@netsift/constants';
import { buildManifest, MANIFEST_DESCRIPTION_LIMIT } from '../src/manifest.ts';
import { PAGES } from '../src/paths.ts';

describe('buildManifest', () => {
  const manifest = buildManifest();

  it('takes its name, version and description from the constants', () => {
    expect(manifest.name).toBe(BRAND.name);
    expect(manifest.version).toBe(BRAND.version);
    expect(manifest.description).toBe(BRAND.description);
    expect(manifest.homepage_url).toBe(BRAND.links.repo);
  });

  it('asks for no site access at install, only per site later', () => {
    expect(manifest.manifest_version).toBe(3);
    expect(manifest.devtools_page).toBe(PAGES.devtools);
    expect(manifest.host_permissions).toBeUndefined();
    expect(manifest.optional_host_permissions).toEqual(['http://*/*', 'https://*/*']);
    // None of these show an install warning in Chrome.
    expect(manifest.permissions).toEqual(['storage', 'scripting', 'webRequest', 'activeTab']);
    expect(manifest.content_scripts).toBeUndefined();
  });

  it('opens the toolbar menu and the window shortcut', () => {
    expect(manifest.action?.default_popup).toBe(PAGES.popup);
    expect(manifest.background).toEqual({ service_worker: 'background.js', type: 'module' });
    expect(manifest.commands?.['open-window']?.suggested_key).toEqual({ default: 'Alt+Shift+N' });
  });

  it('uses the icon paths from the constants', () => {
    expect(manifest.icons).toEqual({
      '16': ASSETS.icons[16],
      '32': ASSETS.icons[32],
      '48': ASSETS.icons[48],
      '128': ASSETS.icons[128],
    });
  });

  it('keeps the description within Chrome\'s limit', () => {
    expect(BRAND.description.length).toBeLessThanOrEqual(MANIFEST_DESCRIPTION_LIMIT);
  });
});

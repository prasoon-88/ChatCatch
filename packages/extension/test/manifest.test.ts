import { describe, expect, it } from 'vitest';
import { ASSETS, BRAND } from '@promptlens/constants';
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

  it('is a Manifest V3 DevTools extension with no permissions', () => {
    expect(manifest.manifest_version).toBe(3);
    expect(manifest.devtools_page).toBe(PAGES.devtools);
    expect(manifest.permissions).toBeUndefined();
    expect(manifest.host_permissions).toBeUndefined();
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

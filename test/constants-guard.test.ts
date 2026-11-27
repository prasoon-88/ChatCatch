import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { ASSETS, BRAND, UI_TEXT } from '@promptlens/constants';

/**
 * Brand content must come from @promptlens/constants. This test fails if any of it
 * is typed out anywhere else, so a rename or copy change is always one edit.
 */
const repoRoot = fileURLToPath(new URL('..', import.meta.url));
const SCANNED_DIRS = ['packages', 'scripts'];
const SKIPPED_DIRS = new Set(['node_modules', 'dist', join('packages', 'constants')]);
const SCANNED_EXTENSIONS = /\.(ts|tsx|js|jsx|html|css|json)$/;

const forbidden: { label: string; value: string; ignoreCase: boolean }[] = [
  { label: 'brand name', value: BRAND.name, ignoreCase: false },
  { label: 'tagline', value: BRAND.tagline, ignoreCase: false },
  { label: 'description', value: BRAND.description, ignoreCase: false },
  ...Object.values(BRAND.links).map((value) => ({ label: 'link', value, ignoreCase: false })),
  // Plain black and white are too generic to count as brand content.
  ...Object.values(BRAND.colors)
    .filter((value) => !/^#(f{3}|f{6}|0{3}|0{6})$/i.test(value))
    .map((value) => ({ label: 'brand color', value, ignoreCase: true })),
  { label: 'logo path', value: ASSETS.logo, ignoreCase: false },
  ...Object.values(ASSETS.icons).map((value) => ({ label: 'icon path', value, ignoreCase: false })),
  ...Object.values(UI_TEXT)
    .filter((value): value is Extract<typeof value, string> => typeof value === 'string')
    // Single words like "Request" or "JSON" also appear in code; guard phrases of 3+ words.
    .filter((value) => value.trim().split(/\s+/).length >= 3)
    .map((value) => ({ label: 'UI text', value, ignoreCase: false })),
];

export function findHardcodedBrand(text: string): string[] {
  return forbidden
    .filter(({ value, ignoreCase }) =>
      ignoreCase ? text.toLowerCase().includes(value.toLowerCase()) : text.includes(value),
    )
    .map(({ label, value }) => `${label} "${value}"`);
}

function listFiles(dir: string): string[] {
  return readdirSync(join(repoRoot, dir), { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return SKIPPED_DIRS.has(entry.name) || SKIPPED_DIRS.has(path) ? [] : listFiles(path);
    return SCANNED_EXTENSIONS.test(entry.name) ? [path] : [];
  });
}

describe('constants guard', () => {
  it('catches brand content typed out by hand', () => {
    expect(findHardcodedBrand(`<h1>${BRAND.name}</h1>`)).toEqual([`brand name "${BRAND.name}"`]);
    expect(findHardcodedBrand(`color: ${BRAND.colors.primary.toLowerCase()};`)).toHaveLength(1);
  });

  it('finds no brand content outside the constants package', () => {
    const files = SCANNED_DIRS.flatMap(listFiles);
    expect(files.length).toBeGreaterThan(0);
    const violations = files.flatMap((file) =>
      findHardcodedBrand(readFileSync(join(repoRoot, file), 'utf8')).map(
        (hit) => `${relative(repoRoot, join(repoRoot, file))}: ${hit}`,
      ),
    );
    expect(violations).toEqual([]);
  });
});

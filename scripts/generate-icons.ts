/**
 * Draws the brand logo (SVG) and extension icons (PNG) from the constants.
 * Run with `npm run icons` after changing brand colors. Output goes to assets/.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { crc32, deflateSync } from 'node:zlib';
import { ASSETS, BRAND, ICON_SIZES } from '../packages/constants/src/index.ts';

const assetsDir = fileURLToPath(new URL('../assets/', import.meta.url));

// Geometry on a unit square: rounded tile, lens ring, handle.
const TILE_RADIUS = 0.22;
const LENS = { cx: 0.44, cy: 0.44, outer: 0.25, inner: 0.165 };
const HANDLE = { x1: 0.62, y1: 0.62, x2: 0.79, y2: 0.79, width: 0.11 };

type Rgb = [number, number, number];
const hexToRgb = (hex: string): Rgb => {
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
};

function insideTile(x: number, y: number): boolean {
  const r = TILE_RADIUS;
  const dx = Math.max(r - x, 0, x - (1 - r));
  const dy = Math.max(r - y, 0, y - (1 - r));
  return dx * dx + dy * dy <= r * r;
}

function onMark(x: number, y: number): boolean {
  const d = Math.hypot(x - LENS.cx, y - LENS.cy);
  if (d <= LENS.outer && d >= LENS.inner) return true;
  const { x1, y1, x2, y2, width } = HANDLE;
  const t = Math.min(1, Math.max(0, ((x - x1) * (x2 - x1) + (y - y1) * (y2 - y1)) / ((x2 - x1) ** 2 + (y2 - y1) ** 2)));
  return Math.hypot(x - (x1 + t * (x2 - x1)), y - (y1 + t * (y2 - y1))) <= width / 2;
}

function drawIcon(size: number): Buffer {
  const tile = hexToRgb(BRAND.colors.primary);
  const mark = hexToRgb(BRAND.colors.onPrimary);
  const samples = 4;
  const rows: Buffer[] = [];
  for (let py = 0; py < size; py++) {
    const row = Buffer.alloc(1 + size * 4); // filter byte 0, then RGBA
    for (let px = 0; px < size; px++) {
      let coverage = 0;
      let markHits = 0;
      for (let sy = 0; sy < samples; sy++) {
        for (let sx = 0; sx < samples; sx++) {
          const x = (px + (sx + 0.5) / samples) / size;
          const y = (py + (sy + 0.5) / samples) / size;
          if (!insideTile(x, y)) continue;
          coverage++;
          if (onMark(x, y)) markHits++;
        }
      }
      const blend = coverage ? markHits / coverage : 0;
      const o = 1 + px * 4;
      for (let c = 0; c < 3; c++) {
        row[o + c] = Math.round(tile[c]! * (1 - blend) + mark[c]! * blend);
      }
      row[o + 3] = Math.round((coverage / samples ** 2) * 255);
    }
    rows.push(row);
  }
  return encodePng(size, size, Buffer.concat(rows));
}

function chunk(type: string, data: Buffer): Buffer {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

function encodePng(width: number, height: number, raw: Buffer): Buffer {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8; // bit depth
  header[9] = 6; // RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function drawLogoSvg(): string {
  const s = 100;
  const { cx, cy, outer, inner } = LENS;
  const ring = ((outer + inner) / 2) * s;
  const { x1, y1, x2, y2, width } = HANDLE;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${s} ${s}" role="img" aria-label="${BRAND.name}">
  <rect width="${s}" height="${s}" rx="${TILE_RADIUS * s}" fill="${BRAND.colors.primary}"/>
  <circle cx="${cx * s}" cy="${cy * s}" r="${ring}" fill="none" stroke="${BRAND.colors.onPrimary}" stroke-width="${(outer - inner) * s}"/>
  <line x1="${x1 * s}" y1="${y1 * s}" x2="${x2 * s}" y2="${y2 * s}" stroke="${BRAND.colors.onPrimary}" stroke-width="${width * s}" stroke-linecap="round"/>
</svg>
`;
}

function write(relativePath: string, content: Buffer | string): void {
  const path = join(assetsDir, relativePath);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
  console.log(`wrote assets/${relativePath}`);
}

write(ASSETS.logo, drawLogoSvg());
for (const size of ICON_SIZES) {
  write(ASSETS.icons[size], drawIcon(size));
}

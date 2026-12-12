import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { deflateSync } from 'node:zlib';
import { TRANSPARENT, validate, type Palette, type SpriteSet } from '../src/web/sprites/format';

/**
 * Renders every sprite set in src/web/sprites/*.ts (except format/palette) to a
 * PNG contact sheet in assets-preview/, at 4x, every frame side by side, on a
 * checkerboard. Prints validation problems. Usage: npx tsx scripts/render-sprites.ts [only-file]
 */

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const spriteDir = join(root, 'src', 'web', 'sprites');
const outDir = join(root, 'assets-preview');
const SCALE = 4;
const GAP = 4;

const hex = (c: string): [number, number, number, number] => {
  const m = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(c);
  if (!m) return [255, 0, 255, 255];
  const n = parseInt(m[1]!, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, m[2] ? parseInt(m[2], 16) : 255];
};

function crc32(buf: Buffer): number {
  let c = ~0;
  for (const b of buf) {
    c ^= b;
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}

function png(w: number, h: number, rgba: Uint8Array): Buffer {
  const chunk = (type: string, data: Buffer): Buffer => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(td));
    return Buffer.concat([len, td, crc]);
  };
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    Buffer.from(rgba.buffer, y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

function sheet(set: SpriteSet, palette: Palette): Buffer {
  const rows = set.sprites.map((s) => ({ s, w: s.frames[0]?.[0]?.length ?? 0, h: s.frames[0]?.length ?? 0 }));
  const width = Math.max(64, ...rows.map((r) => (r.w * SCALE + GAP) * r.s.frames.length + GAP));
  const height = rows.reduce((n, r) => n + r.h * SCALE + GAP * 3, GAP);
  const px = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const v = ((x >> 3) + (y >> 3)) % 2 === 0 ? 58 : 46;
      px.set([v, v, v + 8, 255], (y * width + x) * 4);
    }
  let oy = GAP;
  for (const { s, w, h } of rows) {
    s.frames.forEach((frame, fi) => {
      const ox = GAP + fi * (w * SCALE + GAP);
      frame.forEach((row, ry) => {
        [...row].forEach((ch, rx) => {
          if (ch === TRANSPARENT) return;
          const [r, g, b, a] = hex(palette[ch] ?? '#ff00ff');
          for (let dy = 0; dy < SCALE; dy++)
            for (let dx = 0; dx < SCALE; dx++) {
              const i = ((oy + ry * SCALE + dy) * width + ox + rx * SCALE + dx) * 4;
              const alpha = a / 255;
              px[i] = Math.round(r * alpha + px[i]! * (1 - alpha));
              px[i + 1] = Math.round(g * alpha + px[i + 1]! * (1 - alpha));
              px[i + 2] = Math.round(b * alpha + px[i + 2]! * (1 - alpha));
            }
        });
      });
      const [ax, ay] = s.anchor;
      const i = ((oy + Math.min(h * SCALE - 1, ay * SCALE)) * width + ox + Math.min(w * SCALE - 1, ax * SCALE)) * 4;
      px.set([255, 0, 0, 255], i);
    });
    oy += h * SCALE + GAP * 3;
  }
  return png(width, height, px);
}

const only = process.argv[2];
const { PALETTE } = (await import(pathToFileURL(join(spriteDir, 'palette.ts')).href)) as { PALETTE: Palette };
mkdirSync(outDir, { recursive: true });
let failures = 0;
const SKIP = ['format.ts', 'palette.ts', 'index.ts', 'furni-palette.ts'];
const topLevel = readdirSync(spriteDir).filter((f) => f.endsWith('.ts') && !SKIP.includes(f));
/** Sub-libraries (sprites/people/): helper modules without a SpriteSet are skipped quietly. */
const nested = readdirSync(join(spriteDir, 'people')).filter((f) => f.endsWith('.ts') && !SKIP.includes(f)).map((f) => `people/${f}`);
for (const file of [...topLevel, ...nested]) {
  if (only && !file.includes(only)) continue;
  const mod = (await import(pathToFileURL(join(spriteDir, file)).href)) as Record<string, unknown>;
  const set = Object.values(mod).find((v): v is SpriteSet => typeof v === 'object' && v !== null && 'sprites' in v && 'title' in v);
  if (!set && file.includes('/')) continue;
  if (!set) {
    process.stdout.write(`${file}: no exported SpriteSet\n`);
    failures++;
    continue;
  }
  const palette = set.palette ?? PALETTE;
  const problems = validate(set, palette);
  const out = join(outDir, file.replace('/', '-').replace(/\.ts$/, '.png'));
  writeFileSync(out, sheet(set, palette));
  process.stdout.write(`${file}: ${set.sprites.length} sprites -> ${out}${problems.length ? `\n  PROBLEMS:\n  ${problems.join('\n  ')}` : ' (valid)'}\n`);
  if (problems.length) failures++;
}
process.exit(failures ? 1 : 0);

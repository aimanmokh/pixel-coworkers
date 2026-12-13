/**
 * Assembles the store hero GIF from capture-hero.ts frames: picks the window around the hire,
 * resamples it to a steady frame rate, dissolves the tail into the first frame so it loops, then
 * quantises every frame to one shared 255-colour palette (median cut, no dithering, so the pixel
 * art stays crisp) and stores only the pixels that changed (the rest transparent).
 *   tsx scripts/make-hero-gif.ts <frames dir> <out.gif> [fps=10] [seconds=13] [lead=0.6] [crop=x,y,w,h]
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { readPng } from './png-read';
import { Img, lzw, png } from './sheet-lib';

type State = [number, string, boolean];
const FADE_FRAMES = Number(process.env.HERO_FADE ?? 5);
const TRANSPARENT = 255;

/** App time of the hire: the first frame with the lead's whole team at work. */
function hireTime(states: readonly State[]): number {
  const hire = states.find(([, team]) => /14 at work/.test(team));
  if (!hire) throw new Error('no hire in the capture');
  return hire[0];
}

function crop(img: Img, [x, y, w, h]: readonly number[]): Img {
  const out = new Img(w!, h!);
  for (let j = 0; j < h!; j++) out.px.set(img.px.subarray(((y! + j) * img.w + x!) * 4, ((y! + j) * img.w + x! + w!) * 4), j * w! * 4);
  return out;
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/** An ordered dissolve from `a` to `b` (k of the way): every pixel is one or the other, so no new colours. */
function dissolve(a: Img, b: Img, k: number): Img {
  const out = new Img(a.w, a.h);
  out.px.set(a.px);
  for (let y = 0; y < a.h; y++)
    for (let x = 0; x < a.w; x++) {
      if ((BAYER[(y % 4) * 4 + (x % 4)]! + 0.5) / 16 >= k) continue;
      const i = (y * a.w + x) * 4;
      out.px.set(b.px.subarray(i, i + 4), i);
    }
  return out;
}

/** Median cut over sampled pixels: up to `n` representative colours. */
function medianCut(samples: number[], n: number): number[] {
  type Box = number[];
  const ch = (c: number, k: number): number => (c >> (16 - 8 * k)) & 255;
  const range = (b: Box): [number, number] => {
    let best: [number, number] = [0, -1];
    for (let k = 0; k < 3; k++) {
      let lo = 255;
      let hi = 0;
      for (const c of b) [lo, hi] = [Math.min(lo, ch(c, k)), Math.max(hi, ch(c, k))];
      if (hi - lo > best[1]) best = [k, hi - lo];
    }
    return best;
  };
  const boxes: Box[] = [samples];
  while (boxes.length < n) {
    let pick = -1;
    let score = 0;
    boxes.forEach((b, i) => {
      const s = range(b)[1] * Math.sqrt(b.length);
      if (b.length > 1 && s > score) [pick, score] = [i, s];
    });
    if (pick < 0) break;
    const box = boxes[pick]!;
    const [k] = range(box);
    box.sort((p, q) => ch(p, k) - ch(q, k));
    boxes.splice(pick, 1, box.slice(0, box.length >> 1), box.slice(box.length >> 1));
  }
  return boxes.map((b) => {
    const s = [0, 0, 0];
    for (const c of b) for (let k = 0; k < 3; k++) s[k]! += ch(c, k);
    return (Math.round(s[0]! / b.length) << 16) | (Math.round(s[1]! / b.length) << 8) | Math.round(s[2]! / b.length);
  });
}

function quantiser(palette: readonly number[]): (rgb: number) => number {
  const cache = new Map<number, number>();
  return (c) => {
    const hit = cache.get(c);
    if (hit !== undefined) return hit;
    let best = 0;
    let bd = Infinity;
    palette.forEach((p, i) => {
      const d = 2 * ((p >> 16) - (c >> 16)) ** 2 + 4 * (((p >> 8) & 255) - ((c >> 8) & 255)) ** 2 + 3 * ((p & 255) - (c & 255)) ** 2;
      if (d < bd) [bd, best] = [d, i];
    });
    cache.set(c, best);
    return best;
  };
}

const rgbAt = (img: Img, i: number): number => (img.px[i * 4]! << 16) | (img.px[i * 4 + 1]! << 8) | img.px[i * 4 + 2]!;

/** Colours within this weighted RGB distance read as the same under the time-lapse. */
const TOLERANCE = Number(process.env.HERO_TOLERANCE ?? 120);
function close(a: number, b: number): boolean {
  if (a === b) return true;
  const d = 2 * ((a >> 16) - (b >> 16)) ** 2 + 4 * (((a >> 8) & 255) - ((b >> 8) & 255)) ** 2 + 3 * ((a & 255) - (b & 255)) ** 2;
  return d <= TOLERANCE;
}

/** What the GIF shows at a frame, for checking the output (HERO_DUMP=<dir>). */
function render(idx: Uint8Array, palette: readonly number[], w: number, h: number): Img {
  const img = new Img(w, h);
  idx.forEach((v, i) => img.px.set([(palette[v]! >> 16) & 255, (palette[v]! >> 8) & 255, palette[v]! & 255, 255], i * 4));
  return img;
}

function encode(frames: readonly Img[], fps: number): Buffer {
  const { w, h } = frames[0]!;
  const samples: number[] = [];
  frames.forEach((f, n) => {
    if (n % 3 === 0) for (let i = n % 5; i < w * h; i += 5) samples.push(rgbAt(f, i));
  });
  const palette = medianCut(samples, 255);
  const toIndex = quantiser(palette);
  const delay = Math.round(100 / fps);
  const parts: Buffer[] = [];
  const u16 = (n: number): number[] => [n & 255, (n >> 8) & 255];
  const head = [...Buffer.from('GIF89a'), ...u16(w), ...u16(h), 0xf7, 0, 0];
  for (let i = 0; i < 256; i++) {
    const c = palette[i] ?? 0;
    head.push((c >> 16) & 255, (c >> 8) & 255, c & 255);
  }
  head.push(0x21, 0xff, 11, ...Buffer.from('NETSCAPE2.0'), 3, 1, 0, 0, 0);
  parts.push(Buffer.from(head));
  let shown: Uint8Array | null = null;
  const dump = process.env.HERO_DUMP;
  for (const [n, f] of frames.entries()) {
    const idx = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) idx[i] = toIndex(rgbAt(f, i));
    // a pixel whose colour barely moved keeps the shown one: the slow light change costs little
    const prev = shown;
    const out = prev ? idx.map((v, i) => (close(palette[v]!, palette[prev[i]!]!) ? TRANSPARENT : v)) : idx;
    if (prev) idx.forEach((v, i) => out[i] === TRANSPARENT && (idx[i] = prev[i]!));
    shown = idx;
    if (dump && n % 16 === 0) writeFileSync(join(dump, `q${String(n).padStart(3, '0')}.png`), png(render(idx, palette, w, h)));
    const data = lzw(out);
    const block: number[] = [0x21, 0xf9, 4, 0b00000101, ...u16(delay), TRANSPARENT, 0, 0x2c, 0, 0, 0, 0, ...u16(w), ...u16(h), 0, 8];
    for (let i = 0; i < data.length; i += 255) block.push(Math.min(255, data.length - i), ...data.slice(i, i + 255));
    block.push(0);
    parts.push(Buffer.from(block));
  }
  parts.push(Buffer.from([0x3b]));
  return Buffer.concat(parts);
}

function main(): void {
  const [dir, out, fpsArg = '10', secondsArg = '13', leadArg = '0.6', cropArg] = process.argv.slice(2);
  if (!dir || !out) throw new Error('usage: make-hero-gif.ts <frames dir> <out.gif> [fps] [seconds] [lead] [crop]');
  const states = JSON.parse(readFileSync(join(dir, 'frames.json'), 'utf8')) as State[];
  const fps = Number(fpsArg);
  const start = hireTime(states) - Number(leadArg);
  const count = Math.round(Number(secondsArg) * fps);
  const box = cropArg?.split(',').map(Number);
  const picks = Array.from({ length: count }, (_, n) => {
    const t = start + n / fps;
    let best = 0;
    states.forEach(([at], i) => {
      if (at <= t) best = i;
    });
    return best;
  });
  const load = (i: number): Img => {
    const img = readPng(join(dir, `f${String(i).padStart(4, '0')}.png`));
    return box ? crop(img, box) : img;
  };
  const frames = picks.map(load);
  const first = frames[0]!;
  for (let k = 1; k <= FADE_FRAMES; k++) {
    const n = count - 1 - FADE_FRAMES + k;
    frames[n] = dissolve(frames[n]!, first, k / (FADE_FRAMES + 1));
  }
  writeFileSync(out, encode(frames, fps));
  process.stdout.write(`${frames.length} frames (${new Set(picks).size} distinct) from t=${start.toFixed(2)} s\n`);
}

main();

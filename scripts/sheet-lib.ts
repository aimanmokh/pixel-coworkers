import { deflateSync } from 'node:zlib';

/**
 * Small image toolkit for the preview sheets (no dependencies): an RGBA image with alpha blending
 * and scaled blits, a PNG writer, an animated GIF writer (LZW) and a 3x5 pixel font for labels.
 */

/* ------------------------------------------------------------------ image */

export type RGBA = [number, number, number, number];
const hex = (c: string): RGBA => {
  const m = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(c);
  if (!m) return [255, 0, 255, 255];
  const n = parseInt(m[1]!, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, m[2] ? parseInt(m[2], 16) : 255];
};

export class Img {
  readonly px: Uint8Array;
  constructor(readonly w: number, readonly h: number) {
    this.px = new Uint8Array(w * h * 4);
  }
  put(x: number, y: number, c: string | RGBA): void {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const [r, g, b, a] = typeof c === 'string' ? hex(c) : c;
    const i = (y * this.w + x) * 4;
    const al = a / 255;
    const da = this.px[i + 3]! / 255;
    const oa = al + da * (1 - al);
    const mix = (s: number, d: number): number => Math.round((s * al + d * da * (1 - al)) / (oa || 1));
    this.px[i] = mix(r, this.px[i]!);
    this.px[i + 1] = mix(g, this.px[i + 1]!);
    this.px[i + 2] = mix(b, this.px[i + 2]!);
    this.px[i + 3] = Math.round(oa * 255);
  }
  /** Alpha-composite `src` scaled at (x, y). */
  blit(src: Img, x: number, y: number, scale = 1, mirror = false): void {
    for (let j = 0; j < src.h; j++)
      for (let i = 0; i < src.w; i++) {
        const k = (j * src.w + (mirror ? src.w - 1 - i : i)) * 4;
        if (src.px[k + 3] === 0) continue;
        const c: RGBA = [src.px[k]!, src.px[k + 1]!, src.px[k + 2]!, src.px[k + 3]!];
        for (let dy = 0; dy < scale; dy++) for (let dx = 0; dx < scale; dx++) this.put(x + i * scale + dx, y + j * scale + dy, c);
      }
  }
  rect(x: number, y: number, w: number, h: number, c: string): void {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.put(x + i, y + j, c);
  }
}

function crc32(buf: Buffer): number {
  let c = ~0;
  for (const b of buf) {
    c ^= b;
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}

export function png(img: Img): Buffer {
  const chunk = (type: string, data: Buffer): Buffer => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(td));
    return Buffer.concat([len, td, crc]);
  };
  const raw = Buffer.alloc((img.w * 4 + 1) * img.h);
  for (let y = 0; y < img.h; y++) Buffer.from(img.px.buffer, y * img.w * 4, img.w * 4).copy(raw, y * (img.w * 4 + 1) + 1);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(img.w, 0);
  ihdr.writeUInt32BE(img.h, 4);
  ihdr.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

/* ------------------------------------------------------------------ GIF (LZW, no deps) */

export function lzw(indices: Uint8Array, minSize = 8): number[] {
  const clear = 1 << minSize;
  const eoi = clear + 1;
  let size = minSize + 1;
  let next = eoi + 1;
  let table = new Map<number, number>();
  const out: number[] = [];
  let acc = 0;
  let bits = 0;
  const emit = (code: number): void => {
    acc |= code << bits;
    bits += size;
    while (bits >= 8) {
      out.push(acc & 255);
      acc >>>= 8;
      bits -= 8;
    }
  };
  emit(clear);
  let prefix = indices[0]!;
  for (let i = 1; i < indices.length; i++) {
    const k = indices[i]!;
    const key = (prefix << 8) | k;
    const hit = table.get(key);
    if (hit !== undefined) {
      prefix = hit;
      continue;
    }
    emit(prefix);
    if (next === 4096) {
      emit(clear);
      table = new Map();
      size = minSize + 1;
      next = eoi + 1;
    } else {
      if (next >= 1 << size) size++;
      table.set(key, next++);
    }
    prefix = k;
  }
  emit(prefix);
  emit(eoi);
  if (bits > 0) out.push(acc & 255);
  return out;
}

export function gif(frames: readonly Img[], delayCs: number): Buffer {
  const { w, h } = frames[0]!;
  const colours = new Map<number, number>();
  const list: number[] = [];
  const indexed = frames.map((f) => {
    const idx = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) {
      const c = (f.px[i * 4]! << 16) | (f.px[i * 4 + 1]! << 8) | f.px[i * 4 + 2]!;
      let k = colours.get(c);
      if (k === undefined) {
        if (list.length < 256) {
          k = list.length;
          list.push(c);
        } else {
          // nearest existing colour (the scene stays well under 256 colours; this is a safety net)
          let best = 0;
          let bd = Infinity;
          list.forEach((d, j) => {
            const dd = ((d >> 16) - (c >> 16)) ** 2 + (((d >> 8) & 255) - ((c >> 8) & 255)) ** 2 + ((d & 255) - (c & 255)) ** 2;
            if (dd < bd) [bd, best] = [dd, j];
          });
          k = best;
        }
        colours.set(c, k);
      }
      idx[i] = k;
    }
    return idx;
  });
  const parts: number[] = [];
  const u16 = (n: number): void => void parts.push(n & 255, (n >> 8) & 255);
  parts.push(...Buffer.from('GIF89a'));
  u16(w);
  u16(h);
  parts.push(0xf7, 0, 0); // global table, 256 entries
  for (let i = 0; i < 256; i++) {
    const c = list[i] ?? 0;
    parts.push((c >> 16) & 255, (c >> 8) & 255, c & 255);
  }
  parts.push(0x21, 0xff, 11, ...Buffer.from('NETSCAPE2.0'), 3, 1, 0, 0, 0); // loop forever
  for (const idx of indexed) {
    parts.push(0x21, 0xf9, 4, 0, delayCs & 255, delayCs >> 8, 0, 0);
    parts.push(0x2c);
    u16(0);
    u16(0);
    u16(w);
    u16(h);
    parts.push(0, 8);
    const data = lzw(idx);
    for (let i = 0; i < data.length; i += 255) {
      const block = data.slice(i, i + 255);
      parts.push(block.length, ...block);
    }
    parts.push(0);
  }
  parts.push(0x3b);
  return Buffer.from(parts);
}

/* ------------------------------------------------------------------ tiny 3x5 font for labels */

const GLYPHS: Record<string, string> = {
  A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111',
  F: '111100110100100', G: '011100101101011', H: '101101111101101', I: '111010010010111', J: '001001001101010',
  K: '101101110101101', L: '100100100100111', M: '101111111101101', N: '110101101101101', O: '010101101101010',
  P: '110101110100100', Q: '010101101110011', R: '110101110101101', S: '011100010001110', T: '111010010010010',
  U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101', Y: '101101010010010',
  Z: '111001010100111', '0': '111101101101111', '1': '010110010010111', '2': '110001010100111', '3': '110001010001110',
  '4': '101101111001001', '5': '111100110001110', '6': '011100111101111', '7': '111001010010010', '8': '111101111101111',
  '9': '111101111001110', '-': '000000111000000', '.': '000000000000010', ':': '000010000010000', x: '000101010101000',
  '/': '001001010100100', '(': '010100100100010', ')': '010001001001010', '+': '000010111010000', ',': '000000000010100',
  '%': '101001010100101', '=': '000111000111000', ' ': '000000000000000', "'": '010010000000000',
};

export function text(img: Img, s: string, x: number, y: number, scale = 2, c = '#2a2233'): void {
  [...s].forEach((ch, i) => {
    const g = GLYPHS[ch] ?? GLYPHS[ch.toUpperCase()] ?? GLYPHS[' ']!;
    [...g].forEach((b, k) => b === '1' && img.rect(x + (i * 4 + (k % 3)) * scale, y + Math.floor(k / 3) * scale, scale, scale, c));
  });
}


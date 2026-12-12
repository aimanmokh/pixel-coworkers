import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';
import { validate, type Sprite } from '../src/web/sprites/format';
import { CHIBI_ANCHORS, CHIBI_PROTO } from '../src/web/sprites/chibi-proto';
import { CHIBI_ANIMS, chibiName, type ChibiAnim } from '../src/web/sprites/chibi-proto/body';
import type { Build, View, XY } from '../src/web/sprites/chibi-proto/kit';
import type { ChibiFace } from '../src/web/sprites/chibi-proto/layers';
import { FURNI_LOUNGE } from '../src/web/sprites/furni-lounge';
import { FURNI_PALETTE } from '../src/web/sprites/furni-palette';
import { FURNI_WORK } from '../src/web/sprites/furni-work';
import { headAt, PEOPLE_SPRITES, PERSON_PALETTE } from '../src/web/sprites/people/index';

/**
 * Chibi prototype sheet (docs/CHIBI.md): renders docs/art/chibi-proto.png (lineup, team, builds,
 * every animation in both views, faces, scale check next to the furni desk / chair / plant at 1x
 * and 3x, an animated frame strip) and docs/art/chibi-proto.gif (the same scene, animated).
 * Usage: npx tsx scripts/chibi-sheet.ts
 */

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'docs', 'art');

/* ------------------------------------------------------------------ image */

type RGBA = [number, number, number, number];
const hex = (c: string): RGBA => {
  const m = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(c);
  if (!m) return [255, 0, 255, 255];
  const n = parseInt(m[1]!, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, m[2] ? parseInt(m[2], 16) : 255];
};

class Img {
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

function png(img: Img): Buffer {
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

function lzw(indices: Uint8Array, minSize = 8): number[] {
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

function gif(frames: readonly Img[], delayCs: number): Buffer {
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

function text(img: Img, s: string, x: number, y: number, scale = 2, c = '#2a2233'): void {
  [...s].forEach((ch, i) => {
    const g = GLYPHS[ch] ?? GLYPHS[ch.toUpperCase()] ?? GLYPHS[' ']!;
    [...g].forEach((b, k) => b === '1' && img.rect(x + (i * 4 + (k % 3)) * scale, y + Math.floor(k / 3) * scale, scale, scale, c));
  });
}

/* ------------------------------------------------------------------ looks and the composer */

type Pair = readonly [string, string];
type Top = 'tee' | 'hoodie';
type Hair = 'short' | 'long' | 'tudung' | 'none';
interface Look {
  readonly build: Build;
  readonly top: Top;
  readonly hair: Hair;
  readonly skin: Pair;
  readonly hairC: Pair;
  readonly topC: Pair;
  readonly bottom: Pair;
  readonly shoe: string;
  readonly accent?: string;
  readonly extras?: readonly ('glasses' | 'cap' | 'lanyard')[];
}

const SPRITES = new Map(CHIBI_PROTO.sprites.map((s) => [s.name, s]));

function layer(img: Img, s: Sprite, f: number, [ax, ay]: XY, colours: Record<string, string>): void {
  const frame = s.frames[f % s.frames.length]!;
  frame.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      if (ch !== '.') img.put(ax - s.anchor[0] + x, ay - s.anchor[1] + y, colours[ch] ?? PERSON_PALETTE[ch]!);
    }),
  );
}

const sprite = (name: string): Sprite => {
  const s = SPRITES.get(name);
  if (!s) throw new Error(`missing chibi sprite ${name}`);
  return s;
};

const DEFAULT_FACE: Record<ChibiAnim, ChibiFace> = { idle: 'neutral', walk: 'neutral', sit: 'neutral', 'sit-type': 'focused' };

function compose(look: Look, anim: ChibiAnim, view: View, f: number, face: ChibiFace = DEFAULT_FACE[anim], blink = false, build: Build = look.build): Img {
  const img = new Img(24, 32);
  const name = chibiName(build, anim, view);
  const a = CHIBI_ANCHORS.get(name);
  if (!a) throw new Error(`no anchors for ${name}`);
  const base: Record<string, string> = {
    S: look.skin[0], s: look.skin[1], H: look.hairC[0], h: look.hairC[1], T: look.topC[0], t: look.topC[1],
    P: look.bottom[0], p: look.bottom[1], B: look.shoe, A: look.accent ?? '#e8584f', Y: look.skin[0], Z: look.skin[1],
  };
  const bodyC = look.top === 'hoodie' ? { ...base, Y: look.topC[0], Z: look.topC[1] } : base;
  const head = a.head[f]!;
  const neck = a.neck[f]!;
  const has = (e: 'glasses' | 'cap' | 'lanyard'): boolean => look.extras?.includes(e) ?? false;
  layer(img, sprite(name), f, [12, 31], bodyC);
  layer(img, sprite(`chibi-top-${look.top}-${view}`), 0, neck, base);
  if (has('lanyard')) layer(img, sprite(`chibi-acc-lanyard-${view}`), 0, neck, base);
  if (look.hair !== 'none') layer(img, sprite(`chibi-hair-${look.hair}-${view}`), 0, head, base);
  if (has('glasses') && !(view === 'ne' && (look.hair === 'tudung' || look.hair === 'long'))) layer(img, sprite(`chibi-acc-glasses-${view}`), 0, head, base);
  const fs = sprite(`chibi-face-${blink && face !== 'happy' && face !== 'asleep' ? 'blink' : face}`);
  // ne shows no face, only the marks outside the head (the sweat drop D E)
  const marksOnly = (s: Sprite): Sprite => ({ ...s, frames: s.frames.map((fr) => fr.map((r) => r.replace(/[^DE]/g, '.'))) });
  layer(img, view === 'se' ? fs : marksOnly(fs), face === 'talking' ? f : 0, head, base);
  if (has('cap')) layer(img, sprite(`chibi-acc-cap-${view}`), 0, head, base);
  return img;
}

const SKIN = {
  fair: ['#ffdcc2', '#eab08e'],
  light: ['#f2c39b', '#d99a73'],
  tan: ['#e0a374', '#bf7f52'],
  brown: ['#c48557', '#9c6239'],
  deep: ['#9a6440', '#744528'],
  darkest: ['#6e4630', '#4e2f20'],
} as const satisfies Record<string, Pair>;

const LOOKS: readonly Look[] = [
  { build: 'average', top: 'tee', hair: 'short', skin: SKIN.tan, hairC: ['#3a2f3a', '#1f1823'], topC: ['#ffd86b', '#e0a83a'], bottom: ['#4a535f', '#30363f'], shoe: '#e8584f' },
  { build: 'slim', top: 'tee', hair: 'tudung', skin: SKIN.light, hairC: ['#d9c6ff', '#a98bea'], topC: ['#fbf6ee', '#d6c8b0'], bottom: ['#3b4566', '#2a3049'], shoe: '#5f5448', extras: ['glasses'] },
  { build: 'average', top: 'hoodie', hair: 'long', skin: SKIN.fair, hairC: ['#c8643a', '#8f4024'], topC: ['#f28bb0', '#c45a86'], bottom: ['#4a6fa5', '#34507c'], shoe: '#eef1f4' },
  { build: 'broad', top: 'tee', hair: 'short', skin: SKIN.deep, hairC: ['#d8d2ca', '#a39b92'], topC: ['#6fc25a', '#3e8a43'], bottom: ['#5f5448', '#3d342c'], shoe: '#444d59' },
  { build: 'slim', top: 'tee', hair: 'long', skin: SKIN.brown, hairC: ['#2f2530', '#171218'], topC: ['#5ea8f0', '#3a6fc0'], bottom: ['#c2b292', '#958568'], shoe: '#8a5a2e', extras: ['glasses'] },
  { build: 'average', top: 'hoodie', hair: 'tudung', skin: SKIN.tan, hairC: ['#3fb8a5', '#24806f'], topC: ['#fbf6ee', '#d6c8b0'], bottom: ['#2e3440', '#1d2129'], shoe: '#2e3440' },
  { build: 'average', top: 'hoodie', hair: 'short', skin: SKIN.light, hairC: ['#f0cf7a', '#c79a44'], topC: ['#a98bea', '#7458b8'], bottom: ['#3b4566', '#2a3049'], shoe: '#fbf6ee', accent: '#e8584f', extras: ['cap'] },
  { build: 'average', top: 'tee', hair: 'long', skin: SKIN.darkest, hairC: ['#4a2f27', '#2f1d19'], topC: ['#ff9b8a', '#e8584f'], bottom: ['#2e3440', '#1d2129'], shoe: '#f0b43c' },
  { build: 'broad', top: 'hoodie', hair: 'short', skin: SKIN.darkest, hairC: ['#2f2530', '#171218'], topC: ['#a3aebb', '#6f7b89'], bottom: ['#4a6fa5', '#34507c'], shoe: '#e8584f', extras: ['glasses'] },
  { build: 'slim', top: 'tee', hair: 'tudung', skin: SKIN.deep, hairC: ['#f0b43c', '#c2862a'], topC: ['#3a6fc0', '#2a4f94'], bottom: ['#c2b292', '#958568'], shoe: '#5f5448' },
];

/** Team teal: lead in the team colour, hires in the lighter step, everybody with a teal lanyard. */
const TEAL = { strong: ['#3fb8a5', '#24806f'] as Pair, light: ['#8fe3d2', '#3fb8a5'] as Pair, accent: '#24806f' };
const TEAM: readonly (readonly [string, Look])[] = [
  ['LEAD', { build: 'average', top: 'hoodie', hair: 'short', skin: SKIN.brown, hairC: ['#7a4a2c', '#55321d'], topC: TEAL.strong, bottom: ['#2e3440', '#1d2129'], shoe: '#2e3440', accent: TEAL.accent, extras: ['lanyard'] }],
  ['EXPLORE', { build: 'slim', top: 'tee', hair: 'long', skin: SKIN.fair, hairC: ['#f0cf7a', '#c79a44'], topC: TEAL.light, bottom: ['#4a6fa5', '#34507c'], shoe: '#e8584f', accent: TEAL.accent, extras: ['lanyard', 'cap'] }],
  ['REVIEWER', { build: 'average', top: 'tee', hair: 'tudung', skin: SKIN.tan, hairC: ['#ffc4d6', '#f28bb0'], topC: TEAL.light, bottom: ['#3b4566', '#2a3049'], shoe: '#5f5448', accent: TEAL.accent, extras: ['lanyard', 'glasses'] }],
  ['GENERAL', { build: 'broad', top: 'tee', hair: 'short', skin: SKIN.deep, hairC: ['#2f2530', '#171218'], topC: TEAL.light, bottom: ['#5f5448', '#3d342c'], shoe: '#eef1f4', accent: TEAL.accent, extras: ['lanyard'] }],
];

/* ------------------------------------------------------------------ furniture and the reference person */

const furni = (name: string): Sprite => {
  const s = [...FURNI_WORK.sprites, ...FURNI_LOUNGE.sprites].find((x) => x.name === name);
  if (!s) throw new Error(`missing furni ${name}`);
  return s;
};

function drawFurni(img: Img, name: string, frame: number, [x, y]: XY): void {
  const s = furni(name);
  s.frames[frame]!.forEach((row, j) => [...row].forEach((ch, i) => ch !== '.' && img.put(x - s.anchor[0] + i, y - s.anchor[1] + j, FURNI_PALETTE[ch]!)));
}

/** Today's production person (average idle se + short crop) for the size comparison. */
function currentPerson(): Img {
  const img = new Img(24, 40);
  const body = PEOPLE_SPRITES.get('person-average-idle-se')!;
  const hair = PEOPLE_SPRITES.get('person-hair-short-se')!;
  const col: Record<string, string> = { ...PERSON_PALETTE, Y: PERSON_PALETTE.S!, Z: PERSON_PALETTE.s! };
  body.frames[0]!.forEach((row, j) => [...row].forEach((ch, i) => ch !== '.' && img.put(i, j, col[ch]!)));
  const [hx, hy] = headAt('person-average-idle-se', 0);
  hair.frames[0]!.forEach((row, j) => [...row].forEach((ch, i) => ch !== '.' && img.put(hx - 2 + i, hy - 3 + j, col[ch]!)));
  return img;
}

/* ------------------------------------------------------------------ floor + scene */

const BG = '#e9dfcc';
const FLOOR_A = '#e2ae6c';
const FLOOR_B = '#d9a462';

/** Iso floor tiles (32x16 diamonds) with the north corner of tile (0, 0) at origin. */
function floor(img: Img, [ox, oy]: XY, gw: number, gh: number): void {
  for (let gx = 0; gx < gw; gx++)
    for (let gy = 0; gy < gh; gy++) {
      const nx = ox + (gx - gy) * 16;
      const ny = oy + (gx + gy) * 8;
      for (let j = 0; j < 16; j++) {
        const half = j < 8 ? j * 2 + 1 : (15 - j) * 2 + 1;
        for (let i = -half; i < half; i++) img.put(nx + i, ny + j, (gx + gy) % 2 ? FLOOR_A : FLOOR_B);
      }
    }
}

const tile = ([ox, oy]: XY, gx: number, gy: number): XY => [ox + (gx - gy) * 16, oy + (gx + gy) * 8];
const centre = (o: XY, gx: number, gy: number): XY => {
  const [x, y] = tile(o, gx, gy);
  return [x, y + 8];
};

/**
 * Seated chibis are shorter than the chair back, so the runtime lifts them onto the cushion: the
 * sprite anchor goes this far from the chair tile's centre (desk chair, back view).
 */
const SEAT_OFFSET: XY = [3, -8];

function scene(tick: number, reference = false): Img {
  // 24 ticks per second; idle 4 fps, walk 12 fps, type 8 fps, sit 2 fps
  const img = new Img(208, 104);
  img.rect(0, 0, img.w, img.h, BG);
  const o: XY = [96, 18];
  floor(img, o, 5, 5);
  const fr = (anim: ChibiAnim, phase = 0): number => (Math.floor((tick * CHIBI_ANIMS[anim].fps) / 24) + phase) % CHIBI_ANIMS[anim].frames;
  const person = (src: Img, [x, y]: XY, mirror = false) => (): void => img.blit(src, x - (mirror ? 11 : 12), y - 31, 1, mirror);
  const thing = (name: string, frame: number, gx: number, gy: number) => (): void => drawFurni(img, name, frame, tile(o, gx, gy));
  const blinkAt = (offset: number): boolean => (tick + offset) % 72 > 68;
  // the walker goes down-right (se) along +x, 3 tiles in 4 s
  const walked = ((tick % 96) / 96) * 3;
  const [wx, wy] = centre(o, 0, 2);
  const [c1x, c1y] = centre(o, 2, 1);
  const [c2x, c2y] = centre(o, 2, 4);
  // painter's order by depth (gx + gy), like the game: furniture + 0.9, back chairs + 0.6, front chairs + 0.2
  const items: (readonly [number, () => void])[] = [
    [1.9, thing('iso-plant', 0, 0, 1)],
    [2.5, thing('iso-desk', 2, 1, 0)], // the 3x1 desk is wholly behind row gy = 1
    [3, person(compose(TEAM[0]![1], 'sit-type', 'ne', fr('sit-type')), [c1x + SEAT_OFFSET[0], c1y + SEAT_OFFSET[1]])],
    [3.6, thing('iso-chair', 0, 2, 1)],
    [3, person(compose(LOOKS[1]!, 'idle', 'se', fr('idle'), 'happy'), centre(o, 0, 3))],
    [6, person(compose(LOOKS[2]!, 'idle', 'se', fr('idle', 2), 'neutral', blinkAt(0)), centre(o, 4, 2), true)],
    // a sitter facing +y (sw = mirrored se) on a chair seen from the front
    [6.2, thing('iso-chair', 1, 2, 4)],
    [6.3, person(compose(LOOKS[7]!, 'sit', 'se', fr('sit'), 'neutral', blinkAt(30)), [c2x - SEAT_OFFSET[0], c2y + SEAT_OFFSET[1]], true)],
    ...(reference ? [[7, () => img.blit(currentPerson(), centre(o, 4, 3)[0] - 12, centre(o, 4, 3)[1] - 39)] as const] : []),
    [2 + walked, person(compose(LOOKS[6]!, 'walk', 'se', fr('walk')), [Math.round(wx + walked * 16), Math.round(wy + walked * 8)])],
  ];
  [...items].sort((p, q) => p[0] - q[0]).forEach(([, draw]) => draw());
  return img;
}

/* ------------------------------------------------------------------ sheet */

function sheet(): Img {
  const W = 1180;
  const img = new Img(W, 2150);
  img.rect(0, 0, W, img.h, BG);
  let y = 12;
  const title = (s: string): void => {
    text(img, s, 12, y, 3);
    y += 26;
  };
  title('BULLPEN CHIBI PEOPLE - PROTOTYPE FOR APPROVAL');
  text(img, '24X32 FRAME, ANCHOR (12,31) = FLOOR BETWEEN THE FEET. HEAD 14X12, 28 PX TALL WITH HAIR (ABOUT 2.2 HEADS). ORIGINAL ART.', 12, y, 2, '#5a4a63');
  y += 24;

  // 1. lineup
  title('1. TEN LOOKS (IDLE SE + NE, 4X) AND AT 1X');
  LOOKS.forEach((look, i) => {
    img.blit(compose(look, 'idle', 'se', 0, i % 3 === 1 ? 'happy' : 'neutral'), 12 + i * 112, y, 4);
  });
  y += 132;
  LOOKS.forEach((look, i) => img.blit(compose(look, 'idle', 'ne', 0), 12 + i * 112, y, 2));
  LOOKS.forEach((look, i) => img.blit(compose(look, 'idle', 'se', 0), 70 + i * 112, y + 30, 1));
  y += 76;

  // 2. team
  title('2. A TEAM: LEAD + 3 HIRES (TEAL), LANYARDS IN THE TEAM COLOUR, TYPE CUES');
  TEAM.forEach(([label, look], i) => {
    img.blit(compose(look, 'idle', 'se', 0, i === 0 ? 'happy' : 'neutral'), 12 + i * 150, y, 4);
    img.blit(compose(look, 'idle', 'ne', 0), 112 + i * 150, y + 64, 2);
    text(img, label, 12 + i * 150, y + 132, 2);
  });
  // the same team at 1x, side by side
  TEAM.forEach(([, look], i) => img.blit(compose(look, 'idle', 'se', 0), 640 + i * 22, y + 90, 1));
  TEAM.forEach(([, look], i) => img.blit(compose(look, 'idle', 'se', 0), 760 + i * 44, y + 40, 2));
  y += 152;

  // 3. builds
  title('3. BUILDS: SLIM / AVERAGE / BROAD (SAME HEAD, IDLE 4F)');
  (['slim', 'average', 'broad'] as const).forEach((b, i) =>
    (['se', 'ne'] as const).forEach((v, vi) =>
      [0, 1, 2, 3].forEach((f) => img.blit(compose({ ...LOOKS[0]!, build: b }, 'idle', v, f), 12 + i * 380 + (vi * 4 + f) * 44, y, 2)),
    ),
  );
  y += 80;

  // 4. animation strips
  title('4. ANIMATIONS, AVERAGE BUILD, SE AND NE (4X). FPS: IDLE 4, WALK 12, SIT 2, SIT-TYPE 8');
  const strips: readonly ChibiAnim[] = ['idle', 'walk', 'sit', 'sit-type'];
  for (const anim of strips) {
    text(img, `${anim.toUpperCase()} ${CHIBI_ANIMS[anim].frames}F`, 12, y + 4, 2);
    (['se', 'ne'] as const).forEach((v, vi) => {
      for (let f = 0; f < CHIBI_ANIMS[anim].frames; f++) {
        const look = anim === 'walk' ? LOOKS[6]! : anim === 'sit-type' ? TEAM[0]![1] : LOOKS[0]!;
        img.blit(compose(look, anim, v, f), 130 + (vi * 8 + f) * 64 + (vi ? 24 : 0) - (anim === 'walk' ? 0 : vi * (8 - CHIBI_ANIMS[anim].frames) * 64), y, 2);
      }
    });
    y += 72;
  }
  // big walk (5x) so the squash and the feet read
  text(img, 'WALK SE AT 5X: CONTACT, SQUASH, PASS, UP (X2)', 12, y, 2);
  y += 16;
  for (let f = 0; f < 8; f++) img.blit(compose(LOOKS[6]!, 'walk', 'se', f), 12 + f * 130, y, 5);
  y += 170;

  // 5. faces
  title('5. FACES AT CHIBI SCALE (6X AND 1X). IN GAME THEY STAY CODE-DRAWN PIXEL TABLES');
  const faces: readonly (readonly [string, ChibiFace, number, boolean])[] = [
    ['NEUTRAL', 'neutral', 0, false], ['BLINK', 'neutral', 0, true], ['HAPPY', 'happy', 0, false], ['WORRIED', 'worried', 0, false],
    ['FOCUSED', 'focused', 0, false], ['ASLEEP', 'asleep', 0, false], ['TALK 1', 'talking', 0, false], ['TALK 2', 'talking', 1, false],
  ];
  faces.forEach(([label, face, f, blink], i) => {
    const look = i % 2 ? LOOKS[5]! : LOOKS[0]!;
    const full = compose(look, 'idle', 'se', 0, face, blink);
    if (face === 'talking' && f === 1) full.blit(compose(look, 'idle', 'se', 1, face), 0, 0); // talking frame 2 (body frame 1)
    const [hx, hy] = CHIBI_ANCHORS.get(chibiName(look.build, 'idle', 'se'))!.head[face === 'talking' ? f : 0]!;
    const crop = new Img(18, 18);
    crop.blit(full, 2 - hx, 3 - hy);
    img.blit(crop, 12 + i * 142, y, 6);
    text(img, label, 12 + i * 142, y + 112, 2);
    img.blit(full, 12 + i * 142 + 110, y + 76, 1);
  });
  y += 136;
  img.blit(compose(LOOKS[5]!, 'idle', 'ne', 0, 'worried'), 12, y, 3);
  text(img, 'NE: ONLY THE SWEAT DROP SHOWS (NO FACE FROM BEHIND)', 96, y + 40, 2);
  y += 104;

  // 6. scale check
  title('6. SCALE CHECK WITH FURNI DESK, CHAIR, PLANT (1X LEFT, 3X RIGHT); BLUE = TODAY\'S 34 PX PERSON');
  const s1 = scene(0, true);
  img.blit(s1, 12, y, 1);
  img.blit(s1, 240, y, 3);
  y += 372;

  // 7. animated strip
  title('7. ANIMATED PREVIEW (ALSO DOCS/ART/CHIBI-PROTO.GIF), 8 FRAMES AT 2X, 1/12 S APART');
  for (let k = 0; k < 8; k++) {
    const s = scene(k * 2);
    const crop = new Img(140, 92);
    crop.blit(s, -24, -8);
    img.blit(crop, 12 + (k % 4) * 290, y + Math.floor(k / 4) * 190, 2);
  }
  y += 380;
  if (y > img.h) throw new Error(`sheet too short: ${y}`);
  return img;
}

/* ------------------------------------------------------------------ main */

const problems = validate(CHIBI_PROTO, CHIBI_PROTO.palette!);
if (problems.length) {
  process.stdout.write(`PROBLEMS:\n  ${problems.join('\n  ')}\n`);
  process.exit(1);
}
if (process.argv[2] === 'crop') {
  // debug: a region of the sheet at 1:1 so details can be inspected
  const full = sheet();
  const [x0, y0, w, h] = process.argv.slice(3, 7).map(Number) as [number, number, number, number];
  const c = new Img(w, h);
  c.blit(full, -x0, -y0);
  writeFileSync(join(root, 'assets-preview', 'chibi-crop.png'), png(c));
  process.exit(0);
}
if (process.argv[2] === 'zoom') {
  // debug view for iterating on the art: the scene at 4x and two looks at 8x
  const z = new Img(1300, 760);
  z.rect(0, 0, z.w, z.h, BG);
  z.blit(scene(Number(process.argv[3] ?? 0)), 0, 0, 4);
  [0, 1, 2, 3].forEach((f) => z.blit(compose(TEAM[0]![1], 'sit-type', 'se', f), 20 + f * 160, 480, 6));
  [0, 1, 2, 3].forEach((f) => z.blit(compose(LOOKS[2]!, 'idle', 'se', f), 680 + f * 150, 480, 6));
  [LOOKS[6]!, LOOKS[1]!].forEach((l, i) => (['se', 'ne'] as const).forEach((v, vi) => z.blit(compose(l, 'idle', v, 0), 850 + vi * 200, i * 240, 7)));
  mkdirSync(join(root, 'assets-preview'), { recursive: true });
  writeFileSync(join(root, 'assets-preview', 'chibi-zoom.png'), png(z));
  process.exit(0);
}
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'chibi-proto.png'), png(sheet()));
const frames = Array.from({ length: 96 }, (_, t) => {
  const s = scene(t);
  const big = new Img(s.w * 2, s.h * 2);
  big.blit(s, 0, 0, 2);
  return big;
});
writeFileSync(join(outDir, 'chibi-proto.gif'), gif(frames, 4));
process.stdout.write(`chibi sheet -> ${join(outDir, 'chibi-proto.png')}\nchibi gif -> ${join(outDir, 'chibi-proto.gif')} (${frames.length} frames)\n`);

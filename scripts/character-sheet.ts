import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';
import { CHAR_PROTO, CHAR_PROTO_PALETTE } from '../src/web/sprites/char-proto';
import type { Sprite } from '../src/web/sprites/format';
import { FURNI_PALETTE } from '../src/web/sprites/furni-palette';
import { FURNI_LOUNGE } from '../src/web/sprites/furni-lounge';
import { FURNI_WORK } from '../src/web/sprites/furni-work';

/**
 * Character design sheet (roadmap M2): composes the char-proto layers with recolours into a
 * lineup, roles, expressions and a furni-scale scene. Writes docs/art/characters.png.
 * Usage: npx tsx scripts/character-sheet.ts [zoom.png]  (optional: also write the lineup at 6x for close review)
 */

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(root, 'docs', 'art', 'characters.png');

/* ------------------------------------------------------------------ image + png */

type RGBA = [number, number, number, number];

class Img {
  readonly px: Uint8Array;
  constructor(
    readonly w: number,
    readonly h: number,
  ) {
    this.px = new Uint8Array(w * h * 4);
  }
  get(x: number, y: number): RGBA {
    const i = (y * this.w + x) * 4;
    return [this.px[i]!, this.px[i + 1]!, this.px[i + 2]!, this.px[i + 3]!];
  }
  /** Alpha-blend one pixel. */
  put(x: number, y: number, [r, g, b, a]: RGBA): void {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h || a === 0) return;
    const i = (y * this.w + x) * 4;
    const da = this.px[i + 3]! / 255;
    const sa = a / 255;
    const oa = sa + da * (1 - sa);
    const mix = (s: number, d: number): number => Math.round((s * sa + d * da * (1 - sa)) / oa);
    this.px[i] = mix(r, this.px[i]!);
    this.px[i + 1] = mix(g, this.px[i + 1]!);
    this.px[i + 2] = mix(b, this.px[i + 2]!);
    this.px[i + 3] = Math.round(oa * 255);
  }
  fill(x: number, y: number, w: number, h: number, c: RGBA): void {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.put(x + i, y + j, c);
  }
  /** Draw another image at (x, y), scaled by an integer factor. */
  blit(src: Img, x: number, y: number, scale = 1): void {
    for (let j = 0; j < src.h; j++)
      for (let i = 0; i < src.w; i++) {
        const c = src.get(i, j);
        if (c[3] === 0) continue;
        for (let dy = 0; dy < scale; dy++) for (let dx = 0; dx < scale; dx++) this.put(x + i * scale + dx, y + j * scale + dy, c);
      }
  }
  /** A copy with rows rebuilt from a list of source row indices (-1 = empty row). */
  rows(map: readonly number[]): Img {
    const out = new Img(this.w, map.length);
    map.forEach((src, y) => {
      if (src < 0) return;
      out.px.set(this.px.subarray(src * this.w * 4, (src + 1) * this.w * 4), y * this.w * 4);
    });
    return out;
  }
  crop(x: number, y: number, w: number, h: number): Img {
    const out = new Img(w, h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) out.put(i, j, this.get(x + i, y + j));
    return out;
  }
}

const hex = (c: string): RGBA => {
  const m = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(c);
  if (!m) throw new Error(`bad colour ${c}`);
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

/* ------------------------------------------------------------------ tiny 3x5 font */

const GLYPHS: Record<string, string> = {
  A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111',
  F: '111100110100100', G: '011100101101011', H: '101101111101101', I: '111010010010111', J: '001001001101010',
  K: '101101110101101', L: '100100100100111', M: '101111111101101', N: '110101101101101', O: '010101101101010',
  P: '110101110100100', Q: '010101101110011', R: '110101110101101', S: '011100010001110', T: '111010010010010',
  U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101', Y: '101101010010010',
  Z: '111001010100111', '0': '111101101101111', '1': '010110010010111', '2': '110001010100111', '3': '110001010001110',
  '4': '101101111001001', '5': '111100110001110', '6': '011100111101111', '7': '111001010010010', '8': '111101111101111',
  '9': '111101111001110', '-': '000000111000000', '/': '001001010100100', '(': '010100100100010', ')': '010001001001010',
  ':': '000010000010000', '.': '000000000000010', ',': '000000000010100', '+': '000010111010000', ' ': '000000000000000',
  "'": '010010000000000',
};

function text(img: Img, x: number, y: number, s: string, colour: RGBA, scale = 2): void {
  [...s.toUpperCase()].forEach((ch, n) => {
    const g = GLYPHS[ch] ?? GLYPHS[' ']!;
    for (let i = 0; i < 15; i++) if (g[i] === '1') img.fill(x + (n * 4 + (i % 3)) * scale, y + Math.floor(i / 3) * scale, scale, scale, colour);
  });
}

/* ------------------------------------------------------------------ colour ramps (light, dark) */

type Pair = readonly [string, string];

const SKINS: Pair[] = [
  ['#ffdcc2', '#eab08e'],
  ['#f2c39b', '#d99a73'],
  ['#e0a374', '#bf7f52'],
  ['#c48557', '#9c6239'],
  ['#9a6440', '#744528'],
  ['#6e4630', '#4e2f20'],
];
const HAIRS: Pair[] = [
  ['#3a2f3a', '#1f1823'],
  ['#4a2f27', '#2f1d19'],
  ['#7a4a2c', '#55321d'],
  ['#b0532f', '#7f3820'],
  ['#e8c36a', '#c0953f'],
  ['#d8d2ca', '#a39b92'],
  ['#3fb8a5', '#24806f'],
  ['#f28bb0', '#c45a86'],
];
const SCARVES: Pair[] = [
  ['#f28bb0', '#c45a86'],
  ['#8fe3d2', '#3fb8a5'],
  ['#d9c6ff', '#a98bea'],
  ['#ddd0bb', '#bfb09a'],
  ['#5ea8f0', '#3a6fc0'],
  ['#ff9b8a', '#e8584f'],
  ['#5d6775', '#3b434f'],
];
const TOPS: Record<string, Pair> = {
  coral: ['#ff9b8a', '#e8584f'],
  mustard: ['#ffd86b', '#e0a83a'],
  teal: ['#3fb8a5', '#24806f'],
  sky: ['#5ea8f0', '#3a6fc0'],
  lavender: ['#a98bea', '#7458b8'],
  pink: ['#f28bb0', '#c45a86'],
  leaf: ['#6fc25a', '#3e8a43'],
  cream: ['#fbf6ee', '#d6c8b0'],
  grey: ['#8b96a3', '#5f6a78'],
  white: ['#f4f6f8', '#b5bfca'],
};
const BOTTOMS: Record<string, Pair> = {
  denim: ['#4a6fa5', '#34507c'],
  navy: ['#3b4566', '#2a3049'],
  charcoal: ['#4a535f', '#30363f'],
  khaki: ['#c2b292', '#958568'],
  brown: ['#8a5a2e', '#5f3c1e'],
  black: ['#2e3440', '#1d2129'],
};
const OUTERS: Record<string, Pair> = {
  walnut: ['#8c5638', '#5e3824'],
  navy: ['#3b4566', '#2a3049'],
  grey: ['#6f7b89', '#444d59'],
  olive: ['#7d8a4a', '#56602f'],
  camel: ['#c79a5e', '#9a7140'],
  plum: ['#7458b8', '#4f3a85'],
};
const SHOES = ['#2a2233', '#5f5448', '#e9edf1', '#8a5a2e'];
const ACCENTS: Record<string, string> = { coral: '#e8584f', mustard: '#f0b43c', teal: '#3fb8a5', sky: '#5ea8f0', lavender: '#a98bea', pink: '#f28bb0', leaf: '#6fc25a' };

/* ------------------------------------------------------------------ looks */

type Build = 'slim' | 'average' | 'broad';
type View = 'se' | 'ne';
type Outfit = 'tee' | 'shirt' | 'hoodie' | 'blazer' | 'dress' | 'skirt';
type Hair = 'short' | 'long' | 'bun' | 'curly' | 'bob' | 'buzz' | 'tudung' | 'bald';
type Extra = 'glasses' | 'beard' | 'headphones' | 'cap' | 'lanyard' | 'tie' | 'pen' | 'pencil';

interface Look {
  readonly build: Build;
  readonly tall?: boolean;
  readonly outfit: Outfit;
  readonly hair: Hair;
  readonly extras?: readonly Extra[];
  readonly skin: Pair;
  readonly hairColour: Pair;
  readonly top: Pair;
  readonly bottom: Pair;
  readonly outer?: Pair;
  readonly shoe?: string;
  readonly accent?: string;
  /** For skirts and dresses: what shows below the hem. */
  readonly legs?: 'skin' | 'tights';
}

const SPRITE = new Map(CHAR_PROTO.sprites.map((s) => [s.name, s]));

function layer(img: Img, name: string, ax: number, ay: number, recolor: Record<string, string>, frame = 0): void {
  const s: Sprite | undefined = SPRITE.get(name);
  if (!s) return;
  const [sx, sy] = s.anchor;
  s.frames[frame]!.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      if (ch === '.') return;
      img.put(ax - sx + x, ay - sy + y, hex(recolor[ch] ?? CHAR_PROTO_PALETTE[ch]!));
    }),
  );
}

const HEAD_ORIGIN: readonly [number, number] = [6, 5];
const NECK: readonly [number, number] = [12, 15];
const FEET: readonly [number, number] = [12, 39];
const LONG_SLEEVES: ReadonlySet<Outfit> = new Set(['shirt', 'hoodie', 'blazer']);

/** Compose one person at rest, then apply the breathing / tall row operations. */
function person(look: Look, view: View, opts: { frame?: number; face?: string; faceFrame?: number } = {}): Img {
  const img = new Img(24, 40);
  const [S, s] = look.skin;
  const [T, t] = look.top;
  const outer = look.outer ?? OUTERS.navy!;
  const legPair = look.outfit === 'skirt' || look.outfit === 'dress' ? (look.legs === 'skin' ? look.skin : (['#3b3442', '#29232f'] as Pair)) : look.bottom;
  const base: Record<string, string> = {
    S, s, H: look.hairColour[0], h: look.hairColour[1], T, t, P: legPair[0], p: legPair[1], B: look.shoe ?? SHOES[0]!,
    J: outer[0], j: outer[1], A: look.accent ?? ACCENTS.coral!, Y: S, Z: s,
  };
  const bodyColours: Record<string, string> = { ...base };
  if (LONG_SLEEVES.has(look.outfit)) Object.assign(bodyColours, { Y: T, Z: t });
  if (look.outfit === 'blazer') Object.assign(bodyColours, { T: outer[0], t: outer[1], Y: outer[0], Z: outer[1] });
  layer(img, `proto-body-${look.build}-${view}`, ...FEET, bodyColours);

  if (look.outfit === 'skirt') layer(img, 'proto-outfit-skirt', ...FEET, { ...base, J: look.bottom[0], j: look.bottom[1] });
  if (look.outfit === 'dress') layer(img, 'proto-outfit-skirt', ...FEET, { ...base, J: T, j: t });
  const outfitLayer = look.outfit === 'dress' || look.outfit === 'skirt' ? 'tee' : look.outfit;
  layer(img, `proto-outfit-${outfitLayer}-${view}`, ...NECK, base);
  const extras = new Set(look.extras ?? []);
  if (extras.has('tie') && view === 'se') layer(img, 'proto-cue-tie-se', ...NECK, base);
  if (extras.has('pen') && view === 'se') layer(img, 'proto-cue-pen-se', ...NECK, base);
  if (extras.has('lanyard')) layer(img, `proto-acc-lanyard-${view}`, ...NECK, base);

  if (extras.has('beard')) layer(img, `proto-acc-beard-${view}`, ...HEAD_ORIGIN, base);
  if (look.hair !== 'bald') layer(img, `proto-hair-${look.hair}-${view}`, ...HEAD_ORIGIN, base);
  if (extras.has('glasses')) layer(img, `proto-acc-glasses-${view}`, ...HEAD_ORIGIN, base);
  if (view === 'se') layer(img, `proto-face-${opts.face ?? 'neutral'}`, ...HEAD_ORIGIN, base, opts.faceFrame ?? 0);
  if (extras.has('headphones')) layer(img, `proto-acc-headphones-${view}`, ...HEAD_ORIGIN, base);
  if (extras.has('cap')) layer(img, `proto-acc-cap-${view}`, ...HEAD_ORIGIN, base);
  if (extras.has('pencil') && view === 'se') layer(img, 'proto-cue-pencil-se', ...HEAD_ORIGIN, base);

  let out = img;
  if (opts.frame === 1) out = out.rows([-1, ...range(0, 24), ...range(25, 40)]);
  if (look.tall) out = out.rows([...range(2, 34), 33, 33, ...range(34, 40)]);
  return out;
}

const range = (a: number, b: number): number[] => Array.from({ length: b - a }, (_, i) => a + i);

/* ------------------------------------------------------------------ deterministic picker (as in docs/CHARACTERS.md) */

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

function weighted<T extends string>(h: number, table: ReadonlyArray<readonly [T, number]>): T {
  const total = table.reduce((n, [, w]) => n + w, 0);
  let r = h % total;
  for (const [v, w] of table) {
    if (r < w) return v;
    r -= w;
  }
  return table[0]![0];
}

export function lookFor(sid: string): Look {
  const pick = (salt: string): number => hash(`${sid}:${salt}`);
  const of = <T>(arr: readonly T[], salt: string): T => arr[pick(salt) % arr.length]!;
  const build = weighted<Build>(pick('build'), [['slim', 35], ['average', 45], ['broad', 20]]);
  const outfit = weighted<Outfit>(pick('outfit'), [['tee', 26], ['shirt', 22], ['hoodie', 20], ['blazer', 8], ['dress', 10], ['skirt', 14]]);
  const hair = weighted<Hair>(pick('hair'), [['short', 20], ['long', 14], ['bun', 10], ['curly', 12], ['bob', 12], ['buzz', 10], ['tudung', 12], ['bald', 4]]);
  const extras: Extra[] = [];
  if (pick('glasses') % 100 < 28) extras.push('glasses');
  if (hair !== 'tudung' && pick('beard') % 100 < 18) extras.push('beard');
  if (pick('phones') % 100 < 10) extras.push('headphones');
  else if (hair !== 'tudung' && hair !== 'bun' && pick('cap') % 100 < 8) extras.push('cap');
  const natural = HAIRS.slice(0, 6);
  return {
    build,
    tall: pick('tall') % 100 < 30,
    outfit,
    hair,
    extras,
    skin: of(SKINS, 'skin'),
    hairColour: hair === 'tudung' ? of(SCARVES, 'scarf') : pick('dyed') % 100 < 8 ? of(HAIRS.slice(6), 'dye') : of(natural, 'hair-c'),
    top: of(Object.values(TOPS), 'top'),
    bottom: of(Object.values(BOTTOMS), 'bottom'),
    outer: of(Object.values(OUTERS), 'outer'),
    shoe: of(SHOES, 'shoe'),
    accent: of(Object.values(ACCENTS), 'accent'),
    legs: pick('legs') % 2 ? 'skin' : 'tights',
  };
}

/* ------------------------------------------------------------------ the cast */

const LINEUP: ReadonlyArray<readonly [string, Look]> = [
  ['AINA', { build: 'slim', outfit: 'shirt', hair: 'tudung', extras: ['glasses'], skin: SKINS[2]!, hairColour: SCARVES[2]!, top: TOPS.cream!, bottom: BOTTOMS.navy! }],
  ['BEN', { build: 'broad', tall: true, outfit: 'hoodie', hair: 'buzz', extras: ['beard'], skin: SKINS[1]!, hairColour: HAIRS[2]!, top: TOPS.leaf!, bottom: BOTTOMS.denim!, shoe: SHOES[2] }],
  ['CHLOE', { build: 'slim', outfit: 'dress', hair: 'bob', skin: SKINS[0]!, hairColour: HAIRS[4]!, top: TOPS.coral!, bottom: BOTTOMS.black!, legs: 'tights' }],
  ['DEV', { build: 'average', outfit: 'tee', hair: 'curly', extras: ['headphones'], skin: SKINS[4]!, hairColour: HAIRS[0]!, top: TOPS.mustard!, bottom: BOTTOMS.charcoal!, accent: ACCENTS.teal }],
  ['ELLE', { build: 'average', tall: true, outfit: 'skirt', hair: 'long', skin: SKINS[1]!, hairColour: HAIRS[3]!, top: TOPS.white!, bottom: BOTTOMS.navy!, legs: 'skin', shoe: SHOES[3] }],
  ['FARID', { build: 'average', outfit: 'shirt', hair: 'short', extras: ['beard', 'glasses'], skin: SKINS[3]!, hairColour: HAIRS[1]!, top: TOPS.sky!, bottom: BOTTOMS.khaki!, shoe: SHOES[1] }],
  ['GRACE', { build: 'slim', tall: true, outfit: 'blazer', hair: 'bun', skin: SKINS[5]!, hairColour: HAIRS[0]!, top: TOPS.white!, bottom: BOTTOMS.black!, outer: OUTERS.plum }],
  ['HANA', { build: 'average', outfit: 'hoodie', hair: 'tudung', skin: SKINS[1]!, hairColour: SCARVES[3]!, top: TOPS.lavender!, bottom: BOTTOMS.denim!, shoe: SHOES[2] }],
  ['IVAN', { build: 'broad', outfit: 'tee', hair: 'bald', extras: ['beard'], skin: SKINS[0]!, hairColour: HAIRS[5]!, top: TOPS.teal!, bottom: BOTTOMS.brown! }],
  ['JUN', { build: 'slim', outfit: 'tee', hair: 'short', extras: ['cap'], skin: SKINS[2]!, hairColour: HAIRS[0]!, top: TOPS.grey!, bottom: BOTTOMS.denim!, accent: ACCENTS.coral, shoe: SHOES[2] }],
  ['KEMI', { build: 'average', outfit: 'dress', hair: 'curly', extras: ['glasses'], skin: SKINS[5]!, hairColour: HAIRS[7]!, top: TOPS.leaf!, bottom: BOTTOMS.black!, legs: 'skin' }],
  ['LIAM', { build: 'broad', tall: true, outfit: 'shirt', hair: 'long', skin: SKINS[0]!, hairColour: HAIRS[4]!, top: TOPS.pink!, bottom: BOTTOMS.charcoal!, shoe: SHOES[1] }],
];

const BOSS: Look = {
  build: 'average', tall: true, outfit: 'blazer', hair: 'short', extras: ['tie'], skin: SKINS[2]!, hairColour: HAIRS[5]!,
  top: TOPS.white!, bottom: BOTTOMS.black!, outer: OUTERS.walnut, accent: ACCENTS.mustard, shoe: SHOES[3],
};

const TEAM = TOPS.teal!;
/** Hires wear a lighter step of their lead's hue (style bible section 7). */
const TEAM_LIGHT: Pair = ['#8fe3d2', '#3fb8a5'];
const TEAM_ACCENT = ACCENTS.teal!;
const ROLES: ReadonlyArray<readonly [string, Look]> = [
  ['BOSS', BOSS],
  ['LEAD', { build: 'average', outfit: 'shirt', hair: 'bob', extras: ['lanyard'], skin: SKINS[3]!, hairColour: HAIRS[1]!, top: TEAM, bottom: BOTTOMS.navy!, accent: TEAM_ACCENT }],
  ['EXPLORE', { build: 'slim', outfit: 'tee', hair: 'short', extras: ['cap'], skin: SKINS[1]!, hairColour: HAIRS[2]!, top: TEAM_LIGHT, bottom: BOTTOMS.khaki!, accent: TEAM_ACCENT }],
  ['PLAN', { build: 'average', outfit: 'shirt', hair: 'curly', extras: ['pencil'], skin: SKINS[4]!, hairColour: HAIRS[0]!, top: TEAM_LIGHT, bottom: BOTTOMS.charcoal!, accent: TEAM_ACCENT }],
  ['REVIEW', { build: 'broad', outfit: 'shirt', hair: 'tudung', extras: ['glasses', 'pen'], skin: SKINS[2]!, hairColour: SCARVES[6]!, top: TEAM_LIGHT, bottom: BOTTOMS.navy!, accent: TEAM_ACCENT }],
  ['GENERAL', { build: 'average', outfit: 'tee', hair: 'buzz', skin: SKINS[5]!, hairColour: HAIRS[0]!, top: TEAM_LIGHT, bottom: BOTTOMS.denim!, accent: TEAM_ACCENT }],
];

const EXPRESSIONS = ['neutral', 'focused', 'thinking', 'happy', 'worried', 'frustrated', 'surprised', 'tired', 'asleep', 'talking'] as const;

/* ------------------------------------------------------------------ scene */

function furni(name: string, frame = 0): { img: Img; anchor: readonly [number, number] } {
  const s = [...FURNI_WORK.sprites, ...FURNI_LOUNGE.sprites].find((x) => x.name === name)!;
  const rows = s.frames[frame]!;
  const img = new Img(rows[0]!.length, rows.length);
  rows.forEach((row, y) => [...row].forEach((ch, x) => ch !== '.' && img.put(x, y, hex(FURNI_PALETTE[ch]!))));
  return { img, anchor: s.anchor };
}

/** Screen position of a tile's north corner (2:1 iso, 32x16 tiles). */
const iso = (tx: number, ty: number): [number, number] => [Math.round((tx - ty) * 16), Math.round((tx + ty) * 8)];

function scene(): Img {
  const img = new Img(200, 120);
  const ox = 92;
  const oy = 22;
  const floorA = hex('#e2d6c0');
  const floorB = hex('#d6c8b0');
  for (let tx = 0; tx < 5; tx++)
    for (let ty = 0; ty < 4; ty++) {
      const [x, y] = iso(tx, ty);
      for (let j = 0; j < 16; j++) {
        const half = j < 8 ? j : 15 - j;
        img.fill(ox + x - 2 - half * 2, oy + y + j, 4 + half * 4, 1, (tx + ty) % 2 ? floorA : floorB);
      }
    }
  type Item = { depth: number; draw: () => void };
  const items: Item[] = [];
  const put = (name: string, tx: number, ty: number, depth: number, frame = 0): void => {
    const f = furni(name, frame);
    const [x, y] = iso(tx, ty);
    items.push({ depth, draw: () => img.blit(f.img, ox + x - f.anchor[0], oy + y - f.anchor[1]) });
  };
  const who = (look: Look, view: View, tx: number, ty: number, face?: string, flip = false): void => {
    const [x, y] = iso(tx, ty);
    const p = person(look, view, { face });
    const src = flip ? mirror(p) : p;
    items.push({ depth: tx + ty + 0.5, draw: () => img.blit(src, ox + x - 12, oy + y + 8 - 39) });
  };
  put('iso-desk', 1, 1, 2.2, 2);
  put('iso-chair', 2, 2, 3.9, 0);
  put('iso-plant', 4, 0, 4.2);
  who(LINEUP[3]![1], 'ne', 3.3, 2.4, undefined);
  who(LINEUP[0]![1], 'se', 4.3, 1.3, 'happy', true);
  who(LINEUP[1]![1], 'se', 0.4, 2.7, 'focused');
  items.sort((a, b) => a.depth - b.depth).forEach((i) => i.draw());
  return img;
}

function mirror(src: Img): Img {
  const out = new Img(src.w, src.h);
  for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) out.put(src.w - 1 - x, y, src.get(x, y));
  return out;
}

/* ------------------------------------------------------------------ layout */

const BG = hex('#2b2734');
const PANEL = hex('#352f40');
const INK = hex('#f4ecdf');
const DIM = hex('#a99fb6');

function main(): void {
  const W = 1240;
  const H = 1700;
  const sheet = new Img(W, H);
  sheet.fill(0, 0, W, H, BG);
  text(sheet, 16, 12, 'BULLPEN CHARACTER SHEET - M2 PROTOTYPE (34 PX TALL, 36 TALL VARIANT; 24X40 FRAME)', INK, 3);

  let y = 44;
  const section = (title: string, h: number): number => {
    sheet.fill(8, y, W - 16, h, PANEL);
    text(sheet, 16, y + 6, title, DIM, 2);
    const top = y + 22;
    y += h + 8;
    return top;
  };

  // 1. builds
  let top = section('1  BODY BASES: SLIM / AVERAGE / BROAD / TALL (SE BREATHE 2F, NE BREATHE 2F) - BALD, PLAIN TEE', 170);
  const bare = (build: Build, tall = false): Look => ({ build, tall, outfit: 'tee', hair: 'bald', skin: SKINS[1]!, hairColour: HAIRS[1]!, top: TOPS.grey!, bottom: BOTTOMS.navy! });
  const builds: Array<[string, Look]> = [['SLIM', bare('slim')], ['AVERAGE', bare('average')], ['BROAD', bare('broad')], ['TALL AVG', bare('average', true)]];
  builds.forEach(([label, look], i) => {
    const x = 16 + i * 300;
    text(sheet, x, top, label, INK, 2);
    [person(look, 'se'), person(look, 'se', { frame: 1 }), person(look, 'ne'), person(look, 'ne', { frame: 1 })].forEach((p, k) => sheet.blit(p, x + k * 70, top + 14, 3));
  });

  // 2. lineup se + ne
  top = section('2  LINEUP: 12 SAMPLE PEOPLE (3X, SE THEN NE), SAME LAYERS RECOLOURED', 360);
  LINEUP.forEach(([name, look], i) => {
    const x = 16 + i * 100;
    text(sheet, x, top, name, INK, 2);
    sheet.blit(person(look, 'se'), x, top + 12, 3);
    sheet.blit(person(look, 'ne'), x + 12, top + 180, 3);
  });

  // 3. roles
  top = section('3  ROLES: BOSS (BLAZER + TIE) / LEAD (TEAM LANYARD) / HIRES IN TEAM COLOUR WITH TYPE CUE', 210);
  ROLES.forEach(([name, look], i) => {
    const x = 16 + i * 150;
    text(sheet, x, top, name, INK, 2);
    sheet.blit(person(look, 'se', { face: i === 0 ? 'happy' : 'neutral' }), x, top + 14, 4);
  });
  text(sheet, 940, top + 30, 'EXPLORE: CAP', DIM, 2);
  text(sheet, 940, top + 50, 'PLAN: PENCIL', DIM, 2);
  text(sheet, 940, top + 70, 'REVIEW: GLASSES+PEN', DIM, 2);
  text(sheet, 940, top + 90, 'GENERAL: NONE', DIM, 2);
  text(sheet, 940, top + 110, 'LEAD: LANYARD', DIM, 2);
  text(sheet, 940, top + 130, 'HIRES: LIGHTER TEAM HUE', DIM, 2);

  // 4. expressions
  top = section('4  EXPRESSIONS AT 3/4 (HEAD CROP 5X, THEN 1X), ON THREE PEOPLE', 330);
  const faceCast = [{ ...LINEUP[3]![1], extras: [] }, LINEUP[2]![1], LINEUP[7]![1]];
  EXPRESSIONS.forEach((f, i) => {
    const x = 16 + i * 120;
    text(sheet, x, top, f, INK, 2);
    faceCast.forEach((look, r) => {
      const head = person(look, 'se', { face: f, faceFrame: f === 'talking' ? 1 : 0 }).crop(4, 2, 16, 20);
      sheet.blit(head, x, top + 14 + r * 96, 5);
      sheet.blit(head, x + 84, top + 14 + r * 96 + 60, 1);
    });
  });

  // 5. scene at 1x and 2x, plus deterministic picks
  top = section('5  SCALE CHECK WITH FURNI (DESK, CHAIR, PLANT) AT 1X AND 2X  +  1X LINEUP', 300);
  const sc = scene();
  sheet.blit(sc, 16, top, 1);
  sheet.blit(sc, 230, top, 2);
  LINEUP.forEach(([, look], i) => sheet.blit(person(look, 'se'), 16 + i * 16, top + 140, 1));
  ROLES.forEach(([, look], i) => sheet.blit(person(look, 'se'), 16 + i * 18, top + 190, 1));

  top = section('6  DETERMINISTIC PICKS FROM SESSION IDS (LOOKFOR(SID)), 2X', 130);
  for (let i = 0; i < 24; i++) sheet.blit(person(lookFor(`session-${i * 7919}`), i % 3 ? 'se' : 'ne'), 16 + i * 50, top, 2);

  const zoom = process.argv[2];
  if (zoom) {
    const z = new Img(12 * 26 * 6, 2 * 42 * 6);
    z.fill(0, 0, z.w, z.h, BG);
    LINEUP.forEach(([, look], i) => {
      z.blit(person(look, 'se'), i * 26 * 6, 0, 6);
      z.blit(person(look, 'ne'), i * 26 * 6, 42 * 6, 6);
    });
    writeFileSync(zoom, png(z));
  }
  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, png(sheet.crop(0, 0, W, Math.min(H, y + 4))));
  process.stdout.write(`wrote ${OUT}\n`);
}

main();

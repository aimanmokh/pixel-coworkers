import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';
import { TRANSPARENT, validate, type Palette, type Sprite, type SpriteSet } from '../src/web/sprites/format';
import { FURNI_PALETTE } from '../src/web/sprites/furni-palette';
import { FURNI_SHELL } from '../src/web/sprites/furni-shell';
import { FURNI_WORK } from '../src/web/sprites/furni-work';
import { FURNI_LOUNGE } from '../src/web/sprites/furni-lounge';
import { ISO_LIFE } from '../src/web/sprites/iso-life';
import { PEOPLE_BODIES } from '../src/web/sprites/people/bodies';
import { PALETTE } from '../src/web/sprites/palette';

/**
 * Renders the style bible's visual companion to docs/art/style-sheet.png: the master palette,
 * a scale lineup, light and shading, and do/don't pairs built from real sprites.
 * Usage: npx tsx scripts/style-sheet.ts
 */

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(root, 'docs', 'art', 'style-sheet.png');
const SCALE = 3;
const W = 480;
const H = 940;

type RGBA = readonly [number, number, number, number];

const rgba = (c: string): RGBA => {
  const m = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(c);
  if (!m) throw new Error(`bad colour ${c}`);
  const n = parseInt(m[1]!, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, m[2] ? parseInt(m[2], 16) : 255];
};

// ---------- canvas ----------

class Canvas {
  readonly px: Uint8Array;
  constructor(readonly w: number, readonly h: number) {
    this.px = new Uint8Array(w * h * 4);
  }
  dot(fx: number, fy: number, c: RGBA): void {
    const x = Math.floor(fx);
    const y = Math.floor(fy);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = (y * this.w + x) * 4;
    const a = c[3] / 255;
    for (let k = 0; k < 3; k++) this.px[i + k] = Math.round(c[k]! * a + this.px[i + k]! * (1 - a));
    this.px[i + 3] = 255;
  }
  rect(x: number, y: number, w: number, h: number, c: string): void {
    const col = rgba(c);
    for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) this.dot(x + dx, y + dy, col);
  }
  frame(x: number, y: number, w: number, h: number, c: string): void {
    this.rect(x, y, w, 1, c);
    this.rect(x, y + h - 1, w, 1, c);
    this.rect(x, y, 1, h, c);
    this.rect(x + w - 1, y, 1, h, c);
  }
}

// ---------- tiny 3x5 font (original) ----------

const GLYPHS: Record<string, string> = {
  A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111',
  F: '111100110100100', G: '011100101101011', H: '101101111101101', I: '111010010010111', J: '001001001101010',
  K: '101101110101101', L: '100100100100111', M: '101111111101101', N: '110101101101101', O: '010101101101010',
  P: '110101110100100', Q: '010101101110011', R: '110101110101101', S: '011100010001110', T: '111010010010010',
  U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101', Y: '101101010010010',
  Z: '111001010100111',
  a: '000011101101011', b: '100110101101110', c: '000011100100011', d: '001011101101011', e: '000010111100011',
  f: '011100110100100', g: '000011101011110', h: '100110101101101', i: '010000010010010', j: '001000001101010',
  k: '100101110110101', l: '110010010010111', m: '000110111101101', n: '000110101101101', o: '000010101101010',
  p: '000110101110100', q: '000011101011001', r: '000101110100100', s: '000011110011110', t: '010111010010001',
  u: '000101101101011', v: '000101101101010', w: '000101101111111', x: '000101010010101', y: '000101101011110',
  z: '000111001010111',
  '0': '111101101101111', '1': '010110010010111', '2': '110001010100111', '3': '110001010001110', '4': '101101111001001',
  '5': '111100110001110', '6': '011100111101111', '7': '111001010010010', '8': '111101111101111', '9': '111101111001110',
  '.': '000000000000010', ',': '000000000010100', ':': '000010000010000', '-': '000000111000000', '/': '001001010100100',
  '(': '010100100100010', ')': '010001001001010', '+': '000010111010000', '=': '000111000111000', '%': '101001010100101',
  '&': '010101010101011', '*': '000101010101000', '!': '010010010000010', '?': '110001010000010', '#': '101111101111101',
  '_': '000000000000111', ';': '000010000010100', '>': '100010001010100', '<': '001010100010001', "'": '010010000000000', ' ': '000000000000000',
};

function text(cv: Canvas, s: string, x: number, y: number, c: string, scale = 1): number {
  const col = rgba(c);
  let cx = x;
  for (const ch of s) {
    const g = GLYPHS[ch] ?? GLYPHS['?']!;
    for (let i = 0; i < 15; i++) {
      if (g[i] !== '1') continue;
      for (let sy = 0; sy < scale; sy++) for (let sx = 0; sx < scale; sx++) cv.dot(cx + (i % 3) * scale + sx, y + Math.floor(i / 3) * scale + sy, col);
    }
    cx += 4 * scale;
  }
  return cx;
}

// ---------- sprites ----------

interface Placed {
  readonly sprite: Sprite;
  readonly palette: Palette;
  readonly frame?: number;
}

function find(set: SpriteSet, name: string, palette: Palette = set.palette ?? PALETTE): Placed {
  const sprite = set.sprites.find((s) => s.name === name);
  if (!sprite) throw new Error(`missing sprite ${name} in ${set.title}`);
  return { sprite, palette };
}

function blit(cv: Canvas, p: Placed, x: number, y: number): void {
  const fr = p.sprite.frames[p.frame ?? 0]!;
  fr.forEach((row, ry) => [...row].forEach((ch, rx) => {
    if (ch === TRANSPARENT) return;
    cv.dot(x + rx, y + ry, rgba(p.palette[ch] ?? '#ff00ff'));
  }));
}

const size = (p: Placed): { w: number; h: number } => ({ w: p.sprite.frames[0]![0]!.length, h: p.sprite.frames[0]!.length });

/** Lowest row holding a solid (non-shadow) pixel: the sprite's floor contact. */
function floorRow(p: Placed): number {
  const fr = p.sprite.frames[p.frame ?? 0]!;
  for (let y = fr.length - 1; y >= 0; y--) if (/[^.*]/.test(fr[y]!)) return y;
  return fr.length - 1;
}

/** Draws a sprite so its floor contact sits on `base`, centred on x; returns its width. */
function stand(cv: Canvas, p: Placed, cx: number, base: number): number {
  const { w } = size(p);
  blit(cv, p, Math.round(cx - w / 2), base - floorRow(p));
  return w;
}

function tilePatch(cv: Canvas, p: Placed, x: number, y: number, n: number): void {
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) blit(cv, { ...p, frame: (i + j) % 2 }, x + (i - j) * 16, y + (i + j) * 8);
}

// ---------- inline example sprites (drafts for the style bible, not game art) ----------

/** Target adult proportions: 24x36 frame, 34 px tall, anchor (12, 35), ~3.1 heads. Draft only. */
const TARGET_PERSON: Sprite = {
  name: 'draft-person-24x36',
  anchor: [12, 35],
  frames: [[
    '........................',
    '........OOOOOOOO........',
    '.......OssssssssO.......',
    '......OssssssssssO......',
    '......OsrssssssstO......',
    '......Osss666666sO......',
    '......Ot666666667O......',
    '......Ot6O666O667O......',
    '......O7666666667O......',
    '.......O66667667O.......',
    '........OO6666OO........',
    '..........O77O..........',
    '......OOBBBAABBBOO......',
    '.....OBBBBBBBBBBBCO.....',
    '....OABCBBBBBBBBCBCO....',
    '....OABCBBBBBBBBCBCO....',
    '....OABCBBBBBBBBCBCO....',
    '....OABCBBBBBBBBCBCO....',
    '....OABCBBBBBBBBCBCO....',
    '....OABCBBBBBBBBCBCO....',
    '....O66CBBBBBBBBC77O....',
    '.....O6OkkkkkkkkO7O.....',
    '......OOkkkkkkkkOO......',
    '.......OkkkkkkkklO......',
    '.......OkkkkOkkklO......',
    '.......OkkkkOkkklO......',
    '.......OkkkkOkkklO......',
    '.......OkkkkOkkklO......',
    '.......OkkkkOkkklO......',
    '.......OkkkkOkkklO......',
    '.......OkkkkOkkklO......',
    '......OllllOOllllO......',
    '......OOOOO..OOOOO......',
    '.....**************.....',
    '........................',
    '........................',
  ]],
};

/** A build-status board at furniture scale: readable at 1x. Draft only. */
const STATUS_BOARD: Sprite = {
  name: 'draft-status-board',
  anchor: [12, 19],
  frames: [[
    '..OOOOOOOOOOOOOOOOOOOO..',
    '.OllllllllllllllllllllO.',
    '.OlQQQQQQQQQQQQQQQQQQlO.',
    '.OlQ2112QQQQQQQQQQQQQlO.',
    '.OlQ1YY1QQRRRRRRRQQQQlO.',
    '.OlQ1YY1QQQQQQQQQQQQQlO.',
    '.OlQ2112QQRRRRQQQQQQQlO.',
    '.OlQQQQQQQQQQQQQQQQQQlO.',
    '.OlQ4334QQRRRRRRRRRQQlO.',
    '.OlQ3333QQQQQQQQQQQQQlO.',
    '.OlQ4334QQRRRRRQQQQQQlO.',
    '.OlQQQQQQQQQQQQQQQQQQlO.',
    '.OlQ5VV5QQRRRRRRRQQQQlO.',
    '.OlQVVVVQQQQQQQQQQQQQlO.',
    '.OlQ5VV5QQRRRQQQQQQQQlO.',
    '.OlQQQQQQQQQQQQQQQQQQlO.',
    '.OllllllllllllllllllllO.',
    '..OOOOOOOOOOOOOOOOOOOO..',
    '..........OkkO..........',
    '..........OOOO..........',
  ]],
};

const draft = (sprite: Sprite): Placed => ({ sprite, palette: FURNI_PALETTE });

// ---------- iso box for the light study ----------

interface BoxColours {
  readonly top: string;
  readonly left: string;
  readonly right: string;
  readonly hi?: string;
}

/** A 1x1 iso cube, `tall` px high, north corner at (x, y), outlined with O. */
function isoCube(cv: Canvas, x: number, y: number, tall: number, c: BoxColours, outline = true): void {
  const grid: (string | null)[][] = Array.from({ length: 16 + tall + 2 }, () => Array<string | null>(34).fill(null));
  for (let dx = 0; dx < 32; dx++) {
    const t = dx < 16 ? 8 - Math.floor(dx / 2) : Math.floor((dx - 16) / 2);
    const b = dx < 16 ? 8 + Math.floor(dx / 2) : 15 - Math.floor((dx - 16) / 2);
    for (let yy = t; yy <= b; yy++) grid[yy]![dx + 1] = c.top;
    for (let yy = b + 1; yy <= b + tall; yy++) grid[yy]![dx + 1] = dx < 16 ? c.left : c.right;
  }
  if (c.hi) for (let dx = 4; dx < 12; dx++) grid[8 - Math.floor(dx / 2) + 1]![dx + 1] = c.hi;
  const filled = (yy: number, xx: number): boolean => grid[yy]?.[xx] != null;
  grid.forEach((row, yy) => row.forEach((col, xx) => {
    if (!col) return;
    const edge = outline && (!filled(yy - 1, xx) || !filled(yy + 1, xx) || !filled(yy, xx - 1) || !filled(yy, xx + 1));
    cv.dot(x + xx - 1, y + yy, rgba(edge ? FURNI_PALETTE.O! : col));
  }));
}

// ---------- sections ----------

const INK = FURNI_PALETTE.O!;
const PAGE = '#241e2c';
const CARD = '#f4eee3';
const MUTED = '#8f8170';
const TITLE = '#fbf6ee';

function card(cv: Canvas, x: number, y: number, w: number, h: number, title: string): void {
  cv.rect(x, y, w, h, CARD);
  cv.frame(x, y, w, h, INK);
  text(cv, title, x + 4, y - 8, TITLE);
}

const GROUPS: readonly (readonly [string, string, boolean?])[] = [
  ['INK+SHADOW', 'Oo*'], ['WARM NEUTRAL', 'abcdef'], ['COOL GREY', 'ghijkl'], ['HONEY WOOD', 'mnpq'],
  ['WALNUT', 'rst'], ['CORAL', 'uvw'], ['MUSTARD', 'xyz'], ['TEAL', 'ABC'], ['SKY', 'DEF'], ['LAVENDER', 'GHI'],
  ['LEAF', 'JKL0'], ['BLUSH', 'MNP'], ['SCREEN+LIGHT', 'QRSW'], ['GLASS', 'TUX'], ['FIXED SKIN', '6789'],
  ['STREET', '%&'], ['NIGHT', 'YZ'], ['STATUS', '12345V', true],
];

function swatch(cv: Canvas, key: string, x: number, y: number): void {
  const hex = FURNI_PALETTE[key]!;
  if (hex.length > 7) for (let i = 0; i < 26; i++) for (let j = 0; j < 12; j++) cv.dot(x + i, y + j, rgba(((i >> 2) + (j >> 2)) % 2 ? '#ffffff' : '#d9d2c6'));
  cv.rect(x, y, 26, 12, hex);
  cv.frame(x, y, 26, 12, INK);
  text(cv, key, x + 1, y + 14, INK);
  text(cv, hex.slice(1, 7), x + 1, y + 20, MUTED);
}

function paletteSection(cv: Canvas, y0: number): number {
  card(cv, 6, y0, W - 12, 292, 'MASTER PALETTE  -  FURNI_PALETTE  (light -> dark, left to right)');
  GROUPS.forEach(([label, keys, reserved], gi) => {
    const col = gi % 2;
    const row = Math.floor(gi / 2);
    const x = 12 + col * 234;
    const y = y0 + 6 + row * 31;
    if (reserved) cv.rect(x - 3, y - 2, 230, 30, '#ffe2b8');
    text(cv, label, x, y + 2, reserved ? FURNI_PALETTE['2']! : INK);
    if (reserved) text(cv, 'RESERVED', x, y + 9, FURNI_PALETTE['2']!);
    [...keys].forEach((k, i) => swatch(cv, k, x + 52 + i * 29, y));
  });
  return y0 + 292;
}

interface Guide {
  readonly h: number;
  readonly label: string;
  readonly colour: string;
}

const GUIDES: readonly Guide[] = [
  { h: 40, label: '40 WALL / 38 DOOR', colour: '#8f8170' },
  { h: 38, label: '', colour: '#3fb8a5' },
  { h: 34, label: '34 PERSON (target)', colour: '#3fb8a5' },
  { h: 28, label: '28 PERSON NOW', colour: '#e8584f' },
  { h: 15, label: '15 DESK TOP', colour: '#3fb8a5' },
  { h: 9, label: '9 SEAT', colour: '#3fb8a5' },
];

function guides(cv: Canvas, base: number, x0: number, x1: number): void {
  for (const g of GUIDES) {
    const col = rgba(g.colour);
    for (let x = x0 + 64; x < x1; x += 3) cv.dot(x, base - g.h, col);
    text(cv, g.label, x0 + 2, base - g.h - 2, g.colour);
  }
}

function scaleSection(cv: Canvas, y0: number): number {
  card(cv, 6, y0, W - 12, 128, 'SCALE LINEUP  -  floor contact on one line, dashed guides = target heights');
  const base = y0 + 100;
  cv.rect(7, base + 1, W - 14, 1, '#ddd0bb');
  guides(cv, base, 8, W - 10);
  const items: readonly (readonly [Placed, string])[] = [
    [find(PEOPLE_BODIES, 'person-average-idle-se'), 'CHIBI 28'],
    [draft(TARGET_PERSON), 'TARGET 34'],
    [{ ...find(FURNI_WORK, 'iso-chair'), frame: 1 }, 'CHAIR'],
    [find(FURNI_WORK, 'iso-desk'), 'DESK'],
    [find(FURNI_SHELL, 'iso-iwall-door-x'), 'DOOR 26'],
    [find(FURNI_LOUNGE, 'iso-fridge'), 'FRIDGE 40'],
    [find(FURNI_LOUNGE, 'iso-arcade'), 'ARCADE 46'],
    [find(FURNI_WORK, 'iso-coatrack'), 'COATRACK'],
    [find(FURNI_LOUNGE, 'iso-plant'), 'PLANT'],
  ];
  let x = 84;
  items.forEach(([p, label], i) => {
    const w = size(p).w;
    stand(cv, p, x + w / 2, base);
    text(cv, label, x + Math.round(w / 2) - label.length * 2, base + 5 + (i % 2) * 8, INK);
    x += w + 8;
  });
  text(cv, 'Shelves, racks, fridge, arcade: cap at 36-40.', 84, y0 + 4, MUTED);
  return y0 + 128;
}

function lightSection(cv: Canvas, y0: number): number {
  card(cv, 6, y0, W - 12, 84, 'LIGHT  -  from top-left: TOP lightest, LEFT (+y) mid, RIGHT (+x) darkest');
  const p = FURNI_PALETTE;
  const cubes: readonly (readonly [BoxColours, string, boolean?])[] = [
    [{ top: p.m!, left: p.n!, right: p.p!, hi: p.W }, 'HONEY m n p'],
    [{ top: p.A!, left: p.B!, right: p.C! }, 'TEAL A B C'],
    [{ top: p.g!, left: p.h!, right: p.j! }, 'METAL g h j'],
    [{ top: p.c!, left: p.c!, right: p.c! }, "DON'T: flat", true],
    [{ top: p.p!, left: p.n!, right: p.m! }, "DON'T: lit right", true],
  ];
  cubes.forEach(([c, label, bad], i) => {
    const x = 16 + i * 92;
    isoCube(cv, x + 14, y0 + 16, 18, c);
    text(cv, label, x, y0 + 62, bad ? '#b23a3a' : INK);
  });
  // light arrow
  const a = rgba(p.y!);
  for (let i = 0; i < 9; i++) cv.dot(W - 30 + i, y0 + 8 + Math.floor(i / 2), a);
  text(cv, 'LIGHT', W - 50, y0 + 4, p.z!);
  text(cv, 'Shadow * sits under every floor object; glow (screens, lamps) casts none.', 16, y0 + 74, MUTED);
  return y0 + 84;
}

interface Pair {
  readonly title: string;
  readonly good: (cv: Canvas, x: number, y: number) => void;
  readonly bad: (cv: Canvas, x: number, y: number) => void;
  readonly goodNote: string;
  readonly badNote: string;
}

const PAIRS: readonly Pair[] = [
  {
    title: '1  ONE PALETTE',
    good: (cv, x, y) => stand(cv, find(FURNI_LOUNGE, 'iso-sofa'), x + 50, y + 72),
    bad: (cv, x, y) => stand(cv, find(ISO_LIFE, 'iso-sofa'), x + 50, y + 72),
    goodNote: 'furni-lounge iso-sofa',
    badNote: 'iso-life iso-sofa (old palette)',
  },
  {
    title: '2  PEOPLE AT FURNITURE SCALE',
    good: (cv, x, y) => {
      stand(cv, find(FURNI_WORK, 'iso-desk'), x + 40, y + 72);
      stand(cv, draft(TARGET_PERSON), x + 86, y + 72);
    },
    bad: (cv, x, y) => {
      stand(cv, find(FURNI_WORK, 'iso-coatrack'), x + 30, y + 72);
      stand(cv, find(PEOPLE_BODIES, 'person-average-idle-se'), x + 60, y + 72);
    },
    goodNote: 'desk + 34 px adult',
    badNote: 'coatrack taller than a 28 px person',
  },
  {
    title: '3  CALM FLOORS',
    good: (cv, x, y) => tilePatch(cv, find(FURNI_SHELL, 'iso-floor-oak'), x + 34, y + 14, 3),
    bad: (cv, x, y) => tilePatch(cv, find(FURNI_SHELL, 'iso-floor-carpet-sage'), x + 34, y + 14, 3),
    goodNote: 'iso-floor-oak: quiet, 1-step grain',
    badNote: 'iso-floor-carpet-sage: fleck noise',
  },
  {
    title: '4  STATUS READS AT 1X',
    good: (cv, x, y) => stand(cv, draft(STATUS_BOARD), x + 50, y + 60),
    bad: (cv, x, y) => stand(cv, { ...find(FURNI_WORK, 'iso-build-light'), frame: 1 }, x + 50, y + 60),
    goodNote: '24x20 board, 4x4 lamps, 1 2 3 4 5 V',
    badNote: 'iso-build-light 10x14 reads as a speck',
  },
];

function wrap(s: string, max: number): string[] {
  return s.split(' ').reduce<string[]>((lines, word) => {
    const last = lines[lines.length - 1];
    return last !== undefined && (last + ' ' + word).length <= max ? [...lines.slice(0, -1), last + ' ' + word] : [...lines, word];
  }, []);
}

function pairsSection(cv: Canvas, y0: number): number {
  const cw = (W - 18) / 2;
  const ch = 112;
  PAIRS.forEach((pair, i) => {
    const x = 6 + (i % 2) * (cw + 6);
    const y = y0 + Math.floor(i / 2) * (ch + 14);
    card(cv, x, y, cw, ch, pair.title);
    const half = cw / 2;
    cv.rect(x + half, y + 1, 1, ch - 2, '#ddd0bb');
    pair.good(cv, x + 4, y + 8);
    pair.bad(cv, x + half + 4, y + 8);
    text(cv, 'DO', x + 4, y + 4, '#24806f');
    text(cv, "DON'T", x + half + 4, y + 4, '#b23a3a');
    wrap(pair.goodNote, 27).forEach((line, li) => text(cv, line, x + 4, y + ch - 20 + li * 7, INK));
    wrap(pair.badNote, 27).forEach((line, li) => text(cv, line, x + half + 4, y + ch - 20 + li * 7, INK));
  });
  return y0 + 2 * (ch + 14);
}

// ---------- output ----------

function upscale(cv: Canvas, s: number): Canvas {
  const out = new Canvas(cv.w * s, cv.h * s);
  for (let y = 0; y < out.h; y++)
    for (let x = 0; x < out.w; x++) {
      const i = (Math.floor(y / s) * cv.w + Math.floor(x / s)) * 4;
      out.px.set(cv.px.subarray(i, i + 4), (y * out.w + x) * 4);
    }
  return out;
}

/** Real-size strip: what the viewer sees at 1x in a 300 px panel. */
function oneXStrip(big: Canvas, yArt: number): void {
  const y = yArt * SCALE;
  const lineup: readonly Placed[] = [
    draft(TARGET_PERSON), find(FURNI_WORK, 'iso-desk'), { ...find(FURNI_WORK, 'iso-chair'), frame: 1 },
    find(FURNI_LOUNGE, 'iso-plant'), find(FURNI_LOUNGE, 'iso-sofa'), draft(STATUS_BOARD),
    { ...find(FURNI_WORK, 'iso-build-light'), frame: 1 }, find(PEOPLE_BODIES, 'person-average-idle-se'),
  ];
  let x = 14 * SCALE + 120;
  for (const p of lineup) x += stand(big, p, x + size(p).w / 2, y + 60) + 10;
}

function png(cv: Canvas): Buffer {
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc32 = (buf: Buffer): number => {
    let c = ~0;
    for (const b of buf) c = crcTable[(c ^ b) & 255]! ^ (c >>> 8);
    return ~c >>> 0;
  };
  const chunk = (type: string, data: Buffer): Buffer => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(td));
    return Buffer.concat([len, td, crc]);
  };
  const raw = Buffer.alloc((cv.w * 4 + 1) * cv.h);
  for (let y = 0; y < cv.h; y++) Buffer.from(cv.px.buffer, y * cv.w * 4, cv.w * 4).copy(raw, y * (cv.w * 4 + 1) + 1);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(cv.w, 0);
  ihdr.writeUInt32BE(cv.h, 4);
  ihdr.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

function main(): void {
  const problems = validate({ title: 'drafts', sprites: [TARGET_PERSON, STATUS_BOARD] }, FURNI_PALETTE);
  if (problems.length) throw new Error(`draft sprites invalid:\n${problems.join('\n')}`);
  const cv = new Canvas(W, H);
  cv.rect(0, 0, W, H, PAGE);
  text(cv, 'BULLPEN STYLE SHEET', 8, 6, TITLE, 2);
  text(cv, 'v1 draft for approval  -  docs/ART_STYLE.md', 170, 11, '#bfb09a');
  let y = paletteSection(cv, 32) + 16;
  y = scaleSection(cv, y) + 16;
  y = lightSection(cv, y) + 16;
  y = pairsSection(cv, y) + 4;
  card(cv, 6, y, W - 12, 32, 'ACTUAL SIZE (1X)  -  everything above is drawn at 3X');
  const used = new Canvas(W, y + 40);
  used.px.set(cv.px.subarray(0, used.px.length));
  const big = upscale(used, SCALE);
  oneXStrip(big, y + 2);
  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, png(big));
  process.stdout.write(`style sheet -> ${OUT} (${big.w}x${big.h})\n`);
}

main();

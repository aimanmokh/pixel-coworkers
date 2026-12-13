/**
 * Drawing kit for the chibi people library (docs/CHARACTERS.md, docs/CHIBI.md).
 *
 * Every body frame is 24x32 with its anchor at (12, 31), the floor point between the feet (row 31
 * holds the ground shadow). At rest the head box (14x12, outline included) has its top-left at
 * (5, 5), the neck point is head + (7, 12) = (12, 17) and the hip point is (12, 24).
 *
 * Frames are TEXT pixel maps like every other Pixel Coworkers sprite, assembled from shared parts (head,
 * torso, arms, legs, props) stamped at the anchors, so a layer drawn at the same anchors is glued
 * by construction. Stamp characters: '.' = leave the pixel alone, '_' = erase it, anything else
 * is a palette key that overwrites.
 */

export type Build = 'slim' | 'average' | 'broad';
export type View = 'se' | 'ne';
export type Pt = readonly [x: number, y: number];
export type Rows = readonly string[];

export const FRAME_W = 24;
export const FRAME_H = 32;
export const FEET: Pt = [12, 31];
export const HEAD_REST: Pt = [5, 5];
export const NECK_OFFSET: Pt = [7, 12];
export const HIP_REST: Pt = [12, 24];
export const BUILDS: readonly Build[] = ['slim', 'average', 'broad'];
export const VIEWS: readonly View[] = ['se', 'ne'];

/** Head layers (hair, headwear, glasses, beard): crop 18x18, anchor (2, 3) = head-box top-left. */
export const HEAD_CROP = { w: 18, h: 18, anchor: [2, 3] as Pt };
/** Torso layers (tops, lanyard, tie, pen): crop 16x10, anchor (8, 2) = neck point. */
export const TORSO_CROP = { w: 16, h: 10, anchor: [8, 2] as Pt };
/** Lower layers (skirt, dress): crop 16x8, anchor (8, 1) = hip point. */
export const LOWER_CROP = { w: 16, h: 8, anchor: [8, 1] as Pt };

export interface Stamp {
  readonly rows: Rows;
  readonly x: number;
  readonly y: number;
}

export const at = (rows: Rows, x: number, y: number): Stamp => ({ rows, x, y });
export const add = ([x, y]: Pt, [dx, dy]: Pt): Pt => [x + dx, y + dy];

/** Mutable working grid; only used inside builders, never exported as sprite data. */
export class Canvas {
  private readonly cells: string[][];
  constructor(
    readonly w = FRAME_W,
    readonly h = FRAME_H,
  ) {
    this.cells = Array.from({ length: h }, () => Array.from({ length: w }, () => '.'));
  }
  draw(s: Stamp | undefined): this {
    if (!s) return this;
    s.rows.forEach((row, j) =>
      [...row].forEach((ch, i) => {
        if (ch !== '.') this.set(s.x + i, s.y + j, ch === '_' ? '.' : ch);
      }),
    );
    return this;
  }
  drawAll(list: readonly (Stamp | undefined)[]): this {
    list.forEach((s) => this.draw(s));
    return this;
  }
  get(x: number, y: number): string {
    return this.cells[y]?.[x] ?? '.';
  }
  set(x: number, y: number, k: string): this {
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.cells[y]![x] = k;
    return this;
  }
  rows(): string[] {
    return this.cells.map((r) => r.join(''));
  }
}

/** Paint stamps in order onto a fresh frame and return its rows. */
export const paint = (stamps: readonly (Stamp | undefined)[], w = FRAME_W, h = FRAME_H): string[] => new Canvas(w, h).drawAll(stamps).rows();

/** Ground shadow: '*' on the transparent pixels of the last row between x0 and x1. */
export function withShadow(rows: Rows, x0: number, x1: number): string[] {
  const last = rows.length - 1;
  return rows.map((r, y) => (y !== last ? r : [...r].map((ch, x) => (ch === '.' && x >= x0 && x <= x1 ? '*' : ch)).join('')));
}

export const flipRows = (rows: Rows): string[] => rows.map((r) => [...r].reverse().join(''));

export const swapKeys = (rows: Rows, map: Readonly<Record<string, string>>): string[] =>
  rows.map((r) => [...r].map((ch) => map[ch] ?? ch).join(''));

/** Pad rows to a fixed crop (missing rows and short rows become transparent). */
export const pad = (rows: Rows, w: number, h: number): string[] =>
  Array.from({ length: h }, (_, i) => (rows[i] ?? '').padEnd(w, '.').slice(0, w));

/* ------------------------------------------------------------------ head (shared by every build) */

/** Bald head, 14x12 with outline. se: ear on screen-left, face pushed right. ne: back of the head. */
export const HEAD_ART: Readonly<Record<View, Rows>> = {
  se: [
    '....OOOOOO....',
    '..OOSSSSSSOO..',
    '.OSSSSSSSSSSO.',
    'OSSSSSSSSSSSSO',
    'OSSSSSSSSSSSSO',
    'OSSSSSSSSSSSsO',
    'OSsSSSSSSSSSsO',
    'OSsSSSSSSSSSsO',
    'OSSSSSSSSSSssO',
    '.OSSSSSSSSSsO.',
    '..OOSSSSSsOO..',
    '....OOOOOO....',
  ],
  ne: [
    '....OOOOOO....',
    '..OOSSSSSSOO..',
    '.OSSSSSSSSSSO.',
    'OSSSSSSSSSSSSO',
    'OSSSSSSSSSSSSO',
    'OSSSSSSSSSSSsO',
    'OSSSSSSSSSsSsO',
    'OSSSSSSSSSsSsO',
    'OSSSSSSSSSSssO',
    '.OSSSSSSSSSsO.',
    '..OOSSSSSsOO..',
    '....OOOOOO....',
  ],
};

/* ------------------------------------------------------------------ builds */

export interface Geo {
  /** Torso outline columns at rest. */
  readonly outL: number;
  readonly outR: number;
  /** Leg interiors [x0, x1] (screen-left, screen-right); a shared outline sits between them. */
  readonly legL: readonly [number, number];
  readonly legR: readonly [number, number];
}

/** Width with arms: slim 13, average 14 (= the head), broad 16. Same head for every build. */
export const GEO: Readonly<Record<Build, Geo>> = {
  slim: { outL: 8, outR: 14, legL: [9, 10], legR: [12, 13] },
  average: { outL: 8, outR: 15, legL: [9, 10], legR: [12, 14] },
  broad: { outL: 7, outR: 16, legL: [8, 10], legR: [12, 15] },
};

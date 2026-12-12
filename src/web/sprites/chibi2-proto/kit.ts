/**
 * Chibi v2 prototype kit for the 2x world (docs/CHIBI2.md). NOT registered in the game.
 *
 * Frame 48x56, anchor (24, 55) = the floor point between the feet (row 55 holds the ground shadow).
 * At rest the head box (28x26, outline included) has its top-left at (10, 6); the neck point is
 * head + (14, 26) = (24, 32); the hip point is (24, 44). Standing height about 52 px (hair top near
 * row 2, sole outline on row 54), about 1.75 heads: anime chibi proportions.
 *
 * Layers (the live library's system, 2x crops):
 *  - head layers (hair, headwear, glasses): crop 40x48, anchor (6, 8) = head-box top-left
 *  - torso layers (tops): crop 28x16, anchor (14, 2) = neck point
 * Stamp characters: '.' = leave alone, anything else = palette key.
 */
import type { Palette } from '../format';
import { PERSON_PALETTE } from '../people/palette';

export type View = 'se' | 'ne';
export type Pt = readonly [x: number, y: number];
export type Rows = readonly string[];

export const FRAME_W = 48;
export const FRAME_H = 56;
export const FEET: Pt = [24, 55];
export const HEAD_W = 28;
export const HEAD_H = 26;
export const HEAD_REST: Pt = [10, 6];
export const NECK_OFFSET: Pt = [14, 26];
export const HIP_REST: Pt = [24, 44];
export const HEAD_CROP = { w: 40, h: 48, anchor: [6, 8] as Pt };
export const TORSO_CROP = { w: 28, h: 16, anchor: [14, 2] as Pt };

/** Average build: torso outline columns and leg interiors. */
export const GEO = { outL: 16, outR: 31, legL: [18, 22] as const, legR: [25, 29] as const };

/**
 * v2 adds tones to the recolour keys (symbols, because every letter is taken by the furni palette):
 * `:` hair shine band, `^` hair highlight, `=` hair deep shade, `+` top deep fold, `~` trousers deep
 * shade, `!` skin deep shade, `$` glasses frame, `@` iris light, `#` iris dark. Sample values; a
 * composer recolours them per look.
 */
export const CHIBI2_PALETTE: Palette = {
  ...PERSON_PALETTE,
  '^': '#7a5040',
  '=': '#1f1410',
  '+': '#2a4f94',
  '~': '#1d2236',
  '!': '#b87a58',
  $: '#8c3b2e',
  ':': '#c99a7e',
  '@': '#5ea8f0',
  '#': '#2a3a68',
};

/** Mutable working grid, only inside builders. */
export class Grid {
  private readonly cells: string[][];
  constructor(
    readonly w = FRAME_W,
    readonly h = FRAME_H,
  ) {
    this.cells = Array.from({ length: h }, () => Array.from({ length: w }, () => '.'));
  }
  get(x: number, y: number): string {
    return this.cells[y]?.[x] ?? '.';
  }
  set(x: number, y: number, k: string): this {
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.cells[y]![x] = k;
    return this;
  }
  /** Paint another grid's non-transparent pixels at (dx, dy). */
  over(g: Grid, dx = 0, dy = 0): this {
    for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) if (g.get(x, y) !== '.') this.set(x + dx, y + dy, g.get(x, y));
    return this;
  }
  rows(): string[] {
    return this.cells.map((r) => r.join(''));
  }
}

/** Ink on every transparent pixel next (4-neighbours) to a painted one. */
export function outline(g: Grid, ink = 'O'): Grid {
  const add: Pt[] = [];
  for (let y = 0; y < g.h; y++)
    for (let x = 0; x < g.w; x++) {
      if (g.get(x, y) !== '.') continue;
      if ([g.get(x - 1, y), g.get(x + 1, y), g.get(x, y - 1), g.get(x, y + 1)].some((k) => k !== '.' && k !== ink && k !== '*')) add.push([x, y]);
    }
  add.forEach(([x, y]) => g.set(x, y, ink));
  return g;
}

/** A boolean pixel mask with helpers to build shapes. */
export class Mask {
  readonly on: boolean[][];
  constructor(
    readonly w: number,
    readonly h: number,
  ) {
    this.on = Array.from({ length: h }, () => new Array<boolean>(w).fill(false));
  }
  has(x: number, y: number): boolean {
    return this.on[y]?.[x] ?? false;
  }
  put(x: number, y: number, v = true): this {
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.on[y]![x] = v;
    return this;
  }
  span(y: number, x0: number, x1: number, v = true): this {
    for (let x = Math.round(x0); x <= Math.round(x1); x++) this.put(x, y, v);
    return this;
  }
  /** Filled ellipse. */
  ellipse(cx: number, cy: number, rx: number, ry: number, v = true): this {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      const t = 1 - ((y - cy) / ry) ** 2;
      if (t < 0) continue;
      const half = rx * Math.sqrt(t);
      this.span(y, cx - half, cx + half - 1, v);
    }
    return this;
  }
  /** A triangle spike from a base (x0..x1 on row y) to a tip (tx, ty). */
  spike(x0: number, x1: number, y: number, tx: number, ty: number): this {
    const steps = Math.abs(ty - y);
    const dir = ty > y ? 1 : -1;
    for (let k = 0; k <= steps; k++) {
      const t = steps ? k / steps : 1;
      this.span(y + dir * k, x0 + (tx - x0) * t, x1 + (tx - x1) * t);
    }
    return this;
  }
  /** Number of painted pixels in the row. */
  isEdge(x: number, y: number): boolean {
    return this.has(x, y) && (!this.has(x - 1, y) || !this.has(x + 1, y) || !this.has(x, y - 1) || !this.has(x, y + 1));
  }
}

export const pad = (rows: Rows, w: number, h: number): string[] => Array.from({ length: h }, (_, i) => (rows[i] ?? '').padEnd(w, '.').slice(0, w));

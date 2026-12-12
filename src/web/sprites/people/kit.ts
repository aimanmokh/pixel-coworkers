/**
 * Drawing kit for the production people library (M3, docs/CHARACTERS.md).
 *
 * Body frames are TEXT pixel maps like every other Bullpen sprite, but they are assembled from
 * shared parts (head, torso core, arms, legs, props) so a part is drawn once and stays identical
 * across frames. That is what keeps the layers glued: the head is always stamped at the head
 * anchor from anchors.ts, the torso core at the neck anchor, so hair, faces and outfits that use the
 * same anchors land on exactly the same pixels.
 *
 * Coordinates are frame coordinates in the 24x40 body frame (anchor (12, 39) = floor between the
 * feet). At rest the head box (12x10) has its top-left at (6, 5) and the neck point is (12, 15).
 *
 * Stamp characters: '.' = leave the pixel alone, '_' = erase it to transparent, anything else is a
 * palette key that overwrites.
 */

export type Build = 'slim' | 'average' | 'broad';
export type View = 'se' | 'ne';
export type Pt = readonly [x: number, y: number];
export type Rows = readonly string[];

export const FRAME_W = 24;
export const FRAME_H = 40;
export const FEET: Pt = [12, 39];
export const HEAD_REST: Pt = [6, 5];
export const NECK_REST: Pt = [12, 15];
export const BUILDS: readonly Build[] = ['slim', 'average', 'broad'];
export const VIEWS: readonly View[] = ['se', 'ne'];

/** A piece of art placed at a frame position (top-left of `rows`). */
export interface Stamp {
  readonly rows: Rows;
  readonly x: number;
  readonly y: number;
}

export const at = (rows: Rows, x: number, y: number): Stamp => ({ rows, x, y });
export const move = (s: Stamp, dx: number, dy: number): Stamp => ({ rows: s.rows, x: s.x + dx, y: s.y + dy });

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
        if (ch === '.') return;
        const x = s.x + i;
        const y = s.y + j;
        if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
        this.cells[y]![x] = ch === '_' ? '.' : ch;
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
  /** Ground shadow: '*' on the transparent pixels of `y` between x0 and x1. */
  shadow(x0: number, x1: number, y = FRAME_H - 1): this {
    for (let x = x0; x <= x1; x++) if (this.get(x, y) === '.') this.set(x, y, '*');
    return this;
  }
  rows(): string[] {
    return this.cells.map((r) => r.join(''));
  }
}

export const EMPTY_FRAME: Rows = Array.from({ length: FRAME_H }, () => '.'.repeat(FRAME_W));

/** Breathing frame (doc rule): delete waist row 24, add an empty row on top. */
export function breathe(rows: Rows): string[] {
  return ['.'.repeat(rows[0]!.length), ...rows.slice(0, 24), ...rows.slice(25)];
}

/* ------------------------------------------------------------------ head (shared by every build) */

/** Head art as 13-wide stamps; top-left of the stamp = head-box top-left. */
export const HEAD: Record<View, Rows> = {
  se: [
    '...OOOOOO....',
    '..OSSSSSSO...',
    '.OSSSSSSSSO..',
    '.OSSSSSSSSSO.',
    'OSsSSSSSSSSO.',
    'OssSSSSSSSSO.',
    '.OSSSSSSSSsO.',
    '.OSSSSSSSSsO.',
    '..OSSSSSSsO..',
    '...OOOOOOO...',
  ],
  ne: [
    '...OOOOOO....',
    '..OSSSSSSO...',
    '.OSSSSSSSSO..',
    '.OSSSSSSSSSO.',
    '.OSSSSSSSsSSO',
    '.OSSSSSSSssSO',
    '.OsSSSSSSSsO.',
    '.OssSSSSSSsO.',
    '..OssssssSO..',
    '...OOOOOOO...',
  ],
};

export const head = (view: View, [x, y]: Pt): Stamp => at(HEAD[view], x, y);

/* ------------------------------------------------------------------ build geometry */

export interface BuildGeo {
  /** Left column of the screen-left arm stamp (4 wide, its right column is the torso outline). */
  readonly armL: number;
  /** Left column of the screen-right arm stamp (4 wide, its left column is the torso outline). */
  readonly armR: number;
  /** Torso outline columns. */
  readonly coreL: number;
  readonly coreR: number;
  /** Leg interiors (screen-left, screen-right) in px. */
  readonly legW: readonly [number, number];
}

export const GEO: Record<Build, BuildGeo> = {
  slim: { armL: 4, armR: 15, coreL: 7, coreR: 15, legW: [3, 3] },
  average: { armL: 4, armR: 16, coreL: 7, coreR: 16, legW: [3, 4] },
  broad: { armL: 3, armR: 17, coreL: 6, coreR: 17, legW: [4, 5] },
};

/**
 * Torso core at rest: shoulder line (rows 15-16, full width incl. the shoulder caps) and the trunk
 * between the arm lines (rows 17-27: chest, hem row 23, waist row 24, hips, crotch row 27).
 * The arms are separate stamps. Top-left of each stamp is (0, 15) at rest.
 */
const CORE_SE: Record<Build, Rows> = {
  slim: [
    '......OOOOSSsOOOO.......',
    '.....OTTTTTTTTTTTtO.....',
    '.......OTTTTTTTO........',
    '.......OTTTTTTTO........',
    '.......OTTTTTTTO........',
    '.......OTTTTTTtO........',
    '.......OTTTTTTtO........',
    '.......OTTTTTTtO........',
    '.......OtttttttO........',
    '.......OPPPPPPpO........',
    '.......OPPPPPPpO........',
    '.......OPPPPPPpO........',
    '.......OPPPPPPpO........',
  ],
  average: [
    '......OOOOSSsOOOOO......',
    '.....OTTTTTTTTTTTTtO....',
    '.......OTTTTTTTTO.......',
    '.......OTTTTTTTTO.......',
    '.......OTTTTTTTTO.......',
    '.......OTTTTTTTtO.......',
    '.......OTTTTTTTtO.......',
    '.......OTTTTTTTtO.......',
    '.......OttttttttO.......',
    '.......OPPPPPPPpO.......',
    '.......OPPPPPPPpO.......',
    '.......OPPPPPPPpO.......',
    '.......OPPPPPPPpO.......',
  ],
  broad: [
    '.....OOOOOSSsOOOOOO.....',
    '....OTTTTTTTTTTTTTTtO...',
    '......OTTTTTTTTTTO......',
    '......OTTTTTTTTTTO......',
    '......OTTTTTTTTTTO......',
    '......OTTTTTTTTTtO......',
    '......OTTTTTTTTTtO......',
    '......OTTTTTTTTTtO......',
    '......OttttttttttO......',
    '......OPPPPPPPPPpO......',
    '......OPPPPPPPPPpO......',
    '......OPPPPPPPPPpO......',
    '......OPPPPPPPPPpO......',
  ],
};

/** Back view: nape instead of throat, the shirt shade on the near (right) side, the far shoulder darker. */
const NAPE: Record<Build, string> = {
  slim: '......OOOOSssOOOO.......',
  average: '......OOOOSssOOOOO......',
  broad: '.....OOOOOSssOOOOOO.....',
};

export function coreRows(build: Build, view: View): Rows {
  const rows = CORE_SE[build];
  return view === 'se' ? rows : [NAPE[build], ...rows.slice(1)];
}

/** Torso core placed so that its neck point sits at `neck`. */
export const core = (build: Build, view: View, [nx, ny]: Pt): Stamp => at(coreRows(build, view), nx - 12, ny);

/**
 * Upper torso only (shoulders to hem, rows 15-23 at rest) for seated bodies, whose hips and lap
 * are drawn by the seat part.
 */
export const chest = (build: Build, view: View, [nx, ny]: Pt, rows = 9): Stamp => at(coreRows(build, view).slice(0, rows), nx - 12, ny);

/** Hips and crotch only (rows 24-27 at rest), for poses that move the chest alone (bow). */
export const hips = (build: Build, view: View, dy = 0): Stamp => at(coreRows(build, view).slice(9), 0, 24 + dy);

/* ------------------------------------------------------------------ legs */

export interface Leg {
  /** Left outline column per leg row, top to bottom. */
  readonly xs: readonly number[];
  /** First leg row. */
  readonly top: number;
  /** Interior width (P..p). */
  readonly w: number;
  /** low: 2-row shoe + sole (planted, near); high: 1-row shoe + sole; none. */
  readonly shoe: 'low' | 'high' | 'none';
  /** Toe direction for se low shoes: +1 right (se), 0 none (ne). */
  readonly toe?: number;
}

export function legStamp(l: Leg, view: View): Stamp {
  const c = new Canvas();
  l.xs.forEach((x, i) => {
    const y = l.top + i;
    c.set(x, y, 'O');
    for (let k = 0; k < l.w; k++) c.set(x + 1 + k, y, k === l.w - 1 ? 'p' : 'P');
    c.set(x + l.w + 1, y, 'O');
  });
  const x = l.xs[l.xs.length - 1]!;
  const y = l.top + l.xs.length;
  const fill = (xx: number, yy: number, s: string): void => [...s].forEach((ch, i) => c.set(xx + i, yy, ch));
  const toe = l.toe ?? (view === 'se' ? 1 : 0);
  if (l.shoe === 'low') {
    fill(x, y, `O${'B'.repeat(l.w + toe)}O`);
    fill(x, y + 1, `O${'B'.repeat(l.w + toe)}O`);
    fill(x + (toe ? 1 : 0), y + 2, 'O'.repeat(l.w + 1 + (toe ? 1 : 1)));
  } else if (l.shoe === 'high') {
    fill(x, y, `O${'B'.repeat(l.w)}O`);
    fill(x + (view === 'se' ? 1 : 0), y + 1, 'O'.repeat(l.w + (view === 'se' ? 1 : 2)));
  }
  return at(c.rows(), 0, 0);
}

export const flat = (x: number, n: number): number[] => Array.from({ length: n }, () => x);

/* ------------------------------------------------------------------ small helpers */

/** Stamps a list of [x, y, key] pixels. */
export function px(list: ReadonlyArray<readonly [number, number, string]>): Stamp {
  const c = new Canvas();
  for (const [x, y, k] of list) c.set(x, y, k);
  return at(c.rows(), 0, 0);
}

/** Shift a full-frame stamp. */
export const shift = (s: Stamp, dx: number, dy: number): Stamp => move(s, dx, dy);

/** Only the pixels of `front` (for the `-front` layer). */
export function only(list: readonly (Stamp | undefined)[]): string[] {
  return new Canvas().drawAll(list).rows();
}

/**
 * Column operations that turn an average-build part into slim / broad (same width out):
 * slim deletes `del` and pads on the right; broad duplicates `left` (growing leftwards, dropping
 * column 0) and `right` (growing rightwards, dropping the last column). Columns must be interior.
 */
export interface BuildCols {
  readonly del: number;
  readonly left: number;
  readonly right: number;
}

export function forBuild(rows: Rows, build: Build, cols: BuildCols): string[] {
  if (build === 'average') return [...rows];
  if (build === 'slim') return rows.map((r) => `${r.slice(0, cols.del)}${r.slice(cols.del + 1)}.`);
  return rows.map((r) => {
    const a = `${r.slice(1, cols.left + 1)}${r[cols.left]}${r.slice(cols.left + 1)}`;
    // `right` index is unchanged by the left insertion because one column was dropped at 0
    return `${a.slice(0, cols.right + 1)}${a[cols.right]}${a.slice(cols.right + 1, a.length - 1)}`;
  });
}

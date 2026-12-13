import { MAIN_SHELL } from '../core/floors/main';
import type { FloorShell } from '../core/plan-derive';
import type { Rect } from '../core/office';

/**
 * The open site beside the building (its right, +x side, between the back and the street) laid out
 * as a small office garden instead of bare lawn: a paved walk along the building from the pavement,
 * a branch to a little plaza with two benches and flower beds at its corners, box hedges along the
 * street and at the back, planting beds along the walk and a loose grove of trees.
 *
 * Everything is placed from the footprint's right edge, and kept where it never hides the building
 * on screen: a thing at (x, y) stands in front of the right facade's base unless 2x - height/8 is
 * past twice the facade's x, so low planting keeps two tiles off and trees six (see TREE_OFF).
 */

const RIGHT = Math.max(...MAIN_SHELL.outline.map((r) => r.x + r.w - 1));
const BACK = Math.min(...MAIN_SHELL.outline.map((r) => r.y));
const FRONT = Math.max(...MAIN_SHELL.outline.map((r) => r.y + r.h - 1));
/** The walk's first column: past the paved apron round the building, with a strip of lawn. */
const WALK_X = RIGHT + 3;
/** Trees stand at least this far right of the building, so their canopies never cover its side. */
export const TREE_OFF = 8;

const r = (x: number, y: number, w: number, h: number): Rect => ({ x, y, w, h });

/** The plaza, half way along the building's side. */
export const PLAZA: Rect = r(WALK_X + 7, BACK + 22, 6, 6);

/**
 * Rows where the building opens onto the garden: doorway tiles the plan cuts in the right facade
 * (a side door) and the terrace's right-facing garden gates (SITE-09).
 */
function sideOpeningRows(shell: FloorShell): number[] {
  const doors = shell.doorways.filter((d) => d.x === RIGHT).map((d) => d.y);
  const gates = (shell.gates ?? []).filter((g) => g.face === 'right' && g.x === RIGHT).map((g) => g.y);
  return [...new Set([...doors, ...gates])].sort((a, b) => a - b);
}

/** Consecutive rows grouped into [first, last] runs. */
function rowRuns(rows: readonly number[]): [number, number][] {
  const runs: [number, number][] = [];
  for (const y of rows) {
    const last = runs.at(-1);
    if (last && y === last[1] + 1) last[1] = y;
    else runs.push([y, y]);
  }
  return runs;
}

/**
 * Paved paths (ground 'paving'): the walk from the pavement to the back, the branch to the plaza,
 * the plaza, and, for each side door or terrace gate in the right facade, a path from it across the
 * lawn strip to the walk (SITE-09; their places are read from the plan, never assumed here).
 */
export function sitePaths(shell: FloorShell): Rect[] {
  const rows = sideOpeningRows(shell);
  // The walk runs back at least as far as the furthest-back opening, so every link meets it.
  const top = Math.min(BACK + 2, ...rows);
  const base = [r(WALK_X, top, 2, FRONT + 4 - top), r(WALK_X + 2, PLAZA.y + 2, PLAZA.x - (WALK_X + 2), 2), PLAZA];
  const links = rowRuns(rows).map(([from, to]) => r(RIGHT + 2, from, WALK_X - (RIGHT + 2), to - from + 1));
  return [...base, ...links];
}

export const SITE_PATHS: readonly Rect[] = sitePaths(MAIN_SHELL);

export interface GardenPiece {
  readonly name: string;
  readonly x: number;
  readonly y: number;
  readonly frame: number;
  /** Footprint along x (benches and hedges are drawn a tile at a time, beds as one sprite). */
  readonly w: number;
}

/** A run along x drawn a tile at a time: frames for the first, middle and last tiles. */
function runOf(name: string, x: number, y: number, len: number, ends: { first: number; middle: number; last: number }): GardenPiece[] {
  return Array.from({ length: len }, (_, i) => ({ name, x: x + i, y, w: 1, frame: i === 0 ? ends.first : i === len - 1 ? ends.last : ends.middle }));
}

const HEDGE_ENDS = { first: 1, middle: 0, last: 2 } as const;
const BENCH_ENDS = { first: 1, middle: 0, last: 2 } as const;
const bush = (x: number, y: number, frame: number): GardenPiece => ({ name: 'iso-bush-flower', x, y, frame, w: 1 });
const bed = (x: number, y: number): GardenPiece => ({ name: 'iso-planter-long', x, y, frame: 0, w: 3 });
/** Three bushes in an L, in mixed blooms. */
const clump = (x: number, y: number): GardenPiece[] => [bush(x, y, (x + y) % 3), bush(x + 1, y, (x + y + 1) % 3), bush(x, y + 1, (x + y + 2) % 3)];

/** Hedges, benches, beds and bushes, in no particular order (the street sorts them by where they stand). */
export const SITE_PIECES: readonly GardenPiece[] = [
  // Box hedges: along the street behind the pavement (open where the walk comes in), and across the back
  ...runOf('iso-hedge-box', WALK_X + 3, FRONT + 2, 12, HEDGE_ENDS),
  ...runOf('iso-hedge-flower', WALK_X + 3, BACK + 4, 9, HEDGE_ENDS),
  // The plaza: a 4 m bench centred along its back and front edges, facing in (its corners stay clear:
  // bushes there cluttered the hedge ends, SITE-10/11; two lamps flank the way in from the walk)
  ...runOf('iso-bench', PLAZA.x + 1, PLAZA.y + 1, PLAZA.w - 2, BENCH_ENDS),
  ...runOf('iso-bench', PLAZA.x + 1, PLAZA.y + PLAZA.h - 2, PLAZA.w - 2, BENCH_ENDS),
  // A box hedge behind the plaza's back bench, so it sits in a green room
  ...runOf('iso-hedge-box', PLAZA.x, PLAZA.y - 1, PLAZA.w, HEDGE_ENDS),
  // Planting beds along the walk's far side, and bushes at the branch
  bed(WALK_X + 2, BACK + 9), bed(WALK_X + 2, BACK + 15), bed(WALK_X + 2, BACK + 31), bed(WALK_X + 2, BACK + 37),
  bush(WALK_X + 2, PLAZA.y + 1, 1), bush(WALK_X + 2, PLAZA.y + 4, 2),
  // Flowering bushes in loose clumps out on the lawn, under the trees
  ...clump(PLAZA.x + 9, PLAZA.y + 3), ...clump(PLAZA.x + 3, PLAZA.y + 10), ...clump(PLAZA.x + 13, PLAZA.y - 6), ...clump(PLAZA.x - 1, PLAZA.y - 12),
];

export interface GardenLight {
  readonly kind: 'bollard' | 'lamp';
  readonly x: number;
  readonly y: number;
}

/** Bollards stand this far apart along the walk. */
const BOLLARD_SPAN = 6;

/** Tiles along the walk's far side that a bollard may take: lawn, not a bed, bush or the branch. */
function bollardFree(x: number, y: number): boolean {
  const onPiece = SITE_PIECES.some((g) => g.y === y && x >= g.x && x < g.x + g.w);
  const onPath = SITE_PATHS.some((p) => x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h);
  return !onPiece && !onPath;
}

/** Bollards down the walk's far side from the street, every BOLLARD_SPAN tiles (a tile or two off when that one is taken). */
function bollards(): GardenLight[] {
  const x = WALK_X + 2;
  const out: GardenLight[] = [];
  for (let y = FRONT + 1; y > BACK + 3; ) {
    // Nearer the last one first, so a taken tile never stretches the gap past the span.
    const at = [y, y + 1, y + 2, y + 3, y - 1, y - 2].find((yy) => bollardFree(x, yy));
    if (at === undefined) break;
    out.push({ kind: 'bollard', x, y: at });
    y = at - BOLLARD_SPAN;
  }
  return out;
}

/**
 * Lights for the garden at night (SITE-02): low bollards along the walk and two lamps flanking the
 * plaza's way in, each with a pool of light on the ground (iso-light), so the garden never sinks
 * into black after dark.
 */
export const GARDEN_LIGHTS: readonly GardenLight[] = [
  ...bollards(),
  { kind: 'lamp', x: PLAZA.x, y: PLAZA.y },
  { kind: 'lamp', x: PLAZA.x, y: PLAZA.y + PLAZA.h - 1 },
];

/**
 * A loose grove round the plaza and toward the street. No tree stands in the screen column of a
 * clump or bed just in front of or behind it, so no canopy swallows a flower bed and no bush hides
 * a trunk (SITE-01).
 */
export const SITE_TREES: readonly { readonly x: number; readonly y: number; readonly pit: false }[] = [
  [TREE_OFF + 1, 7], [TREE_OFF + 6, 11], [TREE_OFF + 12, 18], [TREE_OFF + 16, 25], [TREE_OFF + 11, 22], [TREE_OFF + 11, 42],
  [TREE_OFF + 20, 33], [TREE_OFF + 7, 39], [TREE_OFF + 14, 36], [TREE_OFF + 20, 25],
].map(([dx, dy]) => ({ x: RIGHT + dx!, y: BACK + dy!, pit: false as const }));

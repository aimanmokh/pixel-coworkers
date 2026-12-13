import { FLOORS, onPlanApplied } from '../core/building';
import type { FloorShell } from '../core/plan-derive';
import type { Rect } from '../core/office';

/**
 * The open site beside the building (its right, +x side, between the back and the street) laid out
 * as a small office garden instead of bare lawn: a paved walk along the building from the pavement,
 * a branch to a little plaza with two benches and flower beds at its corners, box hedges along the
 * street and at the back, planting beds along the walk and a loose grove of trees.
 *
 * Everything is placed from the footprint's right edge, back and front, and kept where it never
 * hides the building on screen: a thing at (x, y) stands in front of the right facade's base unless
 * 2x - height/8 is past twice the facade's x, so low planting keeps two tiles off and trees six (see
 * TREE_OFF). The garden is re-derived whenever the office is (any footprint, any orientation): a
 * shallow building gets its plaza further back, and anything that would land past the street hedge,
 * on a path or on another piece is left out.
 */

/** The building's edges the garden is laid out from. */
export type GardenSite = Pick<FloorShell, 'outline' | 'doorways' | 'gates'>;

/** Trees stand at least this far right of the building, so their canopies never cover its side. */
export const TREE_OFF = 8;
/** The plaza's offset from the back for the shipped office's 42-tile depth; shallower sites pull it in. */
const PLAZA_BACK = 22;

const r = (x: number, y: number, w: number, h: number): Rect => ({ x, y, w, h });

interface Edges {
  readonly right: number;
  readonly back: number;
  readonly front: number;
  /** The walk's first column: past the paved apron round the building, with a strip of lawn. */
  readonly walkX: number;
  readonly plaza: Rect;
}

function edgesOf(site: Pick<GardenSite, 'outline'>): Edges {
  const right = Math.max(...site.outline.map((q) => q.x + q.w - 1));
  const back = Math.min(...site.outline.map((q) => q.y));
  const front = Math.max(...site.outline.map((q) => q.y + q.h - 1));
  const walkX = right + 3;
  const depth = front - back + 1;
  const plazaY = back + Math.max(0, Math.min(PLAZA_BACK, depth - 20));
  return { right, back, front, walkX, plaza: r(walkX + 7, plazaY, 6, 6) };
}

/**
 * Rows where the building opens onto the garden: doorway tiles the plan cuts in the right facade
 * (a side door) and the terrace's right-facing garden gates (SITE-09).
 */
function sideOpeningRows(site: GardenSite, right: number): number[] {
  const doors = site.doorways.filter((d) => d.x === right).map((d) => d.y);
  const gates = (site.gates ?? []).filter((g) => g.face === 'right' && g.x === right).map((g) => g.y);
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
export function sitePaths(site: GardenSite): Rect[] {
  const { right, back, front, walkX, plaza } = edgesOf(site);
  const rows = sideOpeningRows(site, right);
  // The walk runs back at least as far as the furthest-back opening, so every link meets it.
  const top = Math.min(back + 2, ...rows);
  const base = [r(walkX, top, 2, front + 4 - top), r(walkX + 2, plaza.y + 2, plaza.x - (walkX + 2), 2), plaza];
  const links = rowRuns(rows).map(([from, to]) => r(right + 2, from, walkX - (right + 2), to - from + 1));
  return [...base, ...links];
}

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

/** Hedges, benches, beds and bushes as designed, before anything that does not fit is left out. */
function plannedPieces({ back, front, walkX, plaza }: Edges): GardenPiece[] {
  return [
    // Box hedges: along the street behind the pavement (open where the walk comes in), and across the back
    ...runOf('iso-hedge-box', walkX + 3, front + 2, 12, HEDGE_ENDS),
    ...runOf('iso-hedge-flower', walkX + 3, back + 4, 9, HEDGE_ENDS),
    // The plaza: a 4 m bench centred along its back and front edges, facing in (its corners stay clear:
    // bushes there cluttered the hedge ends, SITE-10/11; two lamps flank the way in from the walk)
    ...runOf('iso-bench', plaza.x + 1, plaza.y + 1, plaza.w - 2, BENCH_ENDS),
    ...runOf('iso-bench', plaza.x + 1, plaza.y + plaza.h - 2, plaza.w - 2, BENCH_ENDS),
    // A box hedge behind the plaza's back bench, so it sits in a green room
    ...runOf('iso-hedge-box', plaza.x, plaza.y - 1, plaza.w, HEDGE_ENDS),
    // Planting beds along the walk's far side, and bushes at the branch
    bed(walkX + 2, back + 9), bed(walkX + 2, back + 15), bed(walkX + 2, back + 31), bed(walkX + 2, back + 37),
    bush(walkX + 2, plaza.y + 1, 1), bush(walkX + 2, plaza.y + 4, 2),
    // Flowering bushes in loose clumps out on the lawn, under the trees
    ...clump(plaza.x + 9, plaza.y + 3), ...clump(plaza.x + 3, plaza.y + 10), ...clump(plaza.x + 13, plaza.y - 6), ...clump(plaza.x - 1, plaza.y - 12),
  ];
}

const inside = (q: Rect, x: number, y: number): boolean => x >= q.x && x < q.x + q.w && y >= q.y && y < q.y + q.h;
const tilesOf = (g: GardenPiece): string[] => Array.from({ length: g.w }, (_, i) => `${g.x + i},${g.y}`);

/**
 * The pieces that fit: on the site (from a tile behind the back to the street hedge's row), off the
 * paths unless they are benches (which stand on the plaza), and never two on a tile (first wins).
 */
function fittingPieces(e: Edges, paths: readonly Rect[]): GardenPiece[] {
  const taken = new Set<string>();
  const onPath = (x: number, y: number): boolean => paths.some((p) => inside(p, x, y));
  const inPlaza = (x: number, y: number): boolean => inside(e.plaza, x, y);
  return plannedPieces(e).filter((g) => {
    const xs = Array.from({ length: g.w }, (_, i) => g.x + i);
    const street = g.y === e.front + 2 && g.name === 'iso-hedge-box';
    if (g.y < e.back - 1 || (g.y > e.front && !street)) return false;
    const bench = g.name === 'iso-bench';
    if (xs.some((x) => (bench ? !inPlaza(x, g.y) : onPath(x, g.y))) || tilesOf(g).some((t) => taken.has(t))) return false;
    tilesOf(g).forEach((t) => taken.add(t));
    return true;
  });
}

export interface GardenLight {
  readonly kind: 'bollard' | 'lamp';
  readonly x: number;
  readonly y: number;
}

/** Bollards stand this far apart along the walk. */
const BOLLARD_SPAN = 6;

/** Bollards down the walk's far side from the street, every BOLLARD_SPAN tiles (a tile or two off when that one is taken). */
function bollards(e: Edges, free: (x: number, y: number) => boolean): GardenLight[] {
  const x = e.walkX + 2;
  const out: GardenLight[] = [];
  for (let y = e.front + 1; y > e.back + 3; ) {
    // Nearer the last one first, so a taken tile never stretches the gap past the span.
    const at = [y, y + 1, y + 2, y + 3, y - 1, y - 2].find((yy) => yy <= e.front + 1 && free(x, yy));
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
function lightsOf(e: Edges, paths: readonly Rect[], pieces: readonly GardenPiece[]): GardenLight[] {
  const onPiece = (x: number, y: number): boolean => pieces.some((g) => g.y === y && x >= g.x && x < g.x + g.w);
  const free = (x: number, y: number): boolean => !onPiece(x, y) && !paths.some((p) => inside(p, x, y));
  const plaza: GardenLight[] = [{ kind: 'lamp', x: e.plaza.x, y: e.plaza.y }, { kind: 'lamp', x: e.plaza.x, y: e.plaza.y + e.plaza.h - 1 }];
  return [...bollards(e, free), ...plaza.filter((l) => !onPiece(l.x, l.y))];
}

export interface SiteTree {
  readonly x: number;
  readonly y: number;
  readonly pit: false;
}

const TREE_SPOTS: readonly (readonly [number, number])[] = [
  [TREE_OFF + 1, 7], [TREE_OFF + 6, 11], [TREE_OFF + 12, 18], [TREE_OFF + 16, 25], [TREE_OFF + 11, 22], [TREE_OFF + 11, 42],
  [TREE_OFF + 20, 33], [TREE_OFF + 7, 39], [TREE_OFF + 14, 36], [TREE_OFF + 20, 25],
];

/** A tree whose screen column is within 3 of a low piece's covers it or has its trunk hidden (SITE-01). */
function crowds(t: SiteTree, g: GardenPiece): boolean {
  if (g.name !== 'iso-bush-flower' && g.name !== 'iso-planter-long') return false;
  return Array.from({ length: g.w }, (_, i) => g.x + i).some((x) => {
    const dc = t.x - t.y - (x - g.y);
    const dd = t.x + t.y - (x + g.y);
    return Math.abs(dc) < 3 && dd < 16 && dd > -4;
  });
}

/**
 * A loose grove round the plaza and toward the street, on the lawn behind the street hedge. No
 * tree stands in the screen column of a clump or bed just in front of or behind it, so no canopy
 * swallows a flower bed and no bush hides a trunk (SITE-01).
 */
function treesOf(e: Edges, paths: readonly Rect[], pieces: readonly GardenPiece[]): SiteTree[] {
  const taken = new Set(pieces.flatMap(tilesOf));
  return TREE_SPOTS.map(([dx, dy]) => ({ x: e.right + dx!, y: e.back + dy!, pit: false as const })).filter(
    (t) => t.y <= e.front + 1 && !taken.has(`${t.x},${t.y}`) && !paths.some((p) => inside(p, t.x, t.y)) && !pieces.some((g) => crowds(t, g)),
  );
}

export interface Garden {
  readonly plaza: Rect;
  readonly paths: readonly Rect[];
  readonly pieces: readonly GardenPiece[];
  readonly lights: readonly GardenLight[];
  readonly trees: readonly SiteTree[];
}

/** The whole garden for a building: paths, planting, lights and trees. Pure. */
export function gardenFor(site: GardenSite): Garden {
  const e = edgesOf(site);
  const paths = sitePaths(site);
  const pieces = fittingPieces(e, paths);
  return { plaza: e.plaza, paths, pieces, lights: lightsOf(e, paths, pieces), trees: treesOf(e, paths, pieces) };
}

/** The plaza, half way along the building's side (nearer the back on a shallow building). */
export let PLAZA: Rect;
export let SITE_PATHS: readonly Rect[];
/** Hedges, benches, beds and bushes, in no particular order (the street sorts them by where they stand). */
export let SITE_PIECES: readonly GardenPiece[];
export let GARDEN_LIGHTS: readonly GardenLight[];
export let SITE_TREES: readonly SiteTree[];

function adopt(g: Garden): void {
  PLAZA = g.plaza;
  SITE_PATHS = g.paths;
  SITE_PIECES = g.pieces;
  GARDEN_LIGHTS = g.lights;
  SITE_TREES = g.trees;
}

adopt(gardenFor(FLOORS[0]!));
onPlanApplied((plan) => adopt(gardenFor(plan)));

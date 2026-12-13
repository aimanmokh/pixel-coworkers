import type { FloorPlan } from './floorplan';
import { wallSegments, type FurnitureKind, type Rect } from './office';

/**
 * What stands between the camera and a spot on the floor (PPL-03, ENG-08, BACK-08, FRONT-06).
 * In the 2:1 view a thing `h` px tall hides the floor behind it: a floor point P is covered when
 * walking from P toward the camera, along (+1, +1), meets the thing's footprint within h / 16
 * tiles (each tile of that walk is 16 screen px up). Pure tile geometry, so the room names can be
 * placed and tested without the art.
 */

export type Box = readonly [x0: number, y0: number, x1: number, y1: number];

export interface Occluder {
  readonly box: Box;
  /** Screen px it stands above the floor. */
  readonly px: number;
}

/** Screen px of upward travel per tile walked along (+1, +1). */
const PX_PER_TILE = 16;
/** Slack round every footprint (a pixel of outline or shadow). */
const PAD = 1 / 16;

/**
 * How tall each piece stands (px above its north corner), rounded up from its sprite; a test keeps
 * these at least as tall as the art. Unknown kinds count as tall. Flat things hide nothing.
 */
export const STAND_PX: Partial<Record<FurnitureKind, number>> = {
  rug: 0, mat: 0, whiteboard: 0, podGlass: 0, bench: 6, staffChair: 18, bossChair: 18, guestChair: 18,
  dogbed: 4, parcels: 6, umbrellaStand: 9, bin: 11, coffeeTable: 13, credenza: 15, recycleBins: 15,
  bistroTable: 14, huddleTable: 14, canteenTable: 15, table: 17, planter: 14, pingpong: 17,
  beanbag: 17, sofaBack: 16, bookstack: 19, lounger: 19, pod: 19, bossDesk: 20, deskBack: 22,
  reception: 26, printer: 22, sofa: 23, armchair: 23, sortingCounter: 23, cooler: 26, desk: 27,
  kiosk: 27, mailDesk: 27, studyDesk: 28, archive: 29, coatrack: 29, cabinet: 31,
  archiveRow: 32, floorLamp: 30, materialShelf: 33, mail: 35, plant: 35, lockers: 36, terminal: 37,
  coffee: 37, fridge: 39, rack: 40, vending: 40, coolingCabinet: 40, bookcase: 40, shelf: 40,
  easel: 40, tvStand: 42, arcade: 42, drawingDesk: 42, terraceTable: 45, logoWall: 46, pergola: 56,
};
const DEFAULT_PX = 42;
/** A desk's or table's chair (the tallest chair art, rounded up). */
export const CHAIR_PX = 19;
/** Cut-away walls, facade and glass partitions (LOW_WALL_H) with their cap. */
export const WALL_PX = 29;
/** The revolving street door. */
const DOOR_PX = 42;

const tile = (x: number, y: number): Box => [x, y, x + 1, y + 1];
const rectBox = (r: Rect): Box => [r.x, r.y, r.x + r.w, r.y + r.h];

/** The wall plane through a wall tile, a little thicker than drawn. */
function wallBox(x: number, y: number, axis: 'x' | 'y'): Box {
  return axis === 'x' ? [x - 0.1, y + 0.38, x + 1.1, y + 0.62] : [x + 0.38, y - 0.1, x + 0.62, y + 1.1];
}

/** Everything on a floor that stands up, walls and the street front included. */
export function occluders(plan: FloorPlan): Occluder[] {
  const out: Occluder[] = [];
  for (const f of plan.furniture) {
    const px = STAND_PX[f.kind] ?? DEFAULT_PX;
    if (px > 0) out.push({ box: rectBox(f.rect), px });
  }
  for (const s of [...plan.seats, ...plan.desks.map((d) => d.seat)]) out.push({ box: tile(s.x, s.y), px: CHAIR_PX });
  for (const w of wallSegments(plan.wallRuns, plan.doorways)) if (!w.door) out.push({ box: wallBox(w.x, w.y, w.axis), px: WALL_PX });
  if (plan.entrance) out.push({ box: [plan.entrance.x - 1, plan.entrance.y, plan.entrance.x + 2, plan.entrance.y + 1], px: DOOR_PX });
  return [...out, ...outsideRing(plan)];
}

/** Tiles just outside the footprint: the facade on the edge between them and the floor. */
function outsideRing(plan: FloorPlan): Occluder[] {
  const inside = (x: number, y: number): boolean => plan.outline.some((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
  const ring = new Map<string, Occluder>();
  for (const r of plan.outline) {
    for (let y = r.y - 1; y <= r.y + r.h; y++) {
      for (let x = r.x - 1; x <= r.x + r.w; x++) if (!inside(x, y)) ring.set(`${x},${y}`, { box: tile(x, y), px: WALL_PX });
    }
  }
  return [...ring.values()];
}

/** Does walking from (px, py) toward the camera meet this occluder below its top? */
export function hides(o: Occluder, px: number, py: number): boolean {
  const [x0, y0, x1, y1] = o.box;
  const enter = Math.max(x0 - PAD - px, y0 - PAD - py, 0);
  const leave = Math.min(x1 + PAD - px, y1 + PAD - py);
  return enter < leave && enter <= o.px / PX_PER_TILE;
}

/** Occluders that could hide anything inside `area` (tile box): those at most 4 tiles in front. */
export function near(all: readonly Occluder[], area: Box): Occluder[] {
  const [x0, y0, x1, y1] = area;
  return all.filter((o) => o.box[2] > x0 - 0.5 && o.box[3] > y0 - 0.5 && o.box[0] < x1 + 4 && o.box[1] < y1 + 4);
}

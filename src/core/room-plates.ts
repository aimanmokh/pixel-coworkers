import type { FloorPlan } from './floorplan';
import { wallSegments, type WallTile } from './office';
import { hides, type Occluder } from './room-sign-cover';

/**
 * A room too full for its name on the floor gets a name plate on the wall beside its door instead
 * (PPL-03, FRONT-06): small light capitals on a dark plate, on the wall face the camera sees, at
 * about shoulder height. Of the spots either side of each of the room's doorways, the first one
 * that a whole stretch of wall holds and nothing stands in front of wins.
 */

export interface PlateSpot {
  /** Floor point at the foot of the plate's centre, on the camera-facing face of the wall. */
  readonly x: number;
  readonly y: number;
  /** The wall's axis: 'x' (a +y face) or 'y' (a +x face). */
  readonly axis: 'x' | 'y';
  /** Screen px from the floor to the plate's bottom edge. */
  readonly foot: number;
}

/** The tiny font's advance and height (web/tiny-font), the plate's padding, and its height up the wall. */
export const PLATE_ADVANCE = 4;
export const PLATE_GLYPH = 5;
const PAD = 2;
export const PLATE_FOOT = 7;
/**
 * Where something in front would hide a plate on the wall, it hangs high instead: from 1.85 m, over
 * the cut-away wall's top and head height, as the mail room's blade sign does (1.8 to 2.35 m).
 */
export const PLATE_HIGH = 36;
/** Longest line on a plate, in characters. */
const LINE_MAX = 7;
/** Gap between the door frame and the plate, in tiles. */
const JAMB_GAP = 0.2;
/** How far from a door (tiles, beyond half the plate) a plate on the room's outside face may hang. */
const DOOR_REACH = 1.5;
/** How far a plate over a door may reach past its opening onto the jambs, in tiles. */
const HEADER_SPARE = 0.4;
/** A plate low on the wall reads as part of the room; one hung high only where the low one is hidden. */
const HIGH_COST = 10;
/** The camera-facing side of a wall plane through the middle of its tile. */
const FACE = 0.72;

/** The plate's text in lines: words joined while a line stays short. */
export function plateLines(name: string): string[] {
  const lines: string[] = [];
  for (const word of name.toUpperCase().split(/\s+/)) {
    const last = lines[lines.length - 1];
    if (last !== undefined && last.length + 1 + word.length <= LINE_MAX) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines;
}

/** The plate's size in screen px: along the wall and up it. */
export function plateSize(name: string): { w: number; h: number } {
  const lines = plateLines(name);
  const w = Math.max(...lines.map((l) => l.length * PLATE_ADVANCE - 1)) + PAD * 2;
  return { w, h: lines.length * (PLATE_GLYPH + 1) - 1 + PAD * 2 };
}

/** Interior wall tiles round the room, doors included, each with the room on one side of it. */
function roomWalls(walls: readonly WallTile[], inRoom: (x: number, y: number) => boolean): WallTile[] {
  return walls.filter((w) => (w.axis === 'x' ? inRoom(w.x, w.y - 1) || inRoom(w.x, w.y + 1) : inRoom(w.x - 1, w.y) || inRoom(w.x + 1, w.y)));
}

const alongOf = (w: { x: number; y: number; axis: 'x' | 'y' }): number => (w.axis === 'x' ? w.x : w.y);
const lineOf = (w: { x: number; y: number; axis: 'x' | 'y' }): number => (w.axis === 'x' ? w.y : w.x);

/** Every spot on the room's walls (running on along the same wall past it) a plate `len` tiles long fits, clear of door frames and wall ends. */
function wallSpots(mine: readonly WallTile[], walls: readonly WallTile[], len: number): PlateSpot[] {
  const solid = new Set(walls.filter((w) => !w.door).map((w) => `${w.axis}:${lineOf(w)}:${alongOf(w)}`));
  const spots: PlateSpot[] = [];
  for (const w of mine) {
    if (w.door) continue;
    for (const q of [0, 0.25, 0.5, 0.75]) {
      const mid = alongOf(w) + q;
      const [a, b] = [mid - len / 2 - JAMB_GAP, mid + len / 2 + JAMB_GAP];
      let fits = true;
      for (let t = Math.floor(a); t < Math.ceil(b) && fits; t++) fits = solid.has(`${w.axis}:${lineOf(w)}:${t}`);
      if (fits) for (const foot of [PLATE_FOOT, PLATE_HIGH]) spots.push(w.axis === 'x' ? { x: mid, y: lineOf(w) + FACE, axis: 'x', foot } : { x: lineOf(w) + FACE, y: mid, axis: 'y', foot });
    }
  }
  return spots;
}

/** A plate hung high over each of the room's doorways wide enough for it, like a sign over a door. */
function headerSpots(mine: readonly WallTile[], len: number): PlateSpot[] {
  const doors = mine.filter((w) => w.door);
  const spots: PlateSpot[] = [];
  for (const d of doors) {
    const key = (n: number): string => `${d.axis}:${lineOf(d)}:${n}`;
    const here = new Set(doors.map((o) => `${o.axis}:${lineOf(o)}:${alongOf(o)}`));
    if (here.has(key(alongOf(d) - 1))) continue;
    let end = alongOf(d) + 1;
    while (here.has(key(end))) end++;
    if (end - alongOf(d) + HEADER_SPARE < len) continue;
    const mid = (alongOf(d) + end) / 2;
    spots.push(d.axis === 'x' ? { x: mid, y: lineOf(d) + FACE, axis: 'x', foot: PLATE_HIGH } : { x: lineOf(d) + FACE, y: mid, axis: 'y', foot: PLATE_HIGH });
  }
  return spots;
}

/** How many sample points of the plate (along its foot line, bottom to top) something stands in front of. */
function hidden(spot: PlateSpot, len: number, h: number, all: readonly Occluder[]): number {
  let n = 0;
  for (let s = -len / 2; s <= len / 2 + 1e-9; s += len / 8) {
    const [x, y] = spot.axis === 'x' ? [spot.x + s, spot.y] : [spot.x, spot.y + s];
    for (const z of [spot.foot, spot.foot + h / 2, spot.foot + h]) if (all.some((o) => hides({ ...o, px: o.px - z }, x, y))) n++;
  }
  return n;
}

/**
 * Where the room's name plate goes: of the fair spots on its walls, the least hidden (none, unless
 * the room is packed), then the nearest a door. Null when the room has no wall to hang it on.
 */
export function plateSpot(plan: FloorPlan, name: string, inRoom: (x: number, y: number) => boolean, all: readonly Occluder[]): PlateSpot | null {
  const walls = wallSegments(plan.wallRuns, plan.doorways);
  const mine = roomWalls(walls, inRoom);
  const doors = mine.filter((w) => w.door).map((d) => (d.axis === 'x' ? [d.x + 0.5, d.y + FACE] : [d.x + FACE, d.y + 0.5]));
  const { w, h } = plateSize(name);
  const len = w / 16;
  const toDoor = (s: PlateSpot): number => Math.min(99, ...doors.map(([dx, dy]) => Math.hypot(s.x - dx!, s.y - dy!)));
  // A face looking out of the room names it only as a door plate, right by the door.
  const inward = (s: PlateSpot): boolean => (s.axis === 'x' ? inRoom(Math.floor(s.x), Math.floor(s.y) + 1) : inRoom(Math.floor(s.x) + 1, Math.floor(s.y)));
  const fair = [...wallSpots(mine, walls, len), ...headerSpots(mine, len)].filter((s) => inward(s) || toDoor(s) <= len / 2 + DOOR_REACH);
  const scored = fair.map((s) => ({ s, cost: hidden(s, len, h, all) * 100 + toDoor(s) + (s.foot === PLATE_HIGH ? HIGH_COST : 0) }));
  return scored.sort((p, q) => p.cost - q.cost)[0]?.s ?? null;
}

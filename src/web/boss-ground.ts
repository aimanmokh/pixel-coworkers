import { DESKS, DOOR, FLOORS, GRID, insideFloor, onPlanApplied } from '../core/building';
import type { Grid, Tile } from '../core/path';
import { HORIZON } from './iso-atmosphere';
import { frameSpan, groundPoint, ISO_H, ISO_W } from './iso-proj';
import { GARDEN_LIGHTS, SITE_PIECES } from './site-garden';
import { BEACONS, BIKE_RACKS, BUILDING, FAR_PAVEMENT, groundKind, KERB_Y, LAMPS, SHELTER, SIGN, STREET_PROPS, TREES } from './street-layout';

/**
 * Everywhere the boss may walk (Walk as Boss): the office floor, and through the street door the
 * ground outside it, as one tile grid. Outside is open ground (paving, pavement, lawn) short of the
 * far hedge, less the street and garden furniture; the road is shut except on the zebra; a strip
 * along the building's walls is shut except in front of the door, so the door is the only way
 * through; and so is ground the building hides or the picture cuts off. Only what can be reached
 * from the door counts. Worked out once per applied plan, from the street as it is laid out.
 */

export interface BossGround {
  /** The whole site, for findPath: `origin` is left of and above the office. */
  readonly grid: Grid;
  /** Open to the boss: office floor that is not a chair, or open ground outside. */
  passable(x: number, y: number): boolean;
}

const key = (x: number, y: number): string => `${x},${y}`;

/** Rows past the building's front that the shut strip along the walls takes. */
const WALL_STRIP = 1;
/** Tiles up the screen that the building's tall walls hide: 16 px a tile, walls 54 px. */
const HIDDEN_TILES = 3;
/** Feet stay this far inside the picture's sides and below the horizon (px), so the whole figure shows. */
const EDGE_PX = 24;

/** In front of the street door (two tiles wide), out past the strip along the wall. */
export function doorApproach(x: number, y: number): boolean {
  return (x === DOOR.x || x === DOOR.x + 1) && y > DOOR.y && y <= DOOR.y + WALL_STRIP && !insideFloor(x, y);
}

/** The strip along the outside of the walls: shut, so nobody steps through the glazing or stands in it. */
export function besideWall(x: number, y: number): boolean {
  if (insideFloor(x, y) || doorApproach(x, y)) return false;
  for (let dy = -WALL_STRIP; dy <= WALL_STRIP; dy++) for (let dx = -WALL_STRIP; dx <= WALL_STRIP; dx++) if (insideFloor(x + dx, y + dy)) return true;
  return false;
}

/** Someone standing here would be behind the building on screen. */
function hidden(x: number, y: number): boolean {
  if (y < BUILDING.y0) return true;
  return Array.from({ length: HIDDEN_TILES }, (_, i) => i + 1).some((t) => insideFloor(x + t, y + t));
}

function inPicture(x: number, y: number): boolean {
  const [sx, sy] = groundPoint(x + 0.5, y + 0.5);
  return sx >= EDGE_PX && sx <= ISO_W - EDGE_PX && sy >= HORIZON + EDGE_PX && sy <= ISO_H - EDGE_PX / 2;
}

/** The tiles of the street and garden furniture: nobody walks through these. */
function furnitureTiles(): Set<string> {
  const run = (x: number, y: number, w: number): string[] => Array.from({ length: w }, (_, i) => key(x + i, y));
  const shelterRows = Array.from({ length: Math.ceil(SHELTER.y + SHELTER.h) - Math.floor(SHELTER.y) }, (_, i) => Math.floor(SHELTER.y) + i);
  return new Set([
    ...TREES.map((t) => key(t.x, t.y)),
    ...[...LAMPS, ...BEACONS].map(([x, y]) => key(x, y)),
    ...STREET_PROPS.map(([, x, y]) => key(x, y)),
    ...BIKE_RACKS.map((x) => key(x, KERB_Y)),
    ...GARDEN_LIGHTS.map((l) => key(l.x, l.y)),
    ...SITE_PIECES.flatMap((g) => run(g.x, g.y, g.w)),
    ...shelterRows.flatMap((y) => run(SHELTER.x, y, SHELTER.w)),
    key(SIGN.x, SIGN.y),
  ]);
}

/** Open ground outside, reachable or not. */
function openGround(furniture: ReadonlySet<string>): (x: number, y: number) => boolean {
  return (x, y) => {
    if (insideFloor(x, y)) return false;
    if (doorApproach(x, y)) return true;
    return y <= FAR_PAVEMENT.to && groundKind(x, y) !== 'road' && !furniture.has(key(x, y)) && !besideWall(x, y) && !hidden(x, y) && inPicture(x, y);
  };
}

const STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

/** Every open tile outside that is a walk from the street door. */
function reachedOutside(open: (x: number, y: number) => boolean): Set<string> {
  const seen = new Set<string>();
  const queue: Tile[] = [{ x: DOOR.x, y: DOOR.y }];
  for (let i = 0; i < queue.length; i++) {
    for (const [dx, dy] of STEPS) {
      const n = { x: queue[i]!.x + dx, y: queue[i]!.y + dy };
      if (seen.has(key(n.x, n.y)) || !open(n.x, n.y)) continue;
      seen.add(key(n.x, n.y));
      queue.push(n);
    }
  }
  return seen;
}

/** The office and the picture's ground in one box of tiles. */
function siteBox(): { origin: Tile; w: number; h: number } {
  const x0 = Math.min(0, Math.floor(frameSpan(0).from));
  const x1 = Math.max(GRID.w, Math.ceil(frameSpan(0).to));
  return { origin: { x: x0, y: 0 }, w: x1 - x0 + 1, h: Math.max(GRID.h, FAR_PAVEMENT.to + 1) };
}

function build(): BossGround {
  const { origin, w, h } = siteBox();
  const outside = reachedOutside(openGround(furnitureTiles()));
  const chairs = new Set([...FLOORS[0]!.seats, ...DESKS.map((d) => d.seat)].map((s) => key(s.x, s.y)));
  const open = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = origin.x; x < origin.x + w; x++) {
      const ok = insideFloor(x, y) ? !GRID.blocked(x, y) && !chairs.has(key(x, y)) : outside.has(key(x, y));
      open[y * w + x - origin.x] = ok ? 1 : 0;
    }
  }
  const passable = (x: number, y: number): boolean => x >= origin.x && y >= 0 && x < origin.x + w && y < h && open[y * w + x - origin.x] === 1;
  return { grid: { w, h, origin, blocked: (x, y) => !passable(x, y) }, passable };
}

let ground: BossGround | null = null;
onPlanApplied(() => {
  ground = null;
});

/** The site as it stands now. */
export function bossGround(): BossGround {
  ground ??= build();
  return ground;
}

/** Is this point (tiles, fractional) outside the building? */
export function isOutside(p: { readonly x: number; readonly y: number }): boolean {
  return !insideFloor(Math.floor(p.x), Math.floor(p.y));
}

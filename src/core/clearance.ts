import { WALL_ROWS, wallSegments, type FurnitureKind, type Slot } from './office';
import type { Tile } from './path';
import { expandPiece, pieceRect, PIECES, podRing, type ExpandedPiece, type PlacedPiece } from './pieces';
import { planFromPieces, rectTiles, type FloorShell } from './plan-derive';
import type { LayoutIssue } from './layout-check';
import { frontIssues, roofIssues, walkwayIssues } from './clearance-lines';

/**
 * Clearances (judge item A3): what the tile grid alone cannot see. Each piece has a body, the part
 * of its tiles the drawing really fills; bodies keep 0.25 tile off walls, glass and the slab edge
 * (pieces made to stand against a wall may touch one); every chair keeps half a tile free behind
 * it so it can be pulled out; chairs and tables inside a round glass pod stay inside the glass; and
 * people never stand in a doorway or on top of each other.
 */

type Box = readonly [x0: number, y0: number, x1: number, y1: number];
interface Obstacle {
  readonly box: Box;
  readonly what: string;
}

/** Clear space a free-standing body keeps from walls, glass and the slab edge. */
export const WALL_GAP = 0.25;
/** Free space behind a chair. */
export const CHAIR_BACK = 0.5;
/** How far inside a pod's glass its chairs stay. */
export const POD_GAP = 0.35;

/** How far each kind's drawing sits inside its tiles (the rest is margin), in tiles. */
const BODY_INSET: Partial<Record<FurnitureKind, number>> = {
  plant: 0.25, planter: 0.25, floorLamp: 0.3, coatrack: 0.3, cooler: 0.25, beanbag: 0.15, bookstack: 0.25,
  huddleTable: 0.15, bistroTable: 0.2, terraceTable: 0.1, roundTable: 0.1, armchair: 0.1, dogbed: 0.15,
  parcels: 0.2, recycleBins: 0.2, pod: 0, umbrellaStand: 0.3, bin: 0.3,
};
const DEFAULT_INSET = 0.1;
const SEAT_INSET = 0.15;

/** Pieces made to back onto a wall (shelving, counters, machines): they may touch one, never cross it. */
const WALL_MOUNT: ReadonlySet<FurnitureKind> = new Set<FurnitureKind>([
  'shelf', 'cabinet', 'bookcase', 'lockers', 'coffee', 'vending', 'fridge', 'cooler', 'archiveRow', 'mail', 'printer',
  'credenza', 'tvStand', 'coolingCabinet', 'rack', 'kiosk', 'arcade', 'easel', 'materialShelf', 'logoWall', 'sortingCounter',
  'drawingDesk', 'sofa', 'planter', 'bookstack', 'parcels', 'recycleBins', 'umbrellaStand', 'bin', 'dogbed', 'desk', 'deskBack', 'terminal', 'studyDesk', 'archive', 'mailDesk', 'bench',
]);
/** Floor decals and markers: no body. */
const NO_BODY: ReadonlySet<FurnitureKind> = new Set<FurnitureKind>(['whiteboard', 'rug', 'mat', 'pergola']);

const key = (t: Tile): string => `${t.x},${t.y}`;
const where = (p: PlacedPiece): string => `${PIECES[p.kind].label} at ${p.x},${p.y}`;
const inset = (b: Box, d: number): Box => [b[0] + d, b[1] + d, b[2] - d, b[3] - d];
const tileBox = (t: Tile): Box => [t.x, t.y, t.x + 1, t.y + 1];

function gap(a: Box, b: Box): number {
  const dx = Math.max(0, b[0] - a[2], a[0] - b[2]);
  const dy = Math.max(0, b[1] - a[3], a[1] - b[3]);
  return Math.hypot(dx, dy);
}

const crosses = (a: Box, b: Box): boolean => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

function bodyOf(p: PlacedPiece): Box | null {
  if (NO_BODY.has(p.kind)) return null;
  const r = pieceRect(p);
  return inset([r.x, r.y, r.x + r.w, r.y + r.h], BODY_INSET[p.kind] ?? DEFAULT_INSET);
}

/** Interior walls and glass (thin, through the middle of their tiles) and the footprint's edges. */
function shellObstacles(shell: FloorShell): Obstacle[] {
  const mid = 0.41;
  const walls = wallSegments(shell.wallRuns, shell.doorways)
    .filter((w) => !w.door)
    .map((w): Obstacle => ({ box: w.axis === 'x' ? [w.x, w.y + mid, w.x + 1, w.y + 1 - mid] : [w.x + mid, w.y, w.x + 1 - mid, w.y + 1], what: w.kind === 'wall' ? 'a wall' : 'glass' }));
  return [...walls, ...edgeObstacles(shell)];
}

function edgeObstacles(shell: FloorShell): Obstacle[] {
  const inside = new Set(shell.outline.flatMap(rectTiles).map(key));
  const out: Obstacle[] = [];
  for (const t of inside) {
    const [x, y] = t.split(',').map(Number) as [number, number];
    const sides: [Tile, Box, boolean][] = [
      [{ x: x - 1, y }, [x, y, x, y + 1], x === 1],
      [{ x: x + 1, y }, [x + 1, y, x + 1, y + 1], false],
      [{ x, y: y - 1 }, [x, y, x + 1, y], y === WALL_ROWS],
      [{ x, y: y + 1 }, [x, y + 1, x + 1, y + 1], false],
    ];
    for (const [n, box, back] of sides) if (!inside.has(key(n))) out.push({ box, what: back ? 'the outer wall' : 'the slab edge' });
  }
  return out;
}

function bodyIssue(p: PlacedPiece, body: Box, shell: readonly Obstacle[], i: number): LayoutIssue | null {
  const need = WALL_MOUNT.has(p.kind) ? 0 : WALL_GAP;
  const hit = shell.find((o) => crosses(body, o.box) || gap(body, o.box) < need - 1e-9);
  if (!hit) return null;
  const message = need === 0 || crosses(body, hit.box) ? `${where(p)} stands across ${hit.what}.` : `${where(p)} is within ${need} tile of ${hit.what} (needs ${need} clear).`;
  return { message, tiles: rectTiles(pieceRect(p)), piece: i };
}

/** The half tile behind a chair: the side away from the way its sitter faces. */
function behind(s: Slot): Box {
  const [x0, y0, x1, y1] = inset(tileBox(s), SEAT_INSET);
  switch (s.face) {
    case 'up':
      return [x0, y1, x1, y1 + CHAIR_BACK];
    case 'down':
      return [x0, y0 - CHAIR_BACK, x1, y0];
    case 'left':
      return [x1, y0, x1 + CHAIR_BACK, y1];
    case 'right':
      return [x0 - CHAIR_BACK, y0, x0, y1];
  }
}

const chairsOf = (part: ExpandedPiece): Slot[] => [...(part.desk ? [part.desk.seat] : []), ...part.seats];

function chairIssues(p: PlacedPiece, part: ExpandedPiece, i: number, ctx: Context): LayoutIssue[] {
  const others: Box[] = [
    ...ctx.bodies.filter((b, j) => b !== null && j !== i).map((b) => b!),
    ...ctx.chairs.filter((c) => c.owner !== i).map((c) => inset(tileBox(c.seat), SEAT_INSET)),
  ];
  return chairsOf(part).flatMap((s) => {
    const back = behind(s);
    const blocked = ctx.shell.some((o) => crosses(back, o.box)) || others.some((b) => crosses(back, b));
    const seat = inset(tileBox(s), SEAT_INSET);
    const tight = ctx.shell.find((o) => crosses(seat, o.box) || gap(seat, o.box) < WALL_GAP - 1e-9);
    if (!blocked && !tight) return [];
    const why = blocked ? 'has less than half a tile behind it' : `is within ${WALL_GAP} tile of ${tight!.what}`;
    return [{ message: `${where(p)}: chair at ${s.x},${s.y} ${why}.`, tiles: [{ x: s.x, y: s.y }], piece: i }];
  });
}

interface Pod {
  readonly cx: number;
  readonly cy: number;
  readonly r: number;
  readonly box: Box;
}

const podsOf = (pieces: readonly PlacedPiece[]): Pod[] =>
  pieces.filter((p) => p.kind === 'pod').map((p) => {
    const r = pieceRect(p);
    return { cx: r.x + r.w / 2, cy: r.y + r.h / 2, r: Math.min(r.w, r.h) / 2, box: [r.x, r.y, r.x + r.w, r.y + r.h] as Box };
  });

const farthest = (b: Box, cx: number, cy: number): number => Math.hypot(Math.max(Math.abs(b[0] - cx), Math.abs(b[2] - cx)), Math.max(Math.abs(b[1] - cy), Math.abs(b[3] - cy)));

/** Tables and chairs inside a pod keep clear of its round glass. */
function podIssues(p: PlacedPiece, part: ExpandedPiece, body: Box | null, i: number, pods: readonly Pod[]): LayoutIssue[] {
  if (p.kind === 'pod' || !body) return [];
  const pod = pods.find((q) => crosses(body, q.box));
  if (!pod) return [];
  const out: LayoutIssue[] = [];
  if (farthest(body, pod.cx, pod.cy) > pod.r - WALL_GAP + 1e-9) out.push({ message: `${where(p)} is within ${WALL_GAP} tile of the pod's glass.`, tiles: rectTiles(pieceRect(p)), piece: i });
  for (const s of part.seats) {
    if (farthest(inset(tileBox(s), SEAT_INSET), pod.cx, pod.cy) > pod.r - POD_GAP + 1e-9) out.push({ message: `${where(p)}: chair at ${s.x},${s.y} is within ${POD_GAP} tile of the pod's glass.`, tiles: [{ x: s.x, y: s.y }], piece: i });
  }
  return out;
}

interface Context {
  readonly shell: readonly Obstacle[];
  readonly bodies: readonly (Box | null)[];
  readonly chairs: readonly { seat: Slot; owner: number }[];
}

/** People's spots (desk seats, chairs, station slots, standing room) never in a doorway, inside furniture or on one another. */
function spotIssues(shell: FloorShell, pieces: readonly PlacedPiece[], parts: readonly ExpandedPiece[], bodies: readonly (Box | null)[]): LayoutIssue[] {
  const doors = new Set(shell.doorways.map(key));
  const ring = new Set(pieces.filter((p) => p.kind === 'pod').flatMap((p) => podRing(pieceRect(p))).map(key));
  const owner = new Map<string, number>();
  const out: LayoutIssue[] = [];
  parts.forEach((part, i) => {
    const spots = [...chairsOf(part), ...Object.values(part.slots).flat()];
    for (const s of new Map(spots.map((t) => [key(t), t])).values()) {
      const t = { x: s.x, y: s.y };
      const fail = (why: string): void => void out.push({ message: `${where(pieces[i]!)}: the spot at ${t.x},${t.y} ${why}.`, tiles: [t], piece: i });
      const inBody = bodies.some((b, j) => b !== null && j !== i && b[0] < t.x + 0.5 && t.x + 0.5 < b[2] && b[1] < t.y + 0.5 && t.y + 0.5 < b[3]);
      if (doors.has(key(t))) fail('is in a doorway');
      else if (ring.has(key(t))) fail("is on a pod's glass");
      else if (inBody) fail('is inside another piece');
      else if (owner.has(key(t)) && owner.get(key(t)) !== i) fail('is closer than 0.6 tile to someone else\'s spot');
      owner.set(key(t), i);
    }
  });
  const standing = planFromPieces(shell, pieces).standing.filter((s) => doors.has(key(s)) || owner.has(key(s)));
  return [...out, ...standing.map((s) => ({ message: `A standing spot at ${s.x},${s.y} is in a doorway or on someone's spot.`, tiles: [{ x: s.x, y: s.y }] }))];
}

/** Every clearance problem in a layout, or nothing. */
export function clearanceIssues(shell: FloorShell, pieces: readonly PlacedPiece[]): LayoutIssue[] {
  const parts = pieces.map(expandPiece);
  const bodies = pieces.map(bodyOf);
  const ctx: Context = {
    shell: shellObstacles(shell),
    bodies: bodies.map((b, i) => (pieces[i]!.kind === 'pod' ? null : b)),
    chairs: parts.flatMap((part, owner) => chairsOf(part).map((seat) => ({ seat, owner }))),
  };
  const pods = podsOf(pieces);
  return pieces.flatMap((p, i) => {
    const body = bodies[i] ?? null;
    const own = body ? bodyIssue(p, body, ctx.shell, i) : null;
    return [...(own ? [own] : []), ...chairIssues(p, parts[i]!, i, ctx), ...podIssues(p, parts[i]!, body, i, pods)];
  }).concat(spotIssues(shell, pieces, parts, ctx.bodies), roomIssues(shell, pieces, parts, bodies));
}

/** The room-level clearances: walkways, display fronts and roofs (clearance-lines). */
function roomIssues(shell: FloorShell, pieces: readonly PlacedPiece[], parts: readonly ExpandedPiece[], bodies: readonly (Box | null)[]): LayoutIssue[] {
  const seats = parts.map((part) => part.seats);
  return [...walkwayIssues(shell, pieces, bodies, seats), ...frontIssues(pieces, bodies), ...roofIssues(pieces, bodies)];
}

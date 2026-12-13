import type { Dir, FurnitureKind, Slot } from './office';
import { pieceRect, PIECES, type PlacedPiece } from './pieces';
import { rectTiles, type FloorShell } from './plan-derive';
import type { LayoutIssue } from './layout-check';
import { frontStrip, pieceFront } from './piece-front';

/**
 * Clearances seen from the room rather than the piece (judge round 2): the main walking lines stay
 * clear, the front of a shelf or counter is not hidden behind something tall standing just before
 * it, and a pergola never stands just in front of a counter or machine (through a cut-away wall its
 * posts and beams read as standing on the counter).
 */

export type Box = readonly [x0: number, y0: number, x1: number, y1: number];

/** Shelving, counters and machines whose front is the point of them. */
const DISPLAY: ReadonlySet<FurnitureKind> = new Set<FurnitureKind>([
  'shelf', 'bookcase', 'materialShelf', 'mail', 'printer', 'lockers', 'coffee', 'archiveRow', 'cabinet', 'credenza', 'sortingCounter',
]);
/** Free-standing pieces tall or wide enough to hide a display front from the camera. */
const SCREENING: ReadonlySet<FurnitureKind> = new Set<FurnitureKind>([
  'drawingDesk', 'easel', 'kiosk', 'coatrack', 'cooler', 'arcade', 'vending', 'fridge', 'tvStand', 'coolingCabinet', 'reception', 'terminal', 'logoWall',
]);
/** How far in front of a display piece its front stays clear, in tiles. */
export const FRONT_DEPTH = 2;
/** Counters and machines a roof must not back onto. */
const BEHIND_ROOF: ReadonlySet<FurnitureKind> = new Set<FurnitureKind>([...DISPLAY, ...SCREENING]);

const crosses = (a: Box, b: Box): boolean => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
const where = (p: PlacedPiece): string => `${PIECES[p.kind].label} at ${p.x},${p.y}`;
const SEAT_INSET = 0.15;
const seatBox = (s: Slot): Box => [s.x + SEAT_INSET, s.y + SEAT_INSET, s.x + 1 - SEAT_INSET, s.y + 1 - SEAT_INSET];

/** Pieces' bodies and chairs inside a declared walkway. */
export function walkwayIssues(shell: FloorShell, pieces: readonly PlacedPiece[], bodies: readonly (Box | null)[], seats: readonly (readonly Slot[])[]): LayoutIssue[] {
  const ways: Box[] = (shell.walkways ?? []).map((w) => [w.x, w.y, w.x + w.w, w.y + w.h]);
  if (ways.length === 0) return [];
  return pieces.flatMap((p, i) => {
    const body = bodies[i];
    const hitBody = body !== null && body !== undefined && ways.some((w) => crosses(body, w));
    const chair = (seats[i] ?? []).find((s) => ways.some((w) => crosses(seatBox(s), w)));
    if (!hitBody && !chair) return [];
    const what = hitBody ? 'stands' : `has a chair at ${chair!.x},${chair!.y}`;
    return [{ message: `${where(p)} ${what} in a walkway (a main walking line keeps clear).`, tiles: rectTiles(pieceRect(p)), piece: i }];
  });
}

/** Fronts the camera sees (+y and +x): only those can be hidden by something standing before them. */
const FACES_CAMERA: ReadonlySet<Dir> = new Set<Dir>(['down', 'right']);

/** The strip in front of a display piece, on the side its front faces after `rot` (piece-front). */
const frontZone = (p: PlacedPiece): Box => frontStrip(p, FRONT_DEPTH);

/** How much of two boxes' screen columns (x - y, where the camera looks along x + y) overlap, in tiles. */
function sharedColumns(a: Box, b: Box): number {
  return Math.min(a[2] - a[1], b[2] - b[1]) - Math.max(a[0] - a[3], b[0] - b[3]);
}

/** Does a piece in front of a display stand across it on screen (not just beside its end, round a corner)? */
const hides = (body: Box, display: PlacedPiece): boolean => {
  if (!FACES_CAMERA.has(pieceFront(display) ?? 'up')) return false;
  const r = pieceRect(display);
  return crosses(body, frontZone(display)) && sharedColumns(body, [r.x, r.y, r.x + r.w, r.y + r.h]) > 0.5;
};

/**
 * Something tall standing in the strip in front of a shelf or counter, across it on screen. A
 * warning: it only hides the front from the camera, and a turn of the building can cause it alone.
 */
export function frontIssues(pieces: readonly PlacedPiece[], bodies: readonly (Box | null)[]): LayoutIssue[] {
  const displays = pieces.map((p, i) => ({ p, i })).filter(({ p }) => DISPLAY.has(p.kind));
  return pieces.flatMap((p, i) => {
    const body = bodies[i];
    if (!body || !SCREENING.has(p.kind)) return [];
    const hidden = displays.find((d) => d.i !== i && hides(body, d.p));
    if (!hidden) return [];
    const message = `${where(p)} stands in front of the ${where(hidden.p)} (keep ${FRONT_DEPTH} tiles before its front clear).`;
    return [{ message, tiles: rectTiles(pieceRect(p)), piece: i, warning: true }];
  });
}

/** How far behind a roof its beams reach on screen, in tiles: its height drawn up the picture. */
export const ROOF_REACH = 2;

/** The strips behind a roof's back edges (-x and -y), where its beams stand in front of whatever is there. */
function behindRoof(p: PlacedPiece): Box[] {
  const r = pieceRect(p);
  return [
    [r.x - ROOF_REACH, r.y - ROOF_REACH, r.x, r.y + r.h],
    [r.x - ROOF_REACH, r.y - ROOF_REACH, r.x + r.w, r.y],
  ];
}

/** A pergola with a counter or machine just behind it: on screen its posts and beams cross it. */
export function roofIssues(pieces: readonly PlacedPiece[], bodies: readonly (Box | null)[]): LayoutIssue[] {
  return pieces.flatMap((p, i) => {
    if (p.kind !== 'pergola') return [];
    const behind = behindRoof(p);
    const j = pieces.findIndex((q, k) => BEHIND_ROOF.has(q.kind) && bodies[k] && behind.some((b) => crosses(b, bodies[k]!)));
    if (j < 0) return [];
    return [{ message: `${where(p)} stands just in front of the ${where(pieces[j]!)}: on screen its posts and beams would cross it.`, tiles: rectTiles(pieceRect(p)), piece: i }];
  });
}

import type { Dir, FurnitureKind, Slot } from './office';
import { rotateDir } from './layout-doc/orient';
import { pieceRect, pieceSize, PIECES, type PieceKind, type PlacedPiece } from './pieces';

/**
 * A piece's front: the side its users stand or sit on, the side its drawers, screen or shelves
 * face (docs/EDITOR.md, "Piece orientation"). It comes from the piece's own slots, seat or shape
 * unturned, then turns with `rot`, so clearance rules never guess it from the footprint's shape.
 * Directions are outward from the piece: 'down' = +y, 'right' = +x, 'up' = -y, 'left' = -x.
 */

export type Box = readonly [x0: number, y0: number, x1: number, y1: number];

/** Pieces used from every side (or with no use side at all): no front. */
const NO_FRONT: ReadonlySet<FurnitureKind> = new Set<FurnitureKind>([
  'table', 'roundTable', 'huddleTable', 'pod', 'canteenTable', 'bistroTable', 'terraceTable', 'pingpong', 'coffeeTable', 'rug',
  'pergola', 'plant', 'planter', 'floorLamp', 'bookstack', 'dogbed', 'mat', 'umbrellaStand', 'bin', 'beanbag', 'parcels', 'bench', 'coatrack',
  'recycleBins',
]);
/** Pieces whose unturned drawing faces away from the camera (their users are on the -y side). */
const FACES_UP: ReadonlySet<FurnitureKind> = new Set<FurnitureKind>(['deskBack', 'sofaBack']);

/** Where a slot sits relative to a w x h piece: outside it (that side), or on it (facing the piece's back). */
function slotSide(s: Slot, w: number, h: number): Dir {
  if (s.y >= h) return 'down';
  if (s.x >= w) return 'right';
  if (s.y < 0) return 'up';
  if (s.x < 0) return 'left';
  return rotateDir(s.face, 180);
}

/** The front of an unturned w x h piece of this kind, or null when it has none. */
export function baseFront(kind: PieceKind, w: number, h: number): Dir | null {
  if (NO_FRONT.has(kind)) return null;
  if (FACES_UP.has(kind)) return 'up';
  const spec = PIECES[kind];
  const first = spec.slots?.(w, h)[0] ?? (spec.seats === 'always' ? spec.seatSpots?.(w, h)[0] : undefined);
  if (first) return slotSide(first, w, h);
  return h > w ? 'right' : 'down';
}

/** The front of a placed piece in its own frame (turned), or null. */
export function pieceFront(p: PlacedPiece): Dir | null {
  const front = baseFront(p.kind, ...pieceSize(p));
  return front && rotateDir(front, p.rot ?? 0);
}

/** The strip `depth` tiles deep along the front of the (turned) footprint; a zero box when there is no front. */
export function frontStrip(p: PlacedPiece, depth: number): Box {
  const r = pieceRect(p);
  switch (pieceFront(p)) {
    case 'down':
      return [r.x, r.y + r.h, r.x + r.w, r.y + r.h + depth];
    case 'up':
      return [r.x, r.y - depth, r.x + r.w, r.y];
    case 'right':
      return [r.x + r.w, r.y, r.x + r.w + depth, r.y + r.h];
    case 'left':
      return [r.x - depth, r.y, r.x, r.y + r.h];
    default:
      return [r.x, r.y, r.x, r.y];
  }
}

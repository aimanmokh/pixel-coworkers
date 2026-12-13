import type { Dir, Furniture, FurnitureKind, Rect, Slot } from './office';
import type { Tile } from './path';

/**
 * What people do with the furniture (docs/LIVING-OFFICE.md). Each entry names a "use station":
 * the furniture kinds that offer it, where people stand (or perch) to use it, how many at once
 * per piece, and what their hands do there. Spots are worked out from the piece's footprint,
 * so they follow the furniture when the layout is rearranged. Which events send people where is
 * in core/routes.ts; this file only knows furniture.
 */

export type UseStation =
  | 'books'
  | 'nook'
  | 'filing'
  | 'lockers'
  | 'tv'
  | 'lounge'
  | 'beanbag'
  | 'vending'
  | 'fridge'
  | 'cooler'
  | 'racks'
  | 'sorting'
  | 'drawing'
  | 'swatches'
  | 'reception'
  | 'huddle'
  | 'brief'
  | 'bins';

/** What the hands and body do at a use station; the web layer turns this into a pose. */
export type UseLook =
  | 'browse-book'
  | 'read-seated'
  | 'file-box'
  | 'locker'
  | 'watch-tv'
  | 'magazine'
  | 'lie-back'
  | 'vend'
  | 'fetch'
  | 'sip'
  | 'rack'
  | 'sort'
  | 'sketch'
  | 'pick'
  | 'check-in'
  | 'brief'
  | 'toss';

/**
 * Where around a piece people stand, in order of preference. 'doors' is the long side its doors open
 * onto: the front (+y) of a piece long along x, the right (+x) of one long along y (a bank of lockers).
 */
type Side = 'front' | 'back' | 'left' | 'right' | 'inside' | 'farLeft' | 'doors';

export interface Affordance {
  readonly kinds: readonly FurnitureKind[];
  readonly sides: readonly Side[];
  /** People per piece at once. */
  readonly perPiece: number;
  readonly look: UseLook;
  /** Sat on the furniture itself (a sofa, a beanbag): they stand beside it, then settle onto it. */
  readonly perch?: boolean;
  /** Only pieces at least this wide (the boardroom table, not the studio's). */
  readonly minWidth?: number;
}

export const AFFORDANCES: Readonly<Record<UseStation, Affordance>> = {
  books: { kinds: ['bookcase'], sides: ['right', 'front', 'left'], perPiece: 2, look: 'browse-book' },
  nook: { kinds: ['armchair'], sides: ['right', 'front', 'left', 'back'], perPiece: 1, look: 'read-seated', perch: true },
  filing: { kinds: ['archiveRow'], sides: ['front', 'right', 'left'], perPiece: 2, look: 'file-box' },
  lockers: { kinds: ['lockers'], sides: ['doors', 'front', 'right', 'left'], perPiece: 3, look: 'locker' },
  tv: { kinds: ['sofaBack'], sides: ['back'], perPiece: 3, look: 'watch-tv', perch: true },
  lounge: { kinds: ['sofa'], sides: ['right', 'front'], perPiece: 2, look: 'magazine', perch: true },
  beanbag: { kinds: ['beanbag', 'lounger'], sides: ['front', 'right', 'left'], perPiece: 1, look: 'lie-back', perch: true },
  vending: { kinds: ['vending'], sides: ['right', 'front', 'left'], perPiece: 1, look: 'vend' },
  fridge: { kinds: ['fridge'], sides: ['front', 'right'], perPiece: 1, look: 'fetch' },
  cooler: { kinds: ['cooler'], sides: ['front', 'left', 'right'], perPiece: 2, look: 'sip' },
  racks: { kinds: ['rack', 'coolingCabinet'], sides: ['front', 'back', 'left'], perPiece: 1, look: 'rack' },
  sorting: { kinds: ['sortingCounter', 'parcels', 'mailDesk'], sides: ['front', 'back', 'right'], perPiece: 2, look: 'sort' },
  drawing: { kinds: ['drawingDesk'], sides: ['front', 'left'], perPiece: 1, look: 'sketch' },
  swatches: { kinds: ['materialShelf'], sides: ['front'], perPiece: 2, look: 'pick' },
  reception: { kinds: ['reception'], sides: ['front'], perPiece: 1, look: 'check-in' },
  huddle: { kinds: ['pod'], sides: ['inside'], perPiece: 4, look: 'brief' },
  brief: { kinds: ['table'], sides: ['farLeft'], perPiece: 2, look: 'brief', minWidth: 6 },
  bins: { kinds: ['recycleBins', 'bin'], sides: ['front', 'right', 'left'], perPiece: 1, look: 'toss' },
};

export const USE_STATIONS = Object.keys(AFFORDANCES) as UseStation[];

export function isUseStation(s: string): s is UseStation {
  return Object.hasOwn(AFFORDANCES, s);
}

const span = (from: number, n: number): number[] => Array.from({ length: n }, (_, i) => from + i);
const at = (x: number, y: number, face: Dir): Slot => ({ x, y, face });

function towardCentre(t: Tile, r: Rect): Dir {
  const dx = r.x + (r.w - 1) / 2 - t.x;
  const dy = r.y + (r.h - 1) / 2 - t.y;
  if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? 'right' : 'left';
  return dy >= 0 ? 'down' : 'up';
}

/** Candidate spots on one side of a piece, facing it. */
function sideSpots(r: Rect, side: Side): Slot[] {
  switch (side) {
    case 'doors':
      return sideSpots(r, r.w >= r.h ? 'front' : 'right');
    case 'front':
      return span(r.x, r.w).map((x) => at(x, r.y + r.h, 'up'));
    case 'back':
      return span(r.x, r.w).map((x) => at(x, r.y - 1, 'down'));
    case 'right':
      return span(r.y, r.h).map((y) => at(r.x + r.w, y, 'left'));
    case 'left':
      return span(r.y, r.h).map((y) => at(r.x - 1, y, 'right'));
    case 'farLeft':
      return span(r.y, r.h).map((y) => at(r.x - 2, y, 'right'));
    case 'inside': {
      const inner = { x: r.x + 1, y: r.y + 1, w: r.w - 2, h: r.h - 2 };
      return span(inner.y, inner.h).flatMap((y) => span(inner.x, inner.w).map((x) => at(x, y, towardCentre({ x, y }, inner))));
    }
  }
}

/** Where people use one piece: its candidate spots, filtered by `usable`, capped at its capacity. */
export function pieceSpots(a: Affordance, r: Rect, usable: (t: Tile) => boolean): Slot[] {
  if (a.minWidth !== undefined && r.w < a.minWidth) return [];
  const seen = new Set<string>();
  const out: Slot[] = [];
  for (const s of a.sides.flatMap((side) => sideSpots(r, side))) {
    const k = `${s.x},${s.y}`;
    if (seen.has(k) || !usable(s)) continue;
    seen.add(k);
    out.push(s);
    if (out.length >= a.perPiece) break;
  }
  return out;
}

/** One list from several: the first of each, then the second of each, so people spread over pieces. */
function interleave<T>(lists: readonly (readonly T[])[]): T[] {
  const out: T[] = [];
  const longest = Math.max(0, ...lists.map((l) => l.length));
  for (let i = 0; i < longest; i++) for (const l of lists) if (i < l.length) out.push(l[i]!);
  return out;
}

/**
 * Every use station's spots on a floor. `usable` says whether a tile can be stood on (open floor,
 * reachable, not a chair, desk seat or doorway); a tile already given to another station is not
 * used twice.
 */
export function useSlots(furniture: readonly Furniture[], usable: (t: Tile) => boolean): Partial<Record<UseStation, readonly Slot[]>> {
  const taken = new Set<string>();
  const free = (t: Tile): boolean => !taken.has(`${t.x},${t.y}`) && usable(t);
  const out: Partial<Record<UseStation, readonly Slot[]>> = {};
  for (const station of USE_STATIONS) {
    const a = AFFORDANCES[station];
    const lists = furniture.filter((f) => a.kinds.includes(f.kind)).map((f) => {
      const spots = pieceSpots(a, f.rect, free);
      spots.forEach((s) => taken.add(`${s.x},${s.y}`));
      return spots;
    });
    const slots = interleave(lists);
    if (slots.length > 0) out[station] = slots;
  }
  return out;
}

const STEP: Readonly<Record<Dir, readonly [number, number]>> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const BACK: Readonly<Record<Dir, Dir>> = { up: 'down', down: 'up', left: 'right', right: 'left' };
/** How far onto the furniture someone settles, in tiles. */
export const PERCH_DEPTH = 0.55;

/** Settling onto a sofa: shifted toward it (in tiles) and turned to face away from it. */
export function perchOf(slot: Slot): { dx: number; dy: number; face: Dir } {
  const [sx, sy] = STEP[slot.face];
  return { dx: sx * PERCH_DEPTH, dy: sy * PERCH_DEPTH, face: BACK[slot.face] };
}

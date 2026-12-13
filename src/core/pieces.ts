import type { Desk, Dir, Furniture, FurnitureKind, Rect, Slot, SlotStation } from './office';
import { rotatedSize, rotateRectIn, rotateSlotIn } from './layout-doc/orient';
import type { Rotation } from './layout-doc/types';

/**
 * Pieces of furniture as the layout editor places them. A functional piece owns its slots
 * (where people stand to use it), its hire seats and, for a desk, its seat, all relative to its
 * own corner, so moving the piece moves everything that belongs to it.
 */

/** Everything but the parts that only exist as part of something else (the boss chair) or are unused. */
export type PieceKind = Exclude<FurnitureKind, 'bossChair' | 'guestChair' | 'glass' | 'staffChair' | 'podGlass'>;

export interface PlacedPiece {
  readonly kind: PieceKind;
  readonly x: number;
  readonly y: number;
  /** Footprint; the kind's default size when left out. */
  readonly w?: number;
  readonly h?: number;
  /** Tables only: chairs around it for hired agents. */
  readonly chairs?: boolean;
  /**
   * Clockwise quarter turns (docs/EDITOR.md, "Piece orientation"). `w`/`h` stay the unturned size;
   * (x, y) is the turned footprint's top-left tile, and its slots, seats and parts turn with it.
   */
  readonly rot?: Rotation;
}

export type PieceGroup = 'work' | 'station' | 'meeting' | 'break' | 'decor';
type Size = readonly [w: number, h: number];
/** Slots relative to the piece's corner, favourite first. */
type SlotsFor = (w: number, h: number) => readonly Slot[];

export interface PieceSpec {
  readonly label: string;
  readonly group: PieceGroup;
  /** Sprite shown in the palette. */
  readonly sprite: string;
  /** Allowed footprints, the default first. */
  readonly sizes: readonly Size[];
  readonly station?: SlotStation;
  readonly slots?: SlotsFor;
  /** Chairs on every side (or the long sides of a long table) that hired agents sit on. */
  readonly seats?: 'always' | 'optional';
  /** Where its chairs go instead of round the sides (relative to its corner), when not the default. */
  readonly seatSpots?: SlotsFor;
}

const s = (x: number, y: number, face: Dir): Slot => ({ x, y, face });
/** In front of (below) a one-row piece, in this order of offsets along it. */
const front = (...xs: number[]): SlotsFor => () => xs.map((x) => s(x, 1, 'up'));

export const PIECES: Readonly<Record<PieceKind, PieceSpec>> = {
  desk: { label: 'Desk', group: 'work', sprite: 'iso-desk', sizes: [[3, 1]] },
  deskBack: { label: 'Desk (facing the camera)', group: 'work', sprite: 'iso-desk-back', sizes: [[3, 1]] },
  /** Two visitor chairs face the desk from its front corners (parts of the desk); whoever reports stands between them. */
  bossDesk: { label: 'Boss desk', group: 'work', sprite: 'iso-boss-desk', sizes: [[3, 1]], station: 'boss', slots: () => [s(1, 1, 'up'), s(1, 2, 'up')] },
  /** A row under the back wall's board (5x1), or a column under the left wall's (1x5), facing the board. */
  whiteboard: { label: 'Whiteboard spot', group: 'station', sprite: 'iso-status-board', sizes: [[5, 1], [1, 5]], station: 'board', slots: (w) => [2, 1, 3, 0, 4].map((i) => (w === 1 ? s(0, i, 'left') : s(i, 0, 'up'))) },
  cabinet: { label: 'File cabinet', group: 'station', sprite: 'iso-cabinet', sizes: [[1, 5], [1, 4], [1, 6]], station: 'cabinet', slots: (_w, h) => [2, 3, 1, 4, 5, 0].filter((y) => y < h).map((y) => s(1, y, 'left')) },
  shelf: { label: 'Bookshelf', group: 'station', sprite: 'iso-bookshelf', sizes: [[4, 1], [5, 1]], station: 'shelf', slots: (w) => front(1, 2, 0, 3, 4)(w, 1).filter((o) => o.x < w) },
  terminal: { label: 'Terminal', group: 'station', sprite: 'iso-terminal-flat', sizes: [[1, 2]], station: 'terminal', slots: () => [s(1, 0, 'left'), s(1, 1, 'left')] },
  easel: { label: 'Easel', group: 'station', sprite: 'iso-easel', sizes: [[3, 1]], station: 'studio', slots: front(1, 0, 2) },
  archive: { label: 'Archive check-out desk', group: 'station', sprite: 'iso-checkout-desk', sizes: [[3, 1]], station: 'archive', slots: front(1, 0, 2) },
  coffee: { label: 'Coffee counter', group: 'station', sprite: 'iso-coffee-counter', sizes: [[4, 1]], station: 'coffee', slots: front(1, 2, 0, 3) },
  kiosk: { label: 'Check-in kiosk', group: 'station', sprite: 'iso-checkin-kiosk', sizes: [[1, 1], [3, 1]], station: 'kiosk', slots: (w) => (w === 1 ? front(0)(w, 1) : front(1, 0, 2)(w, 1)) },
  mail: { label: 'Mail desk', group: 'station', sprite: 'iso-mail', sizes: [[2, 1]], station: 'mail', slots: front(0, 1) },
  printer: { label: 'Printer', group: 'station', sprite: 'iso-printer', sizes: [[2, 1]], station: 'print', slots: front(0, 1) },
  coatrack: { label: 'Coat rack', group: 'station', sprite: 'iso-coatrack', sizes: [[1, 1]], station: 'coatrack', slots: () => [s(1, 0, 'left')] },
  table: { label: 'Table', group: 'meeting', sprite: 'iso-meeting-table', sizes: [[2, 2], [3, 1], [2, 1], [6, 2]], seats: 'optional' },
  roundTable: { label: 'Round table', group: 'meeting', sprite: 'iso-kitchen-table', sizes: [[2, 2]], seats: 'optional' },
  /** Four chairs on the corners, two a side, so the pod's door column (the middle of its +y side) stays a clear way in. */
  huddleTable: { label: 'Huddle table', group: 'meeting', sprite: 'iso-huddle-table', sizes: [[1, 1]], seats: 'always', seatSpots: () => [s(-1, -1, 'right'), s(1, -1, 'left'), s(-1, 1, 'right'), s(1, 1, 'left')] },
  pod: { label: 'Glass pod', group: 'meeting', sprite: 'iso-pod5-back', sizes: [[5, 5], [4, 4]] },
  canteenTable: { label: 'Canteen table', group: 'break', sprite: 'iso-canteen-table-2', sizes: [[2, 1], [3, 1]], seats: 'always', station: 'snack' },
  bistroTable: { label: 'Bistro table', group: 'break', sprite: 'iso-bistro-table', sizes: [[1, 1]], seats: 'always', station: 'terrace', seatSpots: () => [s(-1, 0, 'right'), s(1, 0, 'left')] },
  studyDesk: { label: 'Study desk', group: 'meeting', sprite: 'iso-study-desk', sizes: [[2, 1]], seats: 'always', seatSpots: (w) => Array.from({ length: w }, (_, i) => s(i, 1, 'up')) },
  terraceTable: { label: 'Terrace table', group: 'break', sprite: 'iso-terrace-table', sizes: [[1, 1]], seats: 'always', station: 'terrace' },
  pingpong: { label: 'Ping-pong', group: 'break', sprite: 'iso-pingpong', sizes: [[3, 2]], station: 'pingpong', slots: (w, h) => [s(-1, 0, 'right'), s(w, h - 1, 'left')] },
  arcade: { label: 'Arcade', group: 'break', sprite: 'iso-arcade', sizes: [[1, 1]], station: 'arcade', slots: front(0) },
  rack: { label: 'Server rack', group: 'decor', sprite: 'iso-server-rack-y', sizes: [[1, 2]] },
  reception: { label: 'Reception desk', group: 'decor', sprite: 'iso-reception-desk', sizes: [[3, 1], [4, 1]] },
  sofa: { label: 'Sofa', group: 'decor', sprite: 'iso-sofa', sizes: [[3, 1], [1, 3]] },
  sofaBack: { label: 'Sofa (back view)', group: 'decor', sprite: 'iso-sofa-back', sizes: [[3, 1]] },
  coffeeTable: { label: 'Coffee table', group: 'decor', sprite: 'iso-coffee-table', sizes: [[2, 1], [1, 3]] },
  rug: { label: 'Rug', group: 'decor', sprite: 'iso-rug', sizes: [[3, 2], [2, 3]] },
  pergola: { label: 'Pergola', group: 'decor', sprite: 'iso-pergola', sizes: [[4, 3]] },
  lockers: { label: 'Lockers', group: 'decor', sprite: 'iso-lockers', sizes: [[4, 1], [1, 4]] },
  bookcase: { label: 'Bookcase', group: 'decor', sprite: 'iso-bookcase', sizes: [[3, 1], [1, 3]] },
  tvStand: { label: 'TV', group: 'decor', sprite: 'iso-tv-stand-y', sizes: [[2, 1], [1, 2], [1, 3]] },
  credenza: { label: 'Credenza', group: 'decor', sprite: 'iso-credenza', sizes: [[3, 1]] },
  coolingCabinet: { label: 'Cooling cabinet', group: 'decor', sprite: 'iso-cooling-cabinet', sizes: [[1, 1]] },
  bench: { label: 'Bench', group: 'decor', sprite: 'iso-bench', sizes: [[1, 1], [2, 1]] },
  mailDesk: { label: 'Mail service desk', group: 'decor', sprite: 'iso-checkout-desk', sizes: [[3, 1]] },
  sortingCounter: { label: 'Sorting counter', group: 'decor', sprite: 'iso-sorting-counter', sizes: [[2, 1]] },
  parcels: { label: 'Parcels', group: 'decor', sprite: 'iso-parcels-pile', sizes: [[1, 1]] },
  recycleBins: { label: 'Recycling bins', group: 'decor', sprite: 'iso-bins-recycle', sizes: [[1, 1]] },
  archiveRow: { label: 'Filing row', group: 'decor', sprite: 'iso-archive-row', sizes: [[4, 1], [1, 4]] },
  drawingDesk: { label: 'Drawing desk', group: 'decor', sprite: 'iso-drawing-desk', sizes: [[2, 1]] },
  materialShelf: { label: 'Material shelf', group: 'decor', sprite: 'iso-material-shelf', sizes: [[3, 1]] },
  logoWall: { label: 'Logo wall', group: 'decor', sprite: 'iso-logo-wall-3', sizes: [[3, 1], [4, 1], [5, 1]] },
  armchair: { label: 'Armchair', group: 'decor', sprite: 'iso-armchair', sizes: [[1, 1]] },
  beanbag: { label: 'Beanbag', group: 'decor', sprite: 'iso-beanbag', sizes: [[1, 1]] },
  lounger: { label: 'Lounger', group: 'decor', sprite: 'iso-lounger', sizes: [[1, 2]] },
  vending: { label: 'Snack machine', group: 'decor', sprite: 'iso-vending', sizes: [[1, 1]] },
  fridge: { label: 'Fridge', group: 'decor', sprite: 'iso-fridge', sizes: [[1, 1]] },
  cooler: { label: 'Water cooler', group: 'decor', sprite: 'iso-water-cooler', sizes: [[1, 1]] },
  plant: { label: 'Plant', group: 'decor', sprite: 'iso-plant', sizes: [[1, 1]] },
  planter: { label: 'Flower planter', group: 'decor', sprite: 'iso-planter', sizes: [[1, 1]] },
  floorLamp: { label: 'Floor lamp', group: 'decor', sprite: 'iso-floor-lamp', sizes: [[1, 1]] },
  bookstack: { label: 'Book stack', group: 'decor', sprite: 'iso-bookstack-decor', sizes: [[1, 1]] },
  dogbed: { label: 'Dog bed', group: 'decor', sprite: 'iso-dog-bed', sizes: [[1, 1]] },
  mat: { label: 'Door mat', group: 'decor', sprite: 'iso-door-mat', sizes: [[2, 1]] },
  umbrellaStand: { label: 'Umbrella stand', group: 'decor', sprite: 'iso-umbrella-stand', sizes: [[1, 1]] },
  bin: { label: 'Waste bin', group: 'decor', sprite: 'iso-bin', sizes: [[1, 1]] },
};

export const PIECE_KINDS = Object.keys(PIECES) as PieceKind[];

export function isPieceKind(k: unknown): k is PieceKind {
  return typeof k === 'string' && Object.hasOwn(PIECES, k);
}

/** The piece's unturned size, its default filled in. */
export function pieceSize(p: PlacedPiece): [w: number, h: number] {
  const [w, h] = PIECES[p.kind].sizes[0]!;
  return [p.w ?? w, p.h ?? h];
}

/** The piece's footprint (turned), with its default size filled in. */
export function pieceRect(p: PlacedPiece): Rect {
  const [w, h] = rotatedSize(...pieceSize(p), p.rot ?? 0);
  return { x: p.x, y: p.y, w, h };
}

/** Does this piece put chairs out for hired agents? */
export function hasSeats(p: PlacedPiece): boolean {
  const seats = PIECES[p.kind].seats;
  return seats === 'always' || (seats === 'optional' && p.chairs === true);
}

const span = (from: number, n: number): number[] => Array.from({ length: n }, (_, i) => from + i);

/** Chairs on both long sides of a table: the row behind faces down, the row in front faces up. */
function longSides(t: Rect): Slot[] {
  return [...span(t.x, t.w).map((x) => s(x, t.y - 1, 'down')), ...span(t.x, t.w).map((x) => s(x, t.y + t.h, 'up'))];
}

/** All four sides of a table. */
function around(t: Rect): Slot[] {
  return [...longSides(t), ...span(t.y, t.h).map((y) => s(t.x - 1, y, 'right')), ...span(t.y, t.h).map((y) => s(t.x + t.w, y, 'left'))];
}

export interface ExpandedPiece {
  /** What is drawn and what blocks: the piece, plus the boss chair for the boss desk. */
  readonly furniture: readonly Furniture[];
  readonly slots: Partial<Record<SlotStation, readonly Slot[]>>;
  readonly seats: readonly Slot[];
  readonly desk?: Desk;
}

/** A placed piece in office coordinates: its furniture, slots, chairs and desk seat. */
export function expandPiece(p: PlacedPiece): ExpandedPiece {
  return p.rot ? turnedPiece(p, p.rot) : unturnedPiece(p);
}

/** Expand the unturned piece at the origin, turn everything inside its box, then move it to (x, y). */
function turnedPiece(p: PlacedPiece, rot: Rotation): ExpandedPiece {
  const [w, h] = pieceSize(p);
  const base = unturnedPiece({ ...p, x: 0, y: 0, rot: 0 });
  const rect = (r: Rect): Rect => {
    const q = rotateRectIn(r, w, h, rot);
    return { ...q, x: q.x + p.x, y: q.y + p.y };
  };
  const slot = (s0: Slot): Slot => {
    const q = rotateSlotIn(s0, w, h, rot);
    return { ...q, x: q.x + p.x, y: q.y + p.y };
  };
  return {
    furniture: base.furniture.map((f) => ({ ...f, rect: rect(f.rect), rot: rot as 90 | 180 | 270 })),
    slots: Object.fromEntries(Object.entries(base.slots).map(([k, v]) => [k, v.map(slot)])),
    seats: base.seats.map(slot),
    ...(base.desk ? { desk: { rect: rect(base.desk.rect), seat: slot(base.desk.seat) } } : {}),
  };
}

function unturnedPiece(p: PlacedPiece): ExpandedPiece {
  const spec = PIECES[p.kind];
  const rect = pieceRect(p);
  const furniture: Furniture[] = [{ kind: p.kind, rect }, ...partsOf(p.kind, rect)];
  const seats = hasSeats(p) ? seatsOf(spec, rect) : [];
  const own = spec.slots?.(rect.w, rect.h).map((o) => s(rect.x + o.x, rect.y + o.y, o.face)) ?? [];
  const stationSlots = spec.seats === 'always' ? seats : own;
  return {
    furniture,
    slots: spec.station && stationSlots.length > 0 ? { [spec.station]: stationSlots } : {},
    seats,
    ...(p.kind === 'desk' ? { desk: { rect, seat: s(rect.x + 1, rect.y + 1, 'up') } } : {}),
    ...(p.kind === 'deskBack' ? { desk: { rect, seat: s(rect.x + 1, rect.y - 1, 'down') } } : {}),
  };
}

/** Tables this long are boardroom tables. */
const BOARDROOM_W = 6;

function seatsOf(spec: PieceSpec, rect: Rect): Slot[] {
  if (spec.seatSpots) return spec.seatSpots(rect.w, rect.h).map((o) => s(rect.x + o.x, rect.y + o.y, o.face));
  // A long boardroom table seats its long sides and two head chairs at the far end, facing the screen at the near one;
  // the side chairs stop a tile short of the head chairs, so no corner chair knocks into them (SITE-12)
  if (rect.w >= BOARDROOM_W) return [...longSides({ ...rect, w: rect.w - 1 }), s(rect.x + rect.w, rect.y, 'left'), s(rect.x + rect.w, rect.y + rect.h - 1, 'left')];
  return rect.h === 1 && rect.w > 1 ? longSides(rect) : around(rect);
}

const one = (x: number, y: number): Rect => ({ x, y, w: 1, h: 1 });

/** Furniture that comes with a piece: the boss's chair and visitor chairs, the staff chairs of the staffed desks, and the glass ring of a pod. */
function partsOf(kind: PieceKind, r: Rect): Furniture[] {
  if (kind === 'bossDesk') return [{ kind: 'bossChair', rect: one(r.x + 1, r.y - 1) }, { kind: 'guestChair', rect: one(r.x, r.y + 1) }, { kind: 'guestChair', rect: one(r.x + 2, r.y + 1) }];
  if (kind === 'reception' || kind === 'archive' || kind === 'mailDesk') return [{ kind: 'staffChair', rect: one(r.x + 1, r.y - 1) }];
  if (kind === 'pod') return podRing(r).map((t) => ({ kind: 'podGlass' as const, rect: one(t.x, t.y) }));
  return [];
}

/** The pod's door: the middle of its +y side, facing the room. */
export function podDoor(r: Rect): Slot {
  return s(r.x + Math.floor(r.w / 2), r.y + r.h - 1, 'up');
}

/** The tiles a pod's glass ring stands on: its edge tiles, all but the door. */
export function podRing(r: Rect): { x: number; y: number }[] {
  const door = podDoor(r);
  const out: { x: number; y: number }[] = [];
  for (let y = r.y; y < r.y + r.h; y++) {
    for (let x = r.x; x < r.x + r.w; x++) {
      const edge = x === r.x || y === r.y || x === r.x + r.w - 1 || y === r.y + r.h - 1;
      if (edge && !(x === door.x && y === door.y)) out.push({ x, y });
    }
  }
  return out;
}

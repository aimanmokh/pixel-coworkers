import type { Desk, Dir, Furniture, FurnitureKind, Rect, Slot, SlotStation } from './office';

/**
 * Pieces of furniture as the layout editor places them. A functional piece owns its slots
 * (where people stand to use it), its hire seats and, for a desk, its seat, all relative to its
 * own corner, so moving the piece moves everything that belongs to it.
 */

/** Everything but the parts that only exist as part of something else (the boss chair) or are unused. */
export type PieceKind = Exclude<FurnitureKind, 'bossChair' | 'glass' | 'bench'>;

export interface PlacedPiece {
  readonly kind: PieceKind;
  readonly x: number;
  readonly y: number;
  /** Footprint; the kind's default size when left out. */
  readonly w?: number;
  readonly h?: number;
  /** Tables only: chairs around it for hired agents. */
  readonly chairs?: boolean;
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
}

const s = (x: number, y: number, face: Dir): Slot => ({ x, y, face });
/** In front of (below) a one-row piece, in this order of offsets along it. */
const front = (...xs: number[]): SlotsFor => () => xs.map((x) => s(x, 1, 'up'));

export const PIECES: Readonly<Record<PieceKind, PieceSpec>> = {
  desk: { label: 'Desk', group: 'work', sprite: 'iso-desk', sizes: [[3, 1]] },
  bossDesk: { label: 'Boss desk', group: 'work', sprite: 'iso-boss-desk', sizes: [[3, 1]], station: 'boss', slots: front(1, 0, 2) },
  whiteboard: { label: 'Whiteboard spot', group: 'station', sprite: 'iso-status-board', sizes: [[5, 1]], station: 'board', slots: () => [2, 1, 3, 0, 4].map((x) => s(x, 0, 'up')) },
  cabinet: { label: 'File cabinet', group: 'station', sprite: 'iso-cabinet', sizes: [[1, 5]], station: 'cabinet', slots: () => [2, 3, 1, 4, 0].map((y) => s(1, y, 'left')) },
  shelf: { label: 'Bookshelf', group: 'station', sprite: 'iso-bookshelf', sizes: [[5, 1]], station: 'shelf', slots: front(2, 3, 1, 4, 0) },
  terminal: { label: 'Terminal', group: 'station', sprite: 'iso-terminal', sizes: [[3, 1]], station: 'terminal', slots: front(1, 0, 2) },
  easel: { label: 'Easel', group: 'station', sprite: 'iso-easel', sizes: [[3, 1]], station: 'studio', slots: front(1, 0, 2) },
  archive: { label: 'Archive', group: 'station', sprite: 'iso-archive', sizes: [[3, 1]], station: 'archive', slots: front(1, 0, 2) },
  coffee: { label: 'Coffee counter', group: 'station', sprite: 'iso-coffee-counter', sizes: [[4, 1]], station: 'coffee', slots: front(1, 2, 0, 3) },
  kiosk: { label: 'Kiosk', group: 'station', sprite: 'iso-kiosk', sizes: [[3, 1]], station: 'kiosk', slots: front(1, 0, 2) },
  mail: { label: 'Mail desk', group: 'station', sprite: 'iso-mail', sizes: [[2, 1]], station: 'mail', slots: front(0, 1) },
  printer: { label: 'Printer', group: 'station', sprite: 'iso-printer', sizes: [[2, 1]], station: 'print', slots: front(0, 1) },
  coatrack: { label: 'Coat rack', group: 'station', sprite: 'iso-coatrack', sizes: [[1, 1]], station: 'coatrack', slots: () => [s(1, 0, 'left')] },
  table: { label: 'Table', group: 'meeting', sprite: 'iso-meeting-table', sizes: [[2, 2], [3, 1]], seats: 'optional' },
  roundTable: { label: 'Round table', group: 'meeting', sprite: 'iso-kitchen-table', sizes: [[2, 2]], seats: 'optional' },
  pod: { label: 'Glass pod', group: 'meeting', sprite: 'iso-round-pod-back', sizes: [[4, 4]] },
  canteenTable: { label: 'Canteen table', group: 'break', sprite: 'iso-canteen-table', sizes: [[3, 1]], seats: 'always', station: 'snack' },
  terraceTable: { label: 'Terrace table', group: 'break', sprite: 'iso-terrace-table', sizes: [[1, 1]], seats: 'always', station: 'terrace' },
  pingpong: { label: 'Ping-pong', group: 'break', sprite: 'iso-pingpong', sizes: [[3, 2]], station: 'pingpong', slots: (w, h) => [s(-1, 0, 'right'), s(w, h - 1, 'left')] },
  arcade: { label: 'Arcade', group: 'break', sprite: 'iso-arcade', sizes: [[1, 1]], station: 'arcade', slots: front(0) },
  rack: { label: 'Server rack', group: 'decor', sprite: 'iso-server-rack', sizes: [[1, 2]] },
  reception: { label: 'Reception desk', group: 'decor', sprite: 'iso-reception-desk', sizes: [[3, 1]] },
  sofa: { label: 'Sofa', group: 'decor', sprite: 'iso-sofa', sizes: [[3, 1]] },
  armchair: { label: 'Armchair', group: 'decor', sprite: 'iso-armchair', sizes: [[1, 1]] },
  beanbag: { label: 'Beanbag', group: 'decor', sprite: 'iso-beanbag', sizes: [[1, 1]] },
  lounger: { label: 'Lounger', group: 'decor', sprite: 'iso-lounger', sizes: [[1, 2]] },
  vending: { label: 'Snack machine', group: 'decor', sprite: 'iso-vending', sizes: [[1, 1]] },
  fridge: { label: 'Fridge', group: 'decor', sprite: 'iso-fridge', sizes: [[1, 1]] },
  cooler: { label: 'Water cooler', group: 'decor', sprite: 'iso-water-cooler', sizes: [[1, 1]] },
  plant: { label: 'Plant', group: 'decor', sprite: 'iso-plant', sizes: [[1, 1]] },
  planter: { label: 'Flower planter', group: 'decor', sprite: 'iso-bush-flower', sizes: [[1, 1]] },
  floorLamp: { label: 'Floor lamp', group: 'decor', sprite: 'iso-floor-lamp', sizes: [[1, 1]] },
  bookstack: { label: 'Book stack', group: 'decor', sprite: 'iso-bookstack-decor', sizes: [[1, 1]] },
  dogbed: { label: 'Dog bed', group: 'decor', sprite: 'iso-dog-bed', sizes: [[1, 1]] },
};

export const PIECE_KINDS = Object.keys(PIECES) as PieceKind[];

export function isPieceKind(k: unknown): k is PieceKind {
  return typeof k === 'string' && Object.hasOwn(PIECES, k);
}

/** The piece's footprint, with its default size filled in. */
export function pieceRect(p: PlacedPiece): Rect {
  const [w, h] = PIECES[p.kind].sizes[0]!;
  return { x: p.x, y: p.y, w: p.w ?? w, h: p.h ?? h };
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
  const spec = PIECES[p.kind];
  const rect = pieceRect(p);
  const furniture: Furniture[] = [{ kind: p.kind, rect }];
  if (p.kind === 'bossDesk') furniture.push({ kind: 'bossChair', rect: { x: rect.x + 1, y: rect.y - 1, w: 1, h: 1 } });
  const seats = hasSeats(p) ? (rect.h === 1 && rect.w > 1 ? longSides(rect) : around(rect)) : [];
  const own = spec.slots?.(rect.w, rect.h).map((o) => s(rect.x + o.x, rect.y + o.y, o.face)) ?? [];
  const stationSlots = spec.seats === 'always' ? seats : own;
  return {
    furniture,
    slots: spec.station && stationSlots.length > 0 ? { [spec.station]: stationSlots } : {},
    seats,
    ...(p.kind === 'desk' ? { desk: { rect, seat: s(rect.x + 1, rect.y + 1, 'up') } } : {}),
  };
}

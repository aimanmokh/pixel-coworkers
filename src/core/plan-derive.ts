import type { FloorPlan } from './floorplan';
import { DESK_KINDS, WALK_THROUGH, type Furniture, type Rect, type Room, type Slot, type SlotStation } from './office';
import { expandPiece, type ExpandedPiece, type PieceKind, type PlacedPiece } from './pieces';

/**
 * A storey's plan from its fixed shell (outline, walls, doorways, windows, the entrance,
 * rooms) and the furniture placed in it. Desks, hire seats and station slots all come from
 * the pieces that own them; free standing room is whatever stays open.
 */

export type FloorShell = Omit<FloorPlan, 'furniture' | 'slots' | 'desks' | 'seats'>;
/** Room name to floor sprite, for rooms repainted by the layout. */
export type RoomFloors = Readonly<Record<string, string>>;

/** Floor finishes a room may be repainted with: the floor sprite and its flat colour fallback. */
export const FLOOR_FINISHES: Readonly<Record<string, string>> = {
  'iso-floor-oak': '#c6a475',
  'iso-floor-terrazzo': '#efe6d6',
  'iso-floor-vinyl': '#eef1f4',
  'iso-floor-carpet-forest': '#5f8a7f',
  'iso-floor-carpet-sage': '#bdcca5',
  'iso-floor-carpet-warm': '#ddd0bb',
  'iso-floor-deck': '#b08a5e',
};

/** Hire seats fill meeting tables first, then the canteen, then the terrace. */
const SEAT_RANK: Partial<Record<PieceKind, number>> = { studyDesk: 1, canteenTable: 2, terraceTable: 3, bistroTable: 3 };

const key = (t: { x: number; y: number }): string => `${t.x},${t.y}`;

/** One list from several, taking the first of each, then the second of each, and so on. */
function interleave<T>(lists: readonly (readonly T[])[]): T[] {
  const out: T[] = [];
  const longest = Math.max(0, ...lists.map((l) => l.length));
  for (let i = 0; i < longest; i++) for (const l of lists) if (i < l.length) out.push(l[i]!);
  return out;
}

function stationSlots(parts: readonly ExpandedPiece[]): Partial<Record<SlotStation, readonly Slot[]>> {
  const byStation = new Map<SlotStation, (readonly Slot[])[]>();
  for (const part of parts) {
    for (const [station, slots] of Object.entries(part.slots) as [SlotStation, readonly Slot[]][]) {
      byStation.set(station, [...(byStation.get(station) ?? []), slots]);
    }
  }
  return Object.fromEntries([...byStation].map(([station, lists]) => [station, interleave(lists)]));
}

function numberDesks(parts: readonly ExpandedPiece[]): Furniture[] {
  let desk = 0;
  return parts.flatMap((part) => part.furniture.map((f) => (DESK_KINDS.has(f.kind) ? { ...f, desk: desk++ } : f)));
}

function rankedSeats(pieces: readonly PlacedPiece[], parts: readonly ExpandedPiece[]): Slot[] {
  const ranked = parts.map((part, i) => ({ seats: part.seats, rank: SEAT_RANK[pieces[i]!.kind] ?? 0, i }));
  return ranked.sort((a, b) => a.rank - b.rank || a.i - b.i).flatMap((r) => r.seats);
}

/** Every tile covered by furniture that blocks walking. */
export function blockingTiles(furniture: readonly Furniture[]): Set<string> {
  const tiles = new Set<string>();
  for (const f of furniture) if (!WALK_THROUGH.has(f.kind)) for (const t of rectTiles(f.rect)) tiles.add(key(t));
  return tiles;
}

export function rectTiles(r: Rect): { x: number; y: number }[] {
  return Array.from({ length: r.w * r.h }, (_, i) => ({ x: r.x + (i % r.w), y: r.y + Math.floor(i / r.w) }));
}

function repaint(rooms: readonly Room[], floors: RoomFloors): Room[] {
  const paint = (r: Room, floor: string): Room => ({ ...r, floor, colour: FLOOR_FINISHES[floor] ?? r.colour });
  return rooms.map((r) => (Object.hasOwn(floors, r.name) ? paint(r, floors[r.name]!) : r));
}

export function planFromPieces(shell: FloorShell, pieces: readonly PlacedPiece[], floors: RoomFloors = {}): FloorPlan {
  const parts = pieces.map(expandPiece);
  const furniture = numberDesks(parts);
  const seats = rankedSeats(pieces, parts);
  const taken = new Set([...blockingTiles(furniture), ...seats.map(key)]);
  return {
    ...shell,
    rooms: repaint(shell.rooms, floors),
    furniture,
    slots: stationSlots(parts),
    desks: parts.flatMap((p) => (p.desk ? [p.desk] : [])),
    seats,
    standing: shell.standing.filter((s) => !taken.has(key(s))),
  };
}

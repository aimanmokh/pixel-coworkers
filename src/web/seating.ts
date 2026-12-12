import { DESKS, FLOORS, HIRE_SEATS, STANDING } from '../core/building';
import type { Slot } from '../core/office';
import type { Tile } from '../core/path';

/**
 * Who sits where (docs/LIVING-OFFICE.md): leads get a desk; helpers work at a spare engineering desk
 * while enough are left for leads still to come, then at the meeting and study seats, and last on
 * their feet at standing room, never in the lobby (the lobby is for arriving and leaving). Pure
 * choices over the people already placed, so the page and the tests hand out places the same way.
 */

/** Desks always left free for leads who have not arrived yet. */
export const DESKS_KEPT_FOR_LEADS = 3;

/** What seating needs to know about someone already in. */
export interface Seated {
  readonly desk: number | null;
  readonly home: Slot;
}

export interface HireSpot {
  readonly slot: Slot;
  /** False for standing room, where a helper works on their feet. */
  readonly seated: boolean;
}

const same = (a: Tile, b: Tile): boolean => a.x === b.x && a.y === b.y;

/** Whether a tile lies in the room with this name. */
export function inRoom(name: string, t: Tile): boolean {
  const room = FLOORS[0]?.rooms.find((r) => r.name === name);
  if (!room) return false;
  return [room.rect, ...(room.more ?? [])].some((q) => t.x >= q.x && t.x < q.x + q.w && t.y >= q.y && t.y < q.y + q.h);
}

/** Standing room helpers may work at: everywhere but the lobby. */
export function workStanding(): Slot[] {
  return STANDING.filter((s) => !inRoom('Lobby', s));
}

/** Desks nobody uses: no lead's desk and no helper's seat. */
function freeDesks(people: readonly Seated[]): number[] {
  const leads = new Set(people.map((p) => p.desk));
  return DESKS.map((_, i) => i).filter((i) => !leads.has(i) && !people.some((p) => same(p.home, DESKS[i]!.seat)));
}

/** The first free desk for a lead, or null when the floor is full. */
export function freeDeskFor(people: readonly Seated[]): number | null {
  return freeDesks(people)[0] ?? null;
}

/** Where a new helper works: a spare desk (from the far end), a hire seat, then standing room. */
export function freeHireSpotFor(people: readonly Seated[]): HireSpot | null {
  const spare = freeDesks(people);
  if (spare.length > DESKS_KEPT_FOR_LEADS) return { slot: DESKS[spare.at(-1)!]!.seat, seated: true };
  const taken = (s: Slot): boolean => people.some((p) => same(p.home, s));
  const seat = HIRE_SEATS.find((s) => !taken(s));
  if (seat) return { slot: seat, seated: true };
  const stand = workStanding().find((s) => !taken(s));
  return stand ? { slot: stand, seated: false } : null;
}

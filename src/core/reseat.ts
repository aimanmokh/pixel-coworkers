import type { Slot } from './office';

/**
 * Who sits where after the office is rearranged: leads keep their desk number if that desk still
 * exists (else the first free one), hires take the hire spots in order, and anyone left over
 * waits outside until a place frees up.
 */

export interface Seating {
  readonly desks: ReadonlyMap<string, number>;
  readonly spots: ReadonlyMap<string, Slot>;
  /** Session ids that no longer fit, in order. */
  readonly out: readonly string[];
}

export function reseat(leads: readonly { readonly sid: string; readonly desk: number | null }[], hires: readonly string[], deskCount: number, spots: readonly Slot[]): Seating {
  const desks = new Map<string, number>();
  const used = new Set<number>();
  const out: string[] = [];
  const keep = leads.filter((l) => l.desk !== null && l.desk < deskCount);
  for (const l of keep) {
    desks.set(l.sid, l.desk!);
    used.add(l.desk!);
  }
  for (const l of leads.filter((x) => !keep.includes(x))) {
    const free = Array.from({ length: deskCount }, (_, i) => i).find((i) => !used.has(i));
    if (free === undefined) out.push(l.sid);
    else {
      desks.set(l.sid, free);
      used.add(free);
    }
  }
  const seated = new Map(hires.slice(0, spots.length).map((sid, i) => [sid, spots[i]!] as const));
  return { desks: new Map(leads.filter((l) => desks.has(l.sid)).map((l) => [l.sid, desks.get(l.sid)!])), spots: seated, out: [...out, ...hires.slice(spots.length)] };
}

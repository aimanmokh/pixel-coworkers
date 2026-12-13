import { applyDoc, applyPlan, DESKS, GRID, HIRE_SEATS, noWaiting, SLOTS } from '../core/building';
import type { LayoutDoc } from '../core/layout-doc/types';
import { MAIN } from '../core/floors/main';
import { layoutNotice, layoutPlan, validateLayout } from '../core/layout-file';
import type { Slot } from '../core/office';
import { Reservations } from '../core/reservations';
import { reseat } from '../core/reseat';
import type { AgentEvent } from '../core/types';
import type { Character, SimContext } from './character';
import type { OfficeDog } from './dog';
import { showPackNotice } from './pack-picker';
import { workStanding } from './seating';

/**
 * Switching the live office to another layout while people are in it: rebuild the plan and the
 * slot bookings, then give everyone a place in the new office (same desk number where it still
 * exists) and put them straight there. Anyone who no longer fits waits outside, like a newcomer
 * on a full day, and walks in when a place frees up.
 */

export interface LiveOffice {
  readonly chars: Map<string, Character>;
  readonly overflow: Map<string, AgentEvent>;
  readonly sim: SimContext;
  readonly dog: OfficeDog;
  /** Let someone waiting outside try again (the page's own arrival path); a roomier office lets them in. */
  readonly admit?: (ev: AgentEvent) => void;
}

/** Hire seats first, then standing room. */
export function hireSpots(): Slot[] {
  return [...HIRE_SEATS, ...workStanding()];
}

/**
 * Apply a saved layout document (null, invalid or made for an older building means the office as
 * shipped). Returns what to tell the user about it (an outdated layout), or null.
 */
export function applyLayoutDoc(doc: unknown, office: LiveOffice, now: number): string | null {
  const layout = doc === null ? null : validateLayout(doc);
  applyPlan(layout ? layoutPlan(layout) : MAIN);
  resettle(office, now);
  return layoutNotice(doc);
}

/**
 * Switch the live office to a version 3 layout document (any footprint, orientation, rooms and
 * furniture): applyDoc re-derives the plan, the street, the garden and the picture, then everyone
 * is re-seated as for any layout change. The entry point for saved per-project layouts, the
 * `layout` broadcast and the editor's test mode.
 */
export function applyOfficeDoc(doc: LayoutDoc, office: LiveOffice, now: number): void {
  applyDoc(doc);
  resettle(office, now);
}

/** Fresh bookings for the new plan, everyone to a place in it, the dog to its bed. */
function resettle(office: LiveOffice, now: number): void {
  office.sim.res = new Reservations({ ...SLOTS }, (x, y) => GRID.blocked(x, y), noWaiting);
  reseatEveryone(office);
  admitWaiting(office);
  office.dog.reset(now);
}

/** Leads first, then helpers: everyone waiting outside tries the new office (those still left out wait on). */
function admitWaiting({ overflow, admit }: LiveOffice): void {
  if (!admit) return;
  const waiting = [...overflow.values()].sort((a, b) => Number(a.t !== 'session') - Number(b.t !== 'session'));
  for (const ev of waiting) admit(ev);
}

/** Show the layout notice, if there is one, in the page's status line (shared with sprite-pack notices). */
export function showLayoutNotice(node: HTMLElement, note: string | null): void {
  if (note !== null) showPackNotice(node, note);
}

function waitOutside(c: Character, now: number): AgentEvent {
  if (c.parent) return { t: 'subagent_start', sid: c.sid, ts: now, parent: c.parent, label: c.project, role: c.role };
  return { t: 'session', sid: c.sid, ts: now, project: c.project, lastActive: Date.now(), ...(c.title ? { title: c.title } : {}) };
}

function reseatEveryone({ chars, overflow, sim }: LiveOffice): void {
  const all = [...chars.values()];
  const leads = all.filter((c) => !c.isSubagent()).sort((a, b) => (a.desk ?? 99) - (b.desk ?? 99));
  const hires = all.filter((c) => c.isSubagent());
  const seating = reseat(leads.map((c) => ({ sid: c.sid, desk: c.desk })), hires.map((c) => c.sid), DESKS.length, hireSpots());
  const seats = new Set(HIRE_SEATS);
  for (const c of leads) {
    const desk = seating.desks.get(c.sid);
    if (desk !== undefined) c.relocate(DESKS[desk]!.seat, desk, true, sim);
  }
  for (const c of hires) {
    const spot = seating.spots.get(c.sid);
    if (spot) c.relocate(spot, null, seats.has(spot), sim);
  }
  for (const sid of seating.out) {
    const c = chars.get(sid)!;
    overflow.set(sid, waitOutside(c, performance.now()));
    sim.res.release(sid);
    sim.crowd.release(sid);
    chars.delete(sid);
  }
}

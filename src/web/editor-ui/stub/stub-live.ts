import { applyPlan, DESKS, GRID, HIRE_SEATS, noWaiting, SLOTS } from '../../../core/building';
import { MAIN } from '../../../core/floors/main';
import { docPlan } from '../../../core/layout-doc/world';
import type { LayoutDoc } from '../../../core/layout-doc/types';
import { Reservations } from '../../../core/reservations';
import { reseat } from '../../../core/reseat';
import type { FloorPlan } from '../../../core/floorplan';
import { hireSpots, type LiveOffice as Office } from '../../office-reset';
import type { LiveOffice } from '../host';

/**
 * STUB (builder 4) for builder 5's applyDoc in office-reset.ts: put a version 3 document live and
 * re-seat everyone, the way applyLayoutDoc does for version 2. Replaced at merge; delete this file.
 */

function reseatAll({ chars, overflow, sim }: Office): void {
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
    overflow.set(sid, { t: 'session', sid: c.sid, ts: performance.now(), project: c.project, lastActive: Date.now() });
    sim.res.release(sid);
    sim.crowd.release(sid);
    chars.delete(sid);
  }
}

export function stubLiveOffice(office: () => Office): LiveOffice {
  let saved: LayoutDoc | null = null;
  const put = (plan: FloorPlan): void => {
    applyPlan(plan);
    const o = office();
    o.sim.res = new Reservations({ ...SLOTS }, (x, y) => GRID.blocked(x, y), noWaiting);
    reseatAll(o);
    o.dog.reset(performance.now());
  };
  return {
    apply(doc) {
      saved = doc;
      if (doc) put(docPlan(doc));
    },
    tryDraft: (doc) => put(docPlan(doc)),
    restore: () => put(saved ? docPlan(saved) : MAIN),
  };
}

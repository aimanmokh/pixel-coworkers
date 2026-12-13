import { describe, expect, it } from 'vitest';
import { DESKS, GRID, noWaiting, SLOTS } from '../src/core/building';
import { Crowd } from '../src/core/crowd';
import type { Tile } from '../src/core/path';
import { Reservations } from '../src/core/reservations';
import { Character } from '../src/web/character';
import type { SimContext } from '../src/web/character-types';
import { BOSS_ID } from '../src/web/character-walk';

/**
 * A lead finishing a turn walks to the boss to report: to the boss desk while the boss sits there,
 * to wherever the boss stands while they walk the office (Walk as Boss).
 */

const same = (a: Tile, b: Tile): boolean => a.x === b.x && a.y === b.y;
const reach = (a: Tile, b: Tile): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

interface World {
  readonly sim: SimContext;
  readonly lead: Character;
  boss: Tile | null;
  /** Move the boss (null: back in the chair). */
  moveBoss(t: Tile | null): void;
}

function world(boss: Tile | null): World {
  const crowd = new Crowd();
  const chars: Character[] = [];
  const w: World = {
    boss,
    lead: new Character('lead-1', 'proj', DESKS[0]!.seat, 0, 0, true),
    sim: {
      res: new Reservations({ ...SLOTS }, (x, y) => GRID.blocked(x, y), noWaiting),
      crowd,
      live: false,
      hour: 10,
      weather: 'clear',
      locate: () => undefined,
      occupied: (t, who) => w.sim.res.isTaken(t, who) || chars.some((c) => c.sid !== who && same(c.currentTile(), t)) || (w.boss !== null && same(w.boss, t)),
      bossAway: () => w.boss,
    },
    moveBoss(t) {
      w.boss = t;
      if (t) crowd.place(BOSS_ID, t);
      else crowd.release(BOSS_ID);
    },
  };
  chars.push(w.lead);
  w.moveBoss(boss);
  return w;
}

/** Run until the lead stands presenting the report; where they stand then (null if never). */
function untilPresenting(w: World, ms: number, from = 0, during?: (t: number) => void): Tile | null {
  for (let t = from; t < from + ms; t += 50) {
    during?.(t);
    w.lead.update(0.05, t, w.sim);
    if (w.lead.act() === 'report' && w.lead.intent?.arrivedAt !== null) return w.lead.currentTile();
  }
  return null;
}

/** A standable tile well away from the boss desk (the coffee machine's spot). */
const awayTile = (): Tile => ({ x: SLOTS.coffee![0]!.x, y: SLOTS.coffee![0]!.y });

describe('agents come to the boss, wherever the boss is', () => {
  it('reports at the boss desk while the boss is seated', () => {
    const w = world(null);
    w.lead.push({ sid: 'lead-1', ts: 0, t: 'turn_end' }, 0);
    const at = untilPresenting(w, 30_000);
    expect(at).not.toBeNull();
    expect(SLOTS.boss!.some((s) => same(s, at!))).toBe(true);
  });

  it('walks to the boss on foot and reports beside them, facing them', () => {
    const boss = awayTile();
    const w = world(boss);
    w.lead.push({ sid: 'lead-1', ts: 0, t: 'turn_end' }, 0);
    const at = untilPresenting(w, 30_000);
    expect(at).not.toBeNull();
    expect(reach(at!, boss)).toBe(1);
    expect(same(at!, boss)).toBe(false);
  });

  it('follows the boss who walks off before they get there', () => {
    const first = awayTile();
    const w = world(first);
    w.lead.push({ sid: 'lead-1', ts: 0, t: 'turn_end' }, 0);
    const second = { x: SLOTS.boss![0]!.x, y: SLOTS.boss![0]!.y + 2 };
    const at = untilPresenting(w, 30_000, 0, (t) => t === 500 && w.moveBoss(second));
    expect(at).not.toBeNull();
    expect(reach(at!, second)).toBe(1);
  });

  it('goes back to the desk when the boss sits down before they arrive', () => {
    const w = world(awayTile());
    w.lead.push({ sid: 'lead-1', ts: 0, t: 'turn_end' }, 0);
    const at = untilPresenting(w, 30_000, 0, (t) => t === 500 && w.moveBoss(null));
    expect(at).not.toBeNull();
    expect(SLOTS.boss!.some((s) => same(s, at!))).toBe(true);
  });
});

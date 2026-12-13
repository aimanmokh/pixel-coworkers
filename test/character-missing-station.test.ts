import { describe, expect, it } from 'vitest';
import { DESKS, GRID, noWaiting } from '../src/core/building';
import { Crowd } from '../src/core/crowd';
import { Reservations } from '../src/core/reservations';
import { Character } from '../src/web/character';
import type { SimContext } from '../src/web/character-types';

/** QA-01: a station whose furniture is gone has no slots; the agents sent there carry on without it. */

function sim(live = false): SimContext {
  return {
    res: new Reservations({}, (x, y) => GRID.blocked(x, y), noWaiting),
    crowd: new Crowd(),
    live,
    hour: 10,
    weather: 'clear',
    locate: () => undefined,
    occupied: () => false,
    bossAway: () => null,
  };
}

describe('an office missing a station', () => {
  it('a lead reporting to a boss desk that has no slots stays put and keeps going', () => {
    const s = sim();
    const lead = new Character('lead-1', 'proj', DESKS[0]!.seat, 0, 0, true);
    lead.push({ sid: 'lead-1', ts: 0, t: 'turn_end' }, 0);
    expect(() => {
      for (let t = 0; t < 60_000; t += 50) lead.update(0.05, t, s);
    }).not.toThrow();
  });

  it('a lead heading home past a coat rack that has no slots still leaves', () => {
    const s = sim(true);
    const lead = new Character('lead-1', 'proj', DESKS[0]!.seat, 0, 0, true);
    for (let t = 0; t < 2 * 60 * 60_000 && !lead.gone; t += 100) lead.update(0.1, t, s);
    expect(lead.gone).toBe(true);
  });
});

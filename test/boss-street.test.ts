import { afterEach, describe, expect, it, vi } from 'vitest';
import { PERSON_GAP } from '../src/web/boss-motion';
import { Civilians } from '../src/web/npc/civilians';
import { atZebra } from '../src/web/npc/crossing';
import { CROSS_X } from '../src/web/npc/pavement';
import { StreetPopulation, type StreetWorld } from '../src/web/npc/population';
import type { StreetInput } from '../src/web/npc/types';
import { CROSSING, FAR_PAVEMENT, KERB_Y, PAVEMENT, ROAD } from '../src/web/street-layout';
import { GIVE_WAY_X, Traffic, VEHICLE_SIZE } from '../src/web/traffic';
import { resetSite, SITES } from './helpers/sites';

vi.setConfig({ testTimeout: 60_000 });
afterEach(resetSite);

const far = { x: -100, y: 0, state: 'sleep' };
const world = (traffic: Traffic, more: Partial<StreetWorld> = {}): StreetWorld => ({ hour: 3, vehicles: traffic.vehicles, agents: [], dog: far, ...more });
const front = (v: { kind: keyof typeof VEHICLE_SIZE; x: number }): number => v.x + VEHICLE_SIZE[v.kind][0] / 2;

describe('where the boss holds the traffic', () => {
  it('on the stripes and on either kerb by them, not on the pavement or beside them', () => {
    const x = CROSSING.from + 1.5;
    expect(atZebra({ x, y: ROAD.from + 2 })).toBe(true);
    expect(atZebra({ x, y: KERB_Y + 0.5 })).toBe(true);
    expect(atZebra({ x, y: FAR_PAVEMENT.from + 0.5 })).toBe(true);
    expect(atZebra({ x, y: PAVEMENT.from + 0.5 })).toBe(false);
    expect(atZebra({ x: CROSSING.from - 1, y: KERB_Y + 0.5 })).toBe(false);
  });
});

describe.each([SITES[0]!, SITES[2]!, SITES.find((s) => s.name === 'template small-studio')!].map((s) => [s.name, s] as const))('vehicles and the boss on the zebra: %s', (_name, site) => {
  it('wait at the give-way line while the boss is on it, and drive on after', () => {
    site.apply();
    const traffic = new Traffic();
    const street = new StreetPopulation();
    const on = { x: CROSSING.from + 2, y: ROAD.from + 4 };
    const step = (t: number, boss: { x: number; y: number } | null): void => {
      traffic.update(50, t, 3);
      traffic.crossingOccupied = street.crossingOccupied();
      street.update(t, world(traffic, { boss }));
    };
    step(0, on);
    traffic.call('taxi', null);
    traffic.call('bike', null);
    const [taxi, bike] = traffic.vehicles;
    for (let t = 50; t < 30_000; t += 50) step(t, on);
    for (const v of [taxi!, bike!]) {
      expect(front(v)).toBeLessThanOrEqual(GIVE_WAY_X + 0.02);
      expect(front(v)).toBeGreaterThan(GIVE_WAY_X - 1);
    }
    for (let t = 30_000; t < 90_000; t += 50) step(t, { x: on.x, y: PAVEMENT.from });
    expect(traffic.vehicles).not.toContain(taxi);
  });

  it('a boss who just stands at the kerb lets them go after a while; on the stripes they always wait', () => {
    site.apply();
    const held = (y: number, ms: number): boolean => {
      const street = new StreetPopulation();
      const boss = { x: CROSSING.from + 2, y };
      for (let t = 1; t < ms; t += 50) street.update(t, world(new Traffic(), { boss }));
      return street.zebraHeld;
    };
    expect(held(KERB_Y + 0.5, 3000)).toBe(true);
    expect(held(KERB_Y + 0.5, 8000)).toBe(false);
    expect(held(ROAD.from + 2, 60_000)).toBe(true);
  });

  it('a vehicle already past the line keeps the boss off its lane until it has gone', () => {
    site.apply();
    const traffic = new Traffic();
    const street = new StreetPopulation();
    traffic.call('taxi', null);
    const v = traffic.vehicles[0]!;
    v.x = CROSSING.from + 1;
    street.update(0, world(traffic));
    const lane = Math.floor(v.y);
    const other = lane >= ROAD.from + 3 ? ROAD.from + 1 : ROAD.from + 4;
    expect(street.laneShut(CROSSING.from + 1, lane)).toBe(true);
    expect(street.laneShut(CROSSING.from + 1, other)).toBe(false);
    expect(street.laneShut(CROSSING.from + 1, PAVEMENT.from)).toBe(false);
    v.x = CROSSING.to + 20;
    street.update(50, world(traffic));
    expect(street.laneShut(CROSSING.from + 1, lane)).toBe(false);
  });

  it('the dog on the zebra holds them too', () => {
    site.apply();
    const street = new StreetPopulation();
    street.update(0, world(new Traffic(), { dog: { x: CROSSING.from + 2, y: ROAD.from + 1, state: 'walk' } }));
    expect(street.crossingOccupied()).toBe(true);
  });
});

describe('passers-by and the boss', () => {
  const input = (boss: StreetInput['boss']): StreetInput => ({ hour: 8.2, weekday: 2, weather: 'clear', night: false, street: { vehicles: [], bus: null }, agents: [], officeDogAtDoor: false, boss });

  /** The closest anyone comes to a boss standing at (x, y), once the first few seconds have let them notice. */
  function closest(seed: number, x: number, y: number, ms = 240_000): { gap: number; passed: number } {
    const sim = new Civilians(seed);
    const boss = { x, y, vx: 0 };
    let gap = Infinity;
    const passed = new Set<string>();
    for (let t = 0; t < ms; t += 50) {
      sim.update(t, input(boss));
      if (t < 5000) continue;
      for (const p of sim.people) {
        gap = Math.min(gap, Math.hypot(p.x - x, p.y - y));
        if (Math.abs(p.x - x) < 1 && Math.abs(p.y - y) < 2) passed.add(p.id);
      }
    }
    return { gap, passed: passed.size };
  }

  it('steer round a boss standing on the pavement', () => {
    for (const seed of [3, 19]) {
      const r = closest(seed, CROSSING.to + 4, PAVEMENT.from + 1);
      expect(r.gap).toBeGreaterThan(PERSON_GAP * 0.7);
    }
  });

  it('walk round a boss standing in their way on the zebra', () => {
    for (const seed of [5, 23]) {
      const r = closest(seed, CROSS_X.out, ROAD.from + 3);
      expect(r.passed).toBeGreaterThan(0);
      expect(r.gap).toBeGreaterThan(PERSON_GAP * 0.9);
    }
  });
});

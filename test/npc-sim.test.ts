import { describe, expect, it, vi } from 'vitest';

vi.setConfig({ testTimeout: 60_000 });
import { BusQueue } from '../src/web/npc/bus-queue';
import { Civilian, type Tick } from '../src/web/npc/civilian';
import { Civilians } from '../src/web/npc/civilians';
import { SCENE_FROM, SCENE_TO } from '../src/web/npc/pavement';
import { BUS_STOP_KERB, BUS_STOP_X, CROSSING, NEAR_LANE_Y, PAVEMENT, ROAD, SHELTER } from '../src/web/street-layout';
import { CROSS_X, band } from '../src/web/npc/pavement';
import type { Body } from '../src/web/npc/steer';
import type { StreetInput, StreetView, VehicleView } from '../src/web/npc/types';
import { crowdFor, MAX_CIVILIANS } from '../src/web/npc/schedule';

const quiet: StreetView = { vehicles: [], bus: null };

function input(hour: number, street: StreetView = quiet, extra: Partial<StreetInput> = {}): StreetInput {
  return { hour, weekday: 2, weather: 'clear', night: hour < 6.5 || hour >= 19.25, street, agents: [], officeDogAtDoor: false, ...extra };
}

function run(sim: Civilians, ms: number, at: (t: number) => StreetInput, each?: (t: number) => void, from = 0): void {
  for (let t = from; t < from + ms; t += 50) {
    sim.update(t, at(t));
    each?.(t);
  }
}

describe('civilian population', () => {
  it('keeps to the crowd for the hour, capped', () => {
    for (const hour of [3, 8, 12.5, 18, 22]) {
      const sim = new Civilians(7);
      let most = 0;
      run(sim, 120_000, () => input(hour), () => (most = Math.max(most, sim.people.length)));
      expect(most).toBeLessThanOrEqual(MAX_CIVILIANS);
      expect(most).toBeGreaterThanOrEqual(Math.min(crowdFor(hour, 2, 'clear'), 3));
      expect(most).toBeLessThanOrEqual(crowdFor(hour, 2, 'clear') + 1);
    }
  });

  it('keeps everyone on the pavement or the shelter pad, and off the road outside the crossing', () => {
    const sim = new Civilians(11);
    const bad: string[] = [];
    run(sim, 300_000, () => input(8.2), () => {
      for (const p of sim.people) {
        const onPad = p.x >= SHELTER.x - 1 && p.x <= SHELTER.x + SHELTER.w + 1 && p.y >= SHELTER.y && ['to-shelter', 'wait-bus', 'huddle', 'board'].includes(p.mode);
        if (p.y < PAVEMENT.from && !onPad) bad.push(`${p.mode} off the pavement at ${p.x},${p.y}`);
        const onRoad = p.y > ROAD.from + 0.05 && p.y < ROAD.to + 0.95;
        if (onRoad && (p.mode !== 'cross' || p.x < CROSSING.from || p.x > CROSSING.to + 1)) bad.push(`${p.mode} on the road at ${p.x},${p.y}`);
      }
    });
    expect(bad.slice(0, 3)).toEqual([]);
  });

  it('walkers never walk through each other', () => {
    for (const seed of [1, 2, 3]) {
      const sim = new Civilians(seed);
      let worst = Infinity;
      run(sim, 240_000, () => input(18), () => {
        const on = sim.people.filter((p) => p.mode === 'walk' && p.alpha >= 1);
        for (let i = 0; i < on.length; i++)
          for (let j = i + 1; j < on.length; j++) {
            const [a, b] = [on[i]!, on[j]!];
            if (a.side !== b.side) continue;
            if (Math.abs(a.y - b.y) < 0.25) worst = Math.min(worst, Math.abs(a.x - b.x));
          }
      });
      expect(worst).toBeGreaterThan(0.3);
    }
  });

  it('enter and leave beyond the frame, never popping in on screen', () => {
    const sim = new Civilians(5);
    const seen = new Set<string>();
    const popped: number[] = [];
    sim.update(0, input(12));
    sim.people.forEach((p) => seen.add(p.id));
    run(sim, 120_000, () => input(12), () => {
      for (const p of sim.people) {
        if (seen.has(p.id)) continue;
        seen.add(p.id);
        if (p.x > SCENE_FROM + 1 && p.x < SCENE_TO - 1) popped.push(p.x);
      }
    }, 50);
    expect(popped).toEqual([]);
  });
});

const speeding = (x: number): VehicleView => ({ kind: 'taxi', x, y: NEAR_LANE_Y, len: 4.5, wide: 1.8, speed: 9 });

describe('crossing at the zebra', () => {
  it('nobody steps onto the road while traffic keeps coming', () => {
    const sim = new Civilians(21);
    const street = { vehicles: [speeding(CROSSING.from - 6)], bus: null };
    let waited = false;
    let stepped = false;
    run(sim, 300_000, () => input(12, street), () => {
      for (const p of sim.people) {
        if (p.mode === 'cross') stepped = true;
        if (p.mode === 'kerb') waited = true;
      }
    });
    expect(stepped).toBe(false);
    expect(waited).toBe(true);
    expect(sim.crossingOccupied()).toBe(sim.people.some((p) => p.mode === 'kerb'));
  });

  it('crosses to the other pavement when the road is clear, and holds the crossing meanwhile', () => {
    const sim = new Civilians(21);
    let crossed = 0;
    let heldWhileCrossing = true;
    const side = new Map<string, string>();
    run(sim, 300_000, () => input(12), () => {
      for (const p of sim.people) {
        if (p.mode === 'cross' && !sim.crossingOccupied()) heldWhileCrossing = false;
        const before = side.get(p.id);
        if (before && before !== p.side) crossed += 1;
        side.set(p.id, p.side);
      }
    });
    expect(crossed).toBeGreaterThan(0);
    expect(heldWhileCrossing).toBe(true);
  });
});

/** Someone crossing back to the near pavement, from the far kerb. */
function crosser(): Civilian {
  return new Civilian({
    id: 'civ-x', archetype: 'commuter', side: 'far', heading: -1, x: CROSS_X.back + 1.5, want: 1, prop: null, umbrella: null,
    bundled: false, errand: { kind: 'cross' }, stops: [], jitter: 0, patienceMs: 60_000, born: -1000,
  });
}

type Sample = { readonly t: number; readonly x: number; readonly y: number; readonly w: Body | null };

/** Run a crosser alone, plus anyone given; returns their positions tick by tick. */
function crossWith(walker: (t: number) => Body | null): Sample[] {
  const c = crosser();
  const queue = new BusQueue();
  const out: Sample[] = [];
  for (let t = 0; t < 20_000; t += 50) {
    const w = walker(t);
    const tick: Tick = { dt: 50, now: t, street: quiet, bodies: [c.asWalker(), ...(w ? [w] : [])], queue, kerbBlocked: [], kerbTaken: [] };
    c.update(tick);
    out.push({ t, x: c.x, y: c.y, w });
  }
  return out;
}

describe('stepping off the zebra', () => {
  it('waits at the kerb for someone walking past along the pavement, instead of stepping into them', () => {
    const landing = crossWith(() => null).find((s) => s.y < ROAD.from - 0.2)!.t;
    const lane = band('near', CROSS_X.back).max - 0.12;
    // A walker heading -x along the kerb side, level with the crossing just as the crosser steps up.
    const walker = (t: number): Body => ({ id: 'civ-w', x: CROSS_X.back + 0.8 - ((t - landing) / 1000) * 1.0, y: lane, vx: -1 });
    const near = crossWith(walker).filter((s) => s.y < ROAD.from);
    const closest = Math.min(...near.map((s) => Math.hypot(s.x - s.w!.x, s.y - s.w!.y)));
    expect(closest).toBeGreaterThan(0.3);
  });
});

describe('bus stop', () => {
  it('people queue in rush hour and board when the doors open', () => {
    const sim = new Civilians(4);
    run(sim, 120_000, () => input(8));
    const waiting = sim.people.filter((p) => p.mode === 'wait-bus').map((p) => p.id);
    expect(waiting.length).toBeGreaterThan(0);
    const open: StreetView = { vehicles: [], bus: { doorsOpen: true, doors: BUS_STOP_KERB } };
    const gone: string[] = [];
    run(sim, 20_000, () => input(8, open), () => {
      for (const id of waiting) if (!gone.includes(id) && !sim.people.some((p) => p.id === id)) gone.push(id);
    }, 120_000);
    expect(gone.length).toBe(waiting.length);
    expect(sim.queue.size).toBeLessThan(waiting.length + 6);
  });

  it('walkers keep to the building side past a bus standing at the stop, clear of its doors', () => {
    const bus: VehicleView = { kind: 'bus', x: BUS_STOP_X, y: NEAR_LANE_Y, len: 12, wide: 2.5, speed: 0 };
    const sim = new Civilians(6);
    const lane = band('near', BUS_STOP_X);
    const byDoors: number[] = [];
    run(sim, 120_000, () => input(12, { vehicles: [bus], bus: { doorsOpen: false, doors: BUS_STOP_KERB } }), () => {
      for (const p of sim.people) {
        if (p.side === 'near' && p.mode === 'walk' && Math.abs(p.x - BUS_STOP_X) < 5) byDoors.push(p.y);
      }
    });
    expect(byDoors.length).toBeGreaterThan(50);
    const kerbSide = byDoors.filter((y) => y > (lane.min + lane.max) / 2 + 0.1).length;
    expect(kerbSide / byDoors.length).toBeLessThan(0.1);
  });

  it('nobody boards while the doors are shut', () => {
    const sim = new Civilians(4);
    let boarded = false;
    run(sim, 200_000, () => input(8), () => {
      if (sim.people.some((p) => p.mode === 'board')) boarded = true;
    });
    expect(boarded).toBe(false);
  });
});

describe('reactions', () => {
  it('passers-by stop and look up when the office celebrates', () => {
    const sim = new Civilians(9);
    run(sim, 30_000, () => input(12));
    sim.notice(30_000);
    expect(sim.people.some((p) => p.stop?.kind === 'look-up')).toBe(true);
  });

  it('hurry or open umbrellas in the rain, slow down in the snow', () => {
    const rain = new Civilians(3);
    run(rain, 60_000, () => input(12, quiet, { weather: 'rain' }));
    expect(rain.people.some((p) => p.umbrella !== null)).toBe(true);
    const snow = new Civilians(3);
    run(snow, 60_000, () => input(12, quiet, { weather: 'snow' }));
    expect(snow.people.every((p) => p.bundled)).toBe(true);
  });
});

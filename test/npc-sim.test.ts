import { describe, expect, it, vi } from 'vitest';

vi.setConfig({ testTimeout: 60_000 });
import { Civilians } from '../src/web/npc/civilians';
import { SCENE_FROM, SCENE_TO } from '../src/web/npc/pavement';
import { BUS_STOP_KERB, CROSSING, PAVEMENT, ROAD, SHELTER } from '../src/web/street-layout';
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

const speeding = (x: number): VehicleView => ({ kind: 'taxi', x, y: 39.5, len: 4.5, wide: 1.8, speed: 9 });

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

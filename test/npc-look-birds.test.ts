import { describe, expect, it } from 'vitest';
import { isDawn, Pigeons } from '../src/web/npc/birds';
import { civilianLook } from '../src/web/npc/look';
import { seeded } from '../src/web/npc/rng';
import { BusQueue } from '../src/web/npc/bus-queue';
import { Civilian } from '../src/web/npc/civilian';
import { TrafficView } from '../src/web/npc/street-api';
import { lookFor } from '../src/web/people/look';
import type { Vehicle } from '../src/web/traffic';
import { BUS_STOP_KERB, BUS_STOP_X } from '../src/web/street-layout';

describe('civilian looks', () => {
  it('are civilians: never a lanyard, tie or office pen', () => {
    for (let i = 0; i < 300; i++) {
      const l = civilianLook(`civ-${i}`, i % 2 ? 'commuter' : 'student', i % 5 === 0);
      expect(l.extras.some((e) => e === 'lanyard' || e === 'tie' || e === 'pen' || e === 'pencil')).toBe(false);
      expect(l.team).toBeNull();
    }
  });

  it('are unique per person and muted next to the generated look', () => {
    const keys = new Set(Array.from({ length: 50 }, (_, i) => civilianLook(`p${i}`, 'tourist', false).key));
    expect(keys.size).toBe(50);
    const sat = (hex: string): number => {
      const n = parseInt(hex.slice(1, 7), 16);
      const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
      return Math.max(...c) - Math.min(...c);
    };
    const base = lookFor('p1');
    expect(sat(civilianLook('p1', 'tourist', false).top[0])).toBeLessThanOrEqual(sat(base.top[0]));
  });

  it('dress for the archetype and the snow', () => {
    expect(civilianLook('j1', 'jogger', false).outfit).toBe('tee');
    expect(civilianLook('n1', 'nightshift', false).outfit).toBe('hoodie');
    for (let i = 0; i < 40; i++) expect(['hoodie', 'blazer']).toContain(civilianLook(`s${i}`, 'phoner', true).outfit);
  });
});

describe('dawn pigeons', () => {
  it('land only at dawn', () => {
    expect(isDawn(6)).toBe(true);
    expect(isDawn(12)).toBe(false);
    const noon = new Pigeons(seeded(1));
    for (let t = 0; t < 60_000; t += 100) noon.update(t, 100, 12, []);
    expect(noon.birds.length).toBe(0);
    const dawn = new Pigeons(seeded(1));
    for (let t = 0; t < 5_000; t += 100) dawn.update(t, 100, 6, []);
    expect(dawn.birds.length).toBeGreaterThan(2);
  });

  it('take off when someone walks up, and are gone a moment later', () => {
    const p = new Pigeons(seeded(2));
    for (let t = 0; t < 5_000; t += 100) p.update(t, 100, 6, []);
    const b = p.birds[0]!;
    p.update(5_100, 100, 6, [[b.x + 0.5, b.y]]);
    expect(p.birds.some((x) => x.state === 'fly')).toBe(true);
    for (let t = 5_200; t < 9_000; t += 100) p.update(t, 100, 6, [[b.x + 0.5, b.y]]);
    expect(p.birds.every((x) => x.x !== b.x || x.state === 'fly')).toBe(true);
  });
});

describe('street seam', () => {
  const bus = (x: number, waited: number): Vehicle => ({ id: 1, kind: 'bus', x, y: 36.5, stopAt: BUS_STOP_X, waited, speed: 0, hazardUntil: 0, hold: 0, sign: null });

  it('reads vehicle speeds and the bus doors from traffic', () => {
    const view = new TrafficView();
    const v: Vehicle = { id: 2, kind: 'taxi', x: 0, y: 39.5, stopAt: null, waited: 0, speed: 9, hazardUntil: 0, hold: 0, sign: null };
    expect(view.read([v]).vehicles[0]!.speed).toBe(9);
    expect(view.read([bus(BUS_STOP_X, 1000)]).bus).toEqual({ doorsOpen: true, doors: BUS_STOP_KERB });
    expect(view.read([bus(BUS_STOP_X, 100)]).bus?.doorsOpen).toBe(false);
    expect(view.read([bus(BUS_STOP_X - 4, 0)]).bus).toBeNull();
  });

  it('a passenger released by the queue walks to the door and fades in', () => {
    const q = new BusQueue();
    const c = new Civilian({ id: 'a', archetype: 'commuter', side: 'near', heading: 1, x: 4, want: 1.3, prop: null, umbrella: null, bundled: false, errand: { kind: 'bus' }, stops: [], jitter: 0, patienceMs: 1e9, born: -10_000 });
    c.waitAt(q.join('a')!);
    const street = { vehicles: [], bus: { doorsOpen: true, doors: BUS_STOP_KERB } };
    let now = 0;
    let faded = false;
    for (; now < 10_000 && c.mode !== 'gone'; now += 50) {
      q.update(true, now);
      c.update({ dt: 50, now, street, bodies: [], queue: q, kerbBlocked: [], kerbTaken: [] });
      if (c.alpha < 1 && c.alpha > 0) faded = true;
    }
    expect(c.mode).toBe('gone');
    expect(faded).toBe(true);
    expect(BUS_STOP_KERB.some(([x, y]) => Math.hypot(c.x - x, c.y - y) < 0.1)).toBe(true);
    expect(q.size).toBe(0);
  });
});

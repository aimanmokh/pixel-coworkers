import { describe, expect, it, vi } from 'vitest';
import { BOARD_GAP_MS, Commute, type BusStop, type Point, type Rider } from '../src/web/commute';
import { trafficBusStop } from '../src/web/bus-stop';
import { BENCH, BusQueue } from '../src/web/npc/bus-queue';
import { Civilians } from '../src/web/npc/civilians';
import { TrafficView } from '../src/web/npc/street-api';
import type { StreetInput } from '../src/web/npc/types';
import { BEACONS, BUILDING, BUS_STOP_WAIT, CROSSING, FORECOURT, KERB_Y, LAMPS, PAVEMENT, ROAD, SHELTER, STREET_PROPS, TREES } from '../src/web/street-layout';
import { Traffic, VEHICLE_SIZE } from '../src/web/traffic';

vi.setConfig({ testTimeout: 60_000 });

/**
 * Crowds on the street (docs/STANDARD.md): the bus queue keeps one person to a place at the
 * shelter and by the bus doors, nobody stands in the road, and nothing stops on the zebra.
 */

const dist = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);
const stop = trafficBusStop(new Traffic());
const civilianSpots: Point[] = [...BENCH, ...BUS_STOP_WAIT].map(([x, y]) => ({ x, y }));
/** Where passers-by stand in line at the shelter once the bench and the plan's spots are taken. */
const STAND_SPOTS: Point[] = ((): Point[] => {
  const q = new BusQueue();
  return Array.from({ length: 12 }, (_, i) => q.join(`p${i}`)).filter((s) => s !== null).map((s) => ({ x: s!.x, y: s!.y }));
})();

/** Distance from p to the segment a-b. */
function toSegment(p: Point, a: Point, b: Point): number {
  const l = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
  const t = l === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / l));
  return dist(p, { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) });
}

describe('the bus queue for helpers', () => {
  it('lines up along the kerb in front of the shelter, by the bus doors, a stride apart', () => {
    expect(stop.queue.length).toBeGreaterThanOrEqual(16);
    for (let i = 0; i < stop.queue.length; i++) {
      const q = stop.queue[i]!;
      expect(q.y).toBeGreaterThan(PAVEMENT.to + 1);
      expect(q.y).toBeLessThan(ROAD.from);
      for (let j = i + 1; j < stop.queue.length; j++) expect(dist(q, stop.queue[j]!)).toBeGreaterThanOrEqual(0.6);
      for (const c of civilianSpots) expect(dist(q, c)).toBeGreaterThanOrEqual(0.6);
    }
    const front = stop.queue[0]!;
    expect(Math.min(...stop.doors.map((d) => Math.abs(d.x - front.x)))).toBeLessThan(0.5);
    expect(front.x).toBeGreaterThanOrEqual(SHELTER.x - 1);
  });

  it('keeps every place clear of the lamps, bins, beacons and tree pits on the kerb', () => {
    const onKerb = [...LAMPS, ...BEACONS, ...STREET_PROPS.map(([, x, y]) => [x, y] as const), ...TREES.filter((t) => t.pit).map((t) => [t.x, t.y] as const)]
      .filter(([, y]) => y === KERB_Y)
      .map(([x]) => x + 0.5);
    for (const q of stop.queue) for (const x of onKerb) expect(Math.abs(q.x - x), `place at ${q.x.toFixed(1)}`).toBeGreaterThanOrEqual(0.6);
  });

  it('walks to and from the office clear of anyone waiting in it', () => {
    const route = [...stop.route];
    for (const q of stop.queue) {
      for (let i = 0; i + 1 < route.length; i++) expect(toSegment(q, route[i]!, route[i + 1]!)).toBeGreaterThanOrEqual(0.6);
    }
  });

  it('walks between the bus and the door along the forecourt, leaving the pavement at the forecourt\'s corner', () => {
    const onPavement = stop.route.filter((p) => p.y >= PAVEMENT.from);
    for (const p of onPavement) expect(p.x).toBeLessThan(FORECOURT.from + 2);
    const forecourt = stop.route.filter((p) => p.y > BUILDING.y1 && p.y < PAVEMENT.from);
    expect(forecourt.length).toBeGreaterThanOrEqual(2);
    for (const p of forecourt) expect(p.x).toBeGreaterThanOrEqual(FORECOURT.from + 1);
    const waiting = [...civilianSpots, ...STAND_SPOTS];
    const route = [...stop.route];
    for (const w of waiting) for (let i = 0; i + 1 < route.length; i++) expect(toSegment(w, route[i]!, route[i + 1]!)).toBeGreaterThanOrEqual(0.6);
  });

  it('gives every helper waiting their own place, however many', () => {
    const c = new Commute(stop);
    const riders = Array.from({ length: 20 }, (_, i) => rider(`h${i}`));
    riders.forEach((r) => c.depart(r, 0));
    const ends = riders.map((r) => r.street!.pts.at(-1)!);
    for (let i = 0; i < ends.length; i++) for (let j = i + 1; j < ends.length; j++) expect(dist(ends[i]!, ends[j]!)).toBeGreaterThanOrEqual(0.6);
  });

  it('boards one at a time through the nearest door, a gap apart', () => {
    let open = false;
    const fake: BusStop = { ...stop, doorsOpen: () => open, call: () => undefined };
    const c = new Commute(fake);
    const riders = Array.from({ length: 4 }, (_, i) => rider(`h${i}`));
    riders.forEach((r) => c.depart(r, 0));
    riders.forEach(finish);
    c.update(100);
    open = true;
    const started: number[] = [];
    for (let t = 200; t < 200 + 6 * BOARD_GAP_MS; t += 50) {
      c.update(t);
      riders.forEach((r, i) => {
        if (started[i] === undefined && r.street && !r.street.done) started[i] = t;
      });
    }
    expect(started.filter((t) => t !== undefined)).toHaveLength(4);
    const sorted = [...started].sort((a, b) => a - b);
    for (let i = 1; i < sorted.length; i++) expect(sorted[i]! - sorted[i - 1]!).toBeGreaterThanOrEqual(BOARD_GAP_MS - 50);
    for (const r of riders) {
      const door = r.street!.pts.at(-1)!;
      expect(stop.doors.some((d) => d.x === door.x && d.y === door.y)).toBe(true);
    }
  });
});

describe('civilians around the stop and the crossing', () => {
  it('nobody stands on anybody, nor in the road, with helpers queueing at the stop', () => {
    for (const [seed, hour] of [[3, 8.2], [8, 12.5], [5, 17.6], [9, 21]] as const) {
      const sim = new Civilians(seed);
      const traffic = new Traffic();
      const view = new TrafficView();
      const agents = stop.queue.slice(0, 10).map((q) => [q.x, q.y] as const);
      const bad: string[] = [];
      const lasting = new Map<string, number>();
      for (let t = 0; t < 240_000; t += 50) {
        traffic.update(50, t, hour);
        traffic.crossingOccupied = sim.crossingOccupied();
        const input: StreetInput = { hour, weekday: 2, weather: 'clear', night: hour > 19, street: view.read(traffic.vehicles), agents, officeDogAtDoor: false };
        sim.update(t, input);
        bad.push(...standingFaults(sim, agents, lasting).map((f) => `${seed}@${t}: ${f}`));
      }
      expect(bad.slice(0, 5).join(" | ")).toEqual("");
    }
  });
});

describe('vehicles and the zebra', () => {
  it('never come to a stop on the stripes, even queueing behind a taxi', () => {
    const traffic = new Traffic();
    const bad: string[] = [];
    for (let t = 0; t < 400_000; t += 50) {
      if (t % 9_000 === 0) traffic.call('taxi', 20);
      if (t % 13_000 === 0) traffic.call('van', 24);
      traffic.update(50, t, 17.5);
      for (const v of traffic.vehicles) {
        const half = VEHICLE_SIZE[v.kind][0] / 2;
        const onStripes = v.x + half > CROSSING.from && v.x - half < CROSSING.to + 1;
        if (v.speed === 0 && onStripes) bad.push(`${v.kind} at ${v.x.toFixed(1)}`);
      }
    }
    expect(bad.slice(0, 3)).toEqual([]);
  });
});

/** Faults that last: two people standing within half a metre, or someone standing in the road. */
function standingFaults(sim: Civilians, agents: readonly (readonly [number, number])[], lasting: Map<string, number>): string[] {
  const still = sim.people.filter((p) => !p.moving && p.alpha >= 1 && p.mode !== 'board' && p.mode !== 'gone');
  const now: string[] = [];
  for (const p of still) {
    if (p.y > ROAD.from + 0.05 && p.y < ROAD.to + 0.95) now.push(`${p.mode} standing in the road at ${p.x.toFixed(2)},${p.y.toFixed(2)}`);
    for (const [x, y] of agents) if (Math.hypot(p.x - x, p.y - y) < 0.5) now.push(`${p.id} ${p.mode} on a helper at ${x.toFixed(2)},${y.toFixed(2)}`);
  }
  for (let i = 0; i < still.length; i++)
    for (let j = i + 1; j < still.length; j++) {
      const [a, b] = [still[i]!, still[j]!];
      if (Math.hypot(a.x - b.x, a.y - b.y) < 0.5) now.push(`${a.id} ${a.mode} ~ ${b.id} ${b.mode} at ${a.x.toFixed(2)},${a.y.toFixed(2)}`);
    }
  const keys = new Set(now);
  for (const k of [...lasting.keys()]) if (!keys.has(k)) lasting.delete(k);
  for (const k of keys) lasting.set(k, (lasting.get(k) ?? 0) + 1);
  // A step past someone overlaps for a moment; a fault is one that lasts half a second.
  return now.filter((k) => lasting.get(k)! === 10);
}

function rider(sid: string): Rider {
  return { sid, hiddenUntil: 0, street: null, enterBuilding: () => undefined };
}

function finish(r: Rider): void {
  if (r.street) r.street.done = true;
}


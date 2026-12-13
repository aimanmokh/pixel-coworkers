import { describe, expect, it } from 'vitest';
import { stopFor, Traffic, VEHICLE_SIZE } from '../src/web/traffic';
import { BUS_STOP_KERB, BUS_STOP_X, CROSSING, DOOR_X, NO_STOPPING } from '../src/web/street-layout';
import { busHeadway, DEFAULT_SIGN, doorsOpen, GIVE_WAY_X, rushHour, type BusDoorEvent } from '../src/web/traffic';

const run = (t: Traffic, ms: number, from = 0): number => {
  let now = from;
  for (let i = 0; i < ms / 50; i++) t.update(50, (now += 50), 12);
  return now;
};

describe('street traffic', () => {
  it('pulls a taxi over near the door, clear of the crossing and its zig-zags, waits, then drives on and away', () => {
    const t = new Traffic();
    const door = DOOR_X;
    t.call('taxi', door);
    const stop = stopFor('taxi', door);
    const half = VEHICLE_SIZE.taxi[0] / 2;
    expect(stop + half <= NO_STOPPING.from || stop - half >= NO_STOPPING.to).toBe(true);
    expect(Math.abs(stop - door)).toBeLessThan(10);
    // Long enough to come on past the bus stop, beyond the picture's left edge, and pull in.
    let now = run(t, 8000);
    const taxi = t.vehicles.find((v) => v.stopAt === stop)!;
    expect(taxi.x).toBeCloseTo(stop, 1);
    now = run(t, 20_000, now);
    expect(t.vehicles.some((v) => v.stopAt === stop)).toBe(false);
  });

  it('stops the bus at the shelter whatever stop it is asked for', () => {
    expect(stopFor('bus', 21)).toBe(BUS_STOP_X);
  });

  it('sends one bus at a time however many hires arrive', () => {
    const t = new Traffic();
    t.call('bus', DOOR_X);
    t.call('bus', DOOR_X);
    expect(t.vehicles.filter((v) => v.kind === 'bus')).toHaveLength(1);
  });

  it('sends one van for a burst of web fetches, not a convoy, and another once it has gone', () => {
    const t = new Traffic();
    let now = 0;
    for (let i = 0; i < 6; i++) {
      t.call('van', null);
      for (let k = 0; k < 10; k++) t.update(50, (now += 50), 23.5);
    }
    expect(t.vehicles.filter((v) => v.kind === 'van')).toHaveLength(1);
    for (let k = 0; k < 400; k++) t.update(50, (now += 50), 23.5);
    t.call('van', null);
    expect(t.vehicles.filter((v) => v.kind === 'van')).toHaveLength(1);
  });

  it('keeps a little ambient traffic going by day', () => {
    const t = new Traffic();
    let seen = 0;
    let now = 0;
    for (let i = 0; i < 1200; i++) {
      t.update(50, (now += 50), 12);
      seen = Math.max(seen, t.vehicles.length);
    }
    expect(seen).toBeGreaterThan(0);
  });
});

describe('street traffic lanes', () => {
  it('keeps passing vans out of the kerb lane where taxis and buses stop', async () => {
    const { NEAR_LANE_Y, FAR_LANE_Y } = await import('../src/web/traffic');
    const t = new Traffic();
    t.call('bus', 21);
    t.call('van', null);
    expect(t.vehicles.find((v) => v.kind === 'bus')!.y).toBe(NEAR_LANE_Y);
    expect(t.vehicles.find((v) => v.kind === 'van')!.y).toBe(FAR_LANE_Y);
  });
});

describe('street traffic spacing', () => {
  it('never lets a vehicle drive into the one ahead in its lane (a taxi queues behind the stopped bus)', () => {
    const t = new Traffic();
    t.call('bus', 21);
    let now = 0;
    for (let i = 0; i < 30; i++) t.update(50, (now += 50), 3);
    t.call('taxi', 20);
    for (let i = 0; i < 600; i++) {
      t.update(50, (now += 50), 3);
      const bus = t.vehicles.find((v) => v.kind === 'bus');
      const taxi = t.vehicles.find((v) => v.kind === 'taxi');
      if (!bus || !taxi) continue;
      const gap = bus.x - VEHICLE_SIZE.bus[0] / 2 - (taxi.x + VEHICLE_SIZE.taxi[0] / 2);
      expect(gap).toBeGreaterThanOrEqual(1.5 - 1e-6);
    }
  });
});

const ticks = (t: Traffic, n: number, from: number, hour = 3): number => {
  let now = from;
  for (let i = 0; i < n; i++) t.update(50, (now += 50), hour);
  return now;
};

describe('the bus stop, for the people side', () => {
  it('opens the doors at the stop, tells listeners where to step off, and closes them before leaving', () => {
    const t = new Traffic();
    const events: BusDoorEvent[] = [];
    t.onBusDoors((e) => events.push(e));
    t.call('bus', BUS_STOP_X);
    expect(t.busArrivingAt(0)).not.toBeNull();
    let now = 0;
    let open = false;
    for (let i = 0; i < 400; i++) {
      now = ticks(t, 1, now);
      const bus = t.vehicles.find((v) => v.kind === 'bus')!;
      if (bus && doorsOpen(bus)) open = true;
      if (bus && doorsOpen(bus)) expect(t.busAtStop()).toBe(bus);
    }
    expect(open).toBe(true);
    expect(events.map((e) => e.phase)).toEqual(['open', 'close']);
    expect(events[0]!.kerb).toBe(BUS_STOP_KERB);
    expect(events[0]!.bus.sign).toEqual(DEFAULT_SIGN);
  });

  it('holds the doors open while people board', () => {
    const t = new Traffic();
    t.call('bus', BUS_STOP_X);
    let now = 0;
    while (!t.busAtStop() || !doorsOpen(t.busAtStop()!)) now = ticks(t, 1, now);
    t.holdBus(4000);
    now = ticks(t, 60, now);
    expect(doorsOpen(t.busAtStop()!)).toBe(true);
  });

  it('carries the destination it was called with', () => {
    const t = new Traffic();
    t.call('bus', BUS_STOP_X, { text: 'SHOP-API', colour: '#e05d5d' });
    expect(t.vehicles[0]!.sign!.text).toBe('SHOP-API');
  });

  it('runs to a timetable, most often at rush hour, none in the small hours', () => {
    expect(busHeadway(8.5, true)!).toBeLessThan(busHeadway(13, true)!);
    expect(busHeadway(3, true)).toBeNull();
    expect(rushHour(8.5, false)).toBe(false);
    expect(rushHour(17.2, true)).toBe(true);
  });
});

describe('the zebra crossing', () => {
  it('stops cars at the give-way line while someone is on it, then lets them go', () => {
    const t = new Traffic();
    t.crossingOccupied = true;
    t.call('van', null);
    let now = ticks(t, 200, 0);
    const van = t.vehicles.find((v) => v.kind === 'van')!;
    expect(van.x + VEHICLE_SIZE.van[0] / 2).toBeCloseTo(GIVE_WAY_X, 1);
    t.crossingOccupied = false;
    now = ticks(t, 40, now);
    expect(van.x + VEHICLE_SIZE.van[0] / 2).toBeGreaterThan(CROSSING.to + 1);
  });

  it('lets a car already over the line drive on', () => {
    const t = new Traffic();
    t.call('taxi', null);
    let now = 0;
    while (t.vehicles[0]!.x + VEHICLE_SIZE.taxi[0] / 2 < GIVE_WAY_X + 0.5) now = ticks(t, 1, now);
    t.crossingOccupied = true;
    const x = t.vehicles[0]!.x;
    ticks(t, 10, now);
    expect(t.vehicles[0]!.x).toBeGreaterThan(x + 1);
  });
});

describe('hazard lights', () => {
  it('flash on a vehicle standing at a stop first', () => {
    const t = new Traffic();
    t.call('bus', BUS_STOP_X);
    let now = 0;
    while (!t.busAtStop()) now = ticks(t, 1, now);
    const v = t.hazard(now);
    expect(v?.kind).toBe('bus');
    expect(v!.hazardUntil).toBe(now + 3000);
  });

  it('do nothing on an empty street', () => {
    expect(new Traffic().hazard(0)).toBeNull();
  });
});

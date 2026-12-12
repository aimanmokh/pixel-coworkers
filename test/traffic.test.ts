import { describe, expect, it } from 'vitest';
import { stopFor, Traffic, VEHICLE_SIZE } from '../src/web/traffic';
import { BUS_STOP_X, CROSSING } from '../src/web/street-layout';

const run = (t: Traffic, ms: number, from = 0): number => {
  let now = from;
  for (let i = 0; i < ms / 50; i++) t.update(50, (now += 50), false);
  return now;
};

describe('street traffic', () => {
  it('pulls a taxi over by the door, short of the crossing, waits, then drives on and away', () => {
    const t = new Traffic();
    t.call('taxi', 20);
    const stop = stopFor('taxi', 20);
    expect(stop + VEHICLE_SIZE.taxi[0] / 2).toBeLessThanOrEqual(CROSSING.from);
    let now = run(t, 6500);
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
    t.call('bus', 20);
    t.call('bus', 20);
    expect(t.vehicles.filter((v) => v.kind === 'bus')).toHaveLength(1);
  });

  it('keeps a little ambient traffic going by day', () => {
    const t = new Traffic();
    let seen = 0;
    let now = 0;
    for (let i = 0; i < 1200; i++) {
      t.update(50, (now += 50), false);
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
    for (let i = 0; i < 30; i++) t.update(50, (now += 50), true);
    t.call('taxi', 20);
    for (let i = 0; i < 600; i++) {
      t.update(50, (now += 50), true);
      const bus = t.vehicles.find((v) => v.kind === 'bus');
      const taxi = t.vehicles.find((v) => v.kind === 'taxi');
      if (!bus || !taxi) continue;
      const gap = bus.x - VEHICLE_SIZE.bus[0] / 2 - (taxi.x + VEHICLE_SIZE.taxi[0] / 2);
      expect(gap).toBeGreaterThanOrEqual(1.5 - 1e-6);
    }
  });
});

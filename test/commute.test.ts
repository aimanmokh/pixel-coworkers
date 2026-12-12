import { describe, expect, it } from 'vitest';
import { BOARD_GAP_MS, CALL_AFTER_MS, Commute, type BusStop, type Rider } from '../src/web/commute';

function fakeStop(): BusStop & { open: boolean; calls: number } {
  const s = {
    open: false,
    calls: 0,
    doorsOpen: () => s.open,
    call: () => void (s.calls += 1),
    door: { x: 4.5, y: 34.5 },
    doors: [{ x: 4.5, y: 34.5 }],
    queue: [{ x: 3.5, y: 33 }, { x: 4.5, y: 33 }],
    route: [{ x: 7.5, y: 33.4 }, { x: 20.5, y: 28.5 }],
  };
  return s;
}

function rider(sid: string): Rider & { entered: number | null } {
  const r = {
    sid,
    hiddenUntil: 0,
    street: null as Rider['street'],
    entered: null as number | null,
    enterBuilding: (now: number) => void (r.entered = now),
  };
  return r;
}

const finish = (r: Rider): void => {
  if (r.street) r.street.done = true;
};

describe('hires arriving by bus', () => {
  it('stay hidden on the bus, then step off a few at a time and walk to the office door', () => {
    const stop = fakeStop();
    const c = new Commute(stop);
    const riders = ['a', 'b', 'c', 'd'].map(rider);
    riders.forEach((r) => c.arrive(r, 0));
    expect(stop.calls).toBe(1);
    expect(riders.every((r) => r.hiddenUntil === Infinity)).toBe(true);
    stop.open = true;
    c.update(1000);
    const shown = riders.map((r) => r.hiddenUntil);
    expect(shown[0]).toBe(1000);
    expect(new Set(shown).size).toBe(4);
    expect(Math.max(...shown) - 1000).toBeLessThanOrEqual(2400);
    expect(riders[0]!.street?.from).toEqual(stop.door);
    expect(riders[0]!.street?.pts.at(-1)).toEqual({ x: 20.5, y: 28.5 });
    riders.forEach(finish);
    stop.open = false;
    c.update(5000);
    expect(riders.every((r) => r.entered === 5000 && r.street === null)).toBe(true);
  });
});

describe('finished hires leaving by bus', () => {
  it('walk out to the shelter, wait in their own spots, and board the next bus', () => {
    const stop = fakeStop();
    const c = new Commute(stop);
    const [a, b] = [rider('a'), rider('b')];
    c.depart(a, 0);
    c.depart(b, 0);
    expect(a.street?.pts.at(-1)).toEqual(stop.queue[0]);
    expect(b.street?.pts.at(-1)).toEqual(stop.queue[1]);
    finish(a);
    finish(b);
    expect(c.update(100)).toEqual([]);
    expect(c.waiting().sort()).toEqual(['a', 'b']);
    stop.open = true;
    c.update(200);
    expect(a.street?.pts).toEqual([stop.door]);
    expect(b.street?.pts).not.toEqual([stop.door]);
    c.update(200 + BOARD_GAP_MS);
    expect(b.street?.pts).toEqual([stop.door]);
    finish(a);
    finish(b);
    expect(c.update(300 + BOARD_GAP_MS).sort()).toEqual(['a', 'b']);
    expect(c.has('a')).toBe(false);
  });

  it('calls a bus when nobody has been picked up for a while', () => {
    const stop = fakeStop();
    const c = new Commute(stop);
    const a = rider('a');
    c.depart(a, 0);
    finish(a);
    c.update(1000);
    expect(stop.calls).toBe(0);
    c.update(CALL_AFTER_MS + 1);
    expect(stop.calls).toBe(1);
  });

  it('leaves someone still walking out for the next bus', () => {
    const stop = fakeStop();
    const c = new Commute(stop);
    const [a, b] = [rider('a'), rider('b')];
    c.depart(a, 0);
    c.depart(b, 0);
    finish(a);
    c.update(100);
    stop.open = true;
    c.update(200);
    finish(a);
    expect(c.update(300)).toEqual(['a']);
    expect(c.has('b')).toBe(true);
  });
});

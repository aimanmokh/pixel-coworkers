import { describe, expect, it } from 'vitest';
import type { Slot } from '../src/core/office';
import { Reservations } from '../src/core/reservations';

const slots: Record<string, readonly Slot[]> = {
  terminal: [
    { x: 2, y: 2, face: 'left' },
    { x: 2, y: 3, face: 'left' },
  ],
};
const open = (): boolean => false;
const key = (t: { x: number; y: number }): string => `${t.x},${t.y}`;

describe('Reservations', () => {
  it('gives each worker their own slot while there is room', () => {
    const r = new Reservations(slots, open);
    const a = r.claim('terminal', 'a')!;
    const b = r.claim('terminal', 'b')!;
    expect(a.waiting).toBe(false);
    expect(b.waiting).toBe(false);
    expect(key(a.slot)).not.toBe(key(b.slot));
  });

  it('makes the next worker wait in line nearby, on a tile nobody else uses', () => {
    const r = new Reservations(slots, open);
    r.claim('terminal', 'a');
    r.claim('terminal', 'b');
    const c = r.claim('terminal', 'c')!;
    const d = r.claim('terminal', 'd')!;
    expect(c.waiting).toBe(true);
    expect(d.waiting).toBe(true);
    const used = new Set(['2,2', '2,3']);
    expect(used.has(key(c.slot))).toBe(false);
    expect(key(c.slot)).not.toBe(key(d.slot));
    expect(Math.abs(c.slot.x - 2) + Math.abs(c.slot.y - 2)).toBeLessThanOrEqual(4);
  });

  it('moves the first in line up when a slot frees, in order', () => {
    const r = new Reservations(slots, open);
    r.claim('terminal', 'a');
    r.claim('terminal', 'b');
    r.claim('terminal', 'c');
    r.claim('terminal', 'd');
    expect(r.upgrade('terminal', 'd')).toBeNull();
    r.release('a');
    expect(r.upgrade('terminal', 'd')).toBeNull();
    const next = r.upgrade('terminal', 'c');
    expect(next && key(next)).toBe('2,2');
    expect(r.isTaken({ x: 2, y: 2 }, 'zzz')).toBe(true);
  });

  it('never queues on blocked tiles', () => {
    const blocked = (x: number): boolean => x !== 2;
    const r = new Reservations(slots, blocked);
    r.claim('terminal', 'a');
    r.claim('terminal', 'b');
    const c = r.claim('terminal', 'c')!;
    expect(c.slot.x).toBe(2);
  });

  it('knows which tiles are taken by someone else', () => {
    const r = new Reservations(slots, open);
    const a = r.claim('terminal', 'a')!;
    expect(r.isTaken(a.slot, 'b')).toBe(true);
    expect(r.isTaken(a.slot, 'a')).toBe(false);
  });
});

describe('Reservations.hasFree', () => {
  it('says a station is full once every slot is taken or someone is queueing', () => {
    const r = new Reservations(slots, open);
    expect(r.hasFree('terminal')).toBe(true);
    r.claim('terminal', 'a');
    r.claim('terminal', 'b');
    expect(r.hasFree('terminal')).toBe(false);
    r.release('b');
    expect(r.hasFree('terminal')).toBe(true);
    expect(r.hasFree('nowhere')).toBe(false);
  });
});

describe('Reservations line spots', () => {
  it('never queues anyone in a doorway', () => {
    const one: Record<string, readonly Slot[]> = { kiosk: [{ x: 5, y: 5, face: 'up' }] };
    const door = (x: number, y: number): boolean => x === 6 && y === 5;
    const r = new Reservations(one, open, door);
    r.claim('kiosk', 'a');
    for (const who of ['b', 'c', 'd', 'e']) expect(key(r.claim('kiosk', who)!.slot)).not.toBe('6,5');
  });
});

describe('Reservations.inUse', () => {
  it('counts the workers at a station, leaving out the one asking', () => {
    const r = new Reservations(slots, open);
    expect(r.inUse('terminal')).toBe(0);
    r.claim('terminal', 'a');
    r.claim('terminal', 'b');
    r.claim('terminal', 'c');
    expect(r.inUse('terminal')).toBe(2);
    expect(r.inUse('terminal', 'a')).toBe(1);
    r.release('a');
    expect(r.inUse('terminal')).toBe(1);
  });
});

describe('a station with no slots (its furniture was removed)', () => {
  it('gives no claim instead of throwing', () => {
    const r = new Reservations({ terminal: slots.terminal!, cabinet: [] }, open);
    expect(r.claim('cabinet', 'a')).toBeNull();
    expect(r.claim('nowhere', 'a')).toBeNull();
  });

  it('leaves the claimant holding nothing, so others are not blocked', () => {
    const r = new Reservations({ terminal: slots.terminal!, cabinet: [] }, open);
    r.claim('terminal', 'a');
    expect(r.claim('cabinet', 'a')).toBeNull();
    expect(r.inUse('terminal')).toBe(0);
    expect(r.ahead('cabinet')).toBe(1);
  });
});

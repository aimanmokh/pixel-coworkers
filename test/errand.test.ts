import { describe, expect, it } from 'vitest';
import { breakDue, Errand, perches, usePose } from '../src/web/character-use';

const never = (): boolean => false;

describe('an idle errand', () => {
  it('waits at each stop for its time, then moves on, then finishes', () => {
    const e = new Errand();
    const first = e.start([{ station: 'fridge', ms: 1000 }, { station: 'snack', ms: 5000, seated: true }]);
    expect(first?.station).toBe('fridge');
    e.head('fridge');
    expect(e.tick(500, never).kind).toBe('stay');
    e.arrive(1000);
    expect(e.tick(1500, never).kind).toBe('stay');
    expect(e.tick(2100, never)).toEqual({ kind: 'next', station: 'snack', seated: true });
    expect(e.carry).toBe('hold');
    e.head('snack');
    e.arrive(3000);
    expect(e.carry).toBeNull();
    expect(e.tick(8100, never)).toEqual({ kind: 'done', leaving: false });
  });

  it('leaves the terrace early when it rains', () => {
    const e = new Errand();
    e.start([{ station: 'terrace', ms: 60_000, seated: true }]);
    e.head('terrace');
    e.arrive(0);
    expect(e.tick(1000, (s) => s === 'terrace').kind).toBe('done');
  });

  it('hangs the coat on arrival and takes it down when leaving', () => {
    const arrive = new Errand();
    arrive.start([{ station: 'coatrack', ms: 100 }]);
    arrive.head('coatrack');
    arrive.arrive(0);
    arrive.tick(200, never);
    expect(arrive.coat).toBe(true);
    const leave = new Errand();
    leave.start([{ station: 'coatrack', ms: 100 }], true);
    leave.head('coatrack');
    leave.arrive(0);
    expect(leave.tick(200, never)).toEqual({ kind: 'done', leaving: true });
    expect(leave.coat).toBe(false);
  });

  it('shows no use pose until they get there', () => {
    const e = new Errand();
    e.head('books');
    expect(e.pose(100, false)).toBeNull();
    e.arrive(100);
    expect(e.pose(2000, false)?.activity).toBe('read-book');
  });
});

describe('use poses', () => {
  it('reaches for a book first, then reads it', () => {
    expect(usePose('books', 200, 0, false)?.arms).toBe('reach');
    expect(usePose('books', 3000, 0, false)).toEqual({ arms: 'folder', activity: 'read-book' });
  });

  it('naps on a beanbag only when worn out, and scrolls the phone otherwise', () => {
    expect(usePose('beanbag', 5000, 0, true)?.nap).toBe(true);
    expect(usePose('beanbag', 5000, 0, false)?.arms).toBe('phone');
  });

  it('watches the TV from the sofa, and plays the arcade with the buttons', () => {
    expect(usePose('tv', 1000, 0, false)?.activity).toBe('watch-tv');
    expect(usePose('arcade', 1000, 0, false)).toEqual({ arms: 'type', activity: 'arcade' });
  });

  it('leaves tool stations to the act', () => {
    expect(usePose('terminal', 1000, 0, false)).toBeNull();
  });

  it('sits people on sofas, beanbags and armchairs, not at the vending machine', () => {
    expect(perches('tv')).toBe(true);
    expect(perches('nook')).toBe(true);
    expect(perches('beanbag')).toBe(true);
    expect(perches('vending')).toBe(false);
  });
});

describe('when a break is due', () => {
  const base = { lead: true, asleep: false, now: 100_000, phaseAt: 0, lastBreakAt: -Infinity, settleMs: 10_000 };
  it('comes after settling at the desk, for leads only', () => {
    expect(breakDue(base)).toBe(true);
    expect(breakDue({ ...base, phaseAt: 90_000 })).toBe(false);
    expect(breakDue({ ...base, lead: false })).toBe(false);
  });

  it('waits a few minutes between breaks, longer while dozing', () => {
    expect(breakDue({ ...base, now: 300_000, lastBreakAt: 100_000 })).toBe(false);
    expect(breakDue({ ...base, now: 400_000, lastBreakAt: 100_000 })).toBe(true);
    expect(breakDue({ ...base, now: 400_000, lastBreakAt: 100_000, asleep: true })).toBe(false);
  });
});

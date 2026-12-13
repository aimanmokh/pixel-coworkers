import { describe, expect, it } from 'vitest';
import { BENCH, BusQueue, BOARD_GAP_MS, MAX_LINE } from '../src/web/npc/bus-queue';
import { crossingOccupied, LOOK_MS, lookingWay, readyToCross, safeToCross } from '../src/web/npc/crossing';
import { band, inKeepClear, laneY, LINGER_LAMPS, PASS_GAP, SHELTER_FRONT_Y } from '../src/web/npc/pavement';
import { crowdFor, dayKind, isRush, MAX_CIVILIANS, MIN_CIVILIANS, mixFor, slotOf } from '../src/web/npc/schedule';
import { steer, type Walker } from '../src/web/npc/steer';
import type { VehicleView } from '../src/web/npc/types';
import { CROSSING, KERB_Y, PAVEMENT, SHELTER } from '../src/web/street-layout';

const MON = 1;
const SAT = 6;

describe('crowd by hour', () => {
  it('stays between the caps at every hour, day and weather', () => {
    for (const w of ['clear', 'cloudy', 'rain', 'snow'] as const)
      for (const d of [MON, SAT])
        for (let h = 0; h < 24; h += 0.25) {
          const n = crowdFor(h, d, w);
          expect(n).toBeGreaterThanOrEqual(MIN_CIVILIANS);
          expect(n).toBeLessThanOrEqual(MAX_CIVILIANS);
        }
  });

  it('peaks in the weekday commute and thins out at night', () => {
    expect(crowdFor(8, MON, 'clear')).toBeGreaterThanOrEqual(10);
    expect(crowdFor(18, MON, 'clear')).toBeGreaterThanOrEqual(10);
    expect(crowdFor(3, MON, 'clear')).toBeLessThanOrEqual(3);
    expect(crowdFor(12.5, MON, 'clear')).toBeGreaterThan(crowdFor(10.5, MON, 'clear'));
  });

  it('has no morning rush at the weekend, and rain keeps people in', () => {
    expect(crowdFor(8, SAT, 'clear')).toBeLessThan(crowdFor(8, MON, 'clear'));
    expect(crowdFor(8, MON, 'rain')).toBeLessThan(crowdFor(8, MON, 'clear'));
    expect(dayKind(0)).toBe('weekend');
    expect(isRush(8, MON)).toBe(true);
    expect(isRush(8, SAT)).toBe(false);
  });

  it('mixes the right people for the time of day', () => {
    const top = (h: number, d = MON, w: 'clear' | 'rain' = 'clear'): string => [...mixFor(h, d, w)].sort((a, b) => b[1] - a[1])[0]![0];
    expect(top(8)).toBe('commuter');
    expect(top(6)).toBe('jogger');
    expect(top(23)).toBe('nightshift');
    expect(top(12.5)).toBe('coffee');
    expect(top(11, SAT)).toMatch(/parent|tourist/);
    expect(slotOf(20)).toBe('evening');
    const jog = (w: 'clear' | 'rain'): number => mixFor(6, MON, w).find(([a]) => a === 'jogger')![1];
    expect(jog('rain')).toBeLessThan(jog('clear'));
  });
});

describe('pavement lanes', () => {
  it('uses the full width: the two directions keep to opposite halves', () => {
    const plus = laneY('near', 1, 12);
    const minus = laneY('near', -1, 12);
    expect(minus - plus).toBeGreaterThanOrEqual(PASS_GAP);
    expect(plus).toBeGreaterThan(PAVEMENT.from);
    expect(minus).toBeLessThan(KERB_Y);
    expect(laneY('far', -1, 12) - laneY('far', 1, 12)).toBeGreaterThanOrEqual(PASS_GAP);
  });

  it('keeps its full width in front of the shelter, which stands on its own pad behind it', () => {
    const front = SHELTER.x + SHELTER.w / 2;
    expect(band('near', front)).toEqual(band('near', 30));
    expect(SHELTER.y + SHELTER.h).toBeLessThanOrEqual(PAVEMENT.from);
    expect(SHELTER_FRONT_Y).toBeLessThan(band('near', front).min);
    expect(laneY('near', -1, front) - laneY('near', 1, front)).toBeGreaterThanOrEqual(PASS_GAP);
  });

  it('keeps the door and crossing clear, and lingers only under lamps outside it', () => {
    expect(inKeepClear(CROSSING.from + 1.5)).toBe(true);
    expect(LINGER_LAMPS.every((x) => !inKeepClear(x))).toBe(true);
    expect(LINGER_LAMPS.length).toBeGreaterThan(2);
  });
});

const walker = (id: string, x: number, y: number, heading: 1 | -1, want = 1.2): Walker => ({ id, x, y, heading, want, vx: heading * want, side: 'near' });

/** The pavement's middle row, where the steering cases walk. */
const Y = PAVEMENT.to;

describe('steering', () => {
  it('keeps its lane when the way is clear', () => {
    const w = walker('a', 10, laneY('near', 1, 10), 1);
    expect(steer(w, [], w.y)).toEqual({ y: w.y, speed: 1.2 });
  });

  it('steps aside for someone coming the other way on its line', () => {
    const w = walker('a', 10, Y, 1);
    const s = steer(w, [walker('b', 11.5, Y, -1)], Y);
    expect(Math.abs(s.y - Y)).toBeGreaterThanOrEqual(PASS_GAP);
  });

  it('overtakes a slower walker when the other half is free', () => {
    const w = walker('a', 10, (Y - 0.3), 1, 1.4);
    const s = steer(w, [walker('b', 11, (Y - 0.3), 1, 0.7)], (Y - 0.3));
    expect(Math.abs(s.y - (Y - 0.3))).toBeGreaterThanOrEqual(PASS_GAP);
  });

  it('follows at the slower pace when it cannot pass', () => {
    const w = walker('a', 3.5, Y + 0.86, 1, 1.4);
    const s = steer(w, [walker('b', 4.1, Y + 0.86, 1, 0.7), walker('c', 5.6, Y + 0.86, -1, 1)], Y + 0.86);
    expect(s.speed).toBeLessThanOrEqual(0.7);
  });

  it('when stuck face to face, steps to its own edge first, then edges past', () => {
    const other = walker('b', 10.6, Y, -1);
    const first = steer(walker('a', 10, Y, 1), [other], Y, true);
    expect(first.speed).toBe(0);
    expect(first.y).toBeLessThan((Y - 0.5));
    const then = steer(walker('a', 10, first.y, 1), [other], Y, true);
    expect(then.speed).toBeGreaterThan(0);
    const theirs = steer(other, [walker('a', 10, Y, 1)], Y, true);
    expect(theirs.y - first.y).toBeGreaterThan(PASS_GAP);
  });
});

const car = (x: number, speed: number, len = 4.5): VehicleView => ({ kind: 'taxi', x, y: 36.5, len, wide: 1.8, speed });

describe('zebra crossing', () => {
  it('waits for a car about to reach the stripes, not for one far away or stopped', () => {
    expect(safeToCross([])).toBe(true);
    expect(safeToCross([car(CROSSING.from - 8, 9)])).toBe(false);
    expect(safeToCross([car(-40, 9)])).toBe(true);
    expect(safeToCross([car(CROSSING.from - 3, 0)])).toBe(true);
    expect(safeToCross([car(CROSSING.from + 1, 0)])).toBe(false);
    expect(safeToCross([car(CROSSING.to + 6, 9)])).toBe(true);
  });

  it('looks both ways before crossing', () => {
    expect(readyToCross(LOOK_MS - 1, [])).toBe(false);
    expect(readyToCross(LOOK_MS, [])).toBe(true);
    const ways = new Set([0, 700, 1400].map(lookingWay));
    expect(ways).toEqual(new Set(['left', 'right']));
  });

  it('is occupied while anyone waits at the kerb or is on the stripes', () => {
    expect(crossingOccupied(['walk', 'stop'])).toBe(false);
    expect(crossingOccupied(['walk', 'kerb'])).toBe(true);
    expect(crossingOccupied(['cross'])).toBe(true);
  });
});

describe('bus queue', () => {
  it('fills the bench, then a line, then turns people away', () => {
    const q = new BusQueue();
    expect(q.join('a')!.kind).toBe('seat');
    expect(q.join('b')!.kind).toBe('seat');
    for (let i = 0; i < MAX_LINE; i++) expect(q.join(`l${i}`)!.kind).toBe('line');
    expect(q.join('late')).toBeNull();
    expect(q.hasRoom()).toBe(false);
    expect(q.spotOf('a')).toMatchObject({ x: BENCH[0]![0] });
  });

  it('keeps everyone in their place when someone leaves, and gives the place to the next to arrive', () => {
    const q = new BusQueue();
    ['a', 'b', 'c', 'd'].forEach((id) => q.join(id));
    const cBefore = q.spotOf('c')!;
    const dBefore = q.spotOf('d')!;
    q.leave('c');
    expect(q.spotOf('d')).toEqual(dBefore);
    q.join('e');
    expect(q.spotOf('e')).toEqual(cBefore);
  });

  it('never seats a newcomer behind someone already standing', () => {
    const q = new BusQueue();
    ['a', 'b', 'c'].forEach((id) => q.join(id));
    q.leave('a');
    expect(q.join('d')?.kind).toBe('line');
  });

  it('boards in arrival order, one at a time, releasing only while the doors are open', () => {
    const q = new BusQueue();
    ['a', 'b', 'c'].forEach((id) => q.join(id));
    expect(q.update(false, 0)).toBeNull();
    expect(q.update(true, 1000)).toBe('a');
    expect(q.update(true, 1000 + BOARD_GAP_MS / 2)).toBeNull();
    expect(q.update(true, 1000 + BOARD_GAP_MS)).toBe('b');
    expect(q.update(false, 3000)).toBeNull();
    expect(q.isBoarding('b')).toBe(true);
    expect(q.isBoarding('c')).toBe(false);
    expect(q.boardingCount).toBe(2);
    q.leave('a');
    q.leave('b');
    expect(q.update(true, 5000)).toBe('c');
  });
});

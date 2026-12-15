import { describe, expect, it } from 'vitest';
import { DIR_ANGLE, Heading, WALK_CYCLE_PX, worldAngle, wrapDeg } from '../src/web/anime-life/heading';
import { HeadMotion } from '../src/web/anime-life/head-motion';
import { gestureAt, GESTURE_MS, type Gesture } from '../src/web/anime-life/gestures';
import { mouthAt } from '../src/web/anime-life/mouth';

const FRAME = 1 / 60;
const still = (h: Heading, goal: number, seconds: number, dt = FRAME): number[] => {
  const seen: number[] = [];
  for (let t = 0; t < seconds; t += dt) {
    h.step(h.x, h.y, false, goal, dt);
    seen.push(h.angle);
  }
  return seen;
};
const placed = (goal: number): Heading => {
  const h = new Heading();
  h.step(100, 100, false, goal, FRAME);
  return h;
};

describe('body heading', () => {
  it('maps the four ways to face to the screen diagonals, as walking that way does', () => {
    expect(DIR_ANGLE).toEqual({ right: 45, up: 135, left: 225, down: 315 });
    const step = { right: [1, 0], up: [0, -1], left: [-1, 0], down: [0, 1] } as const;
    for (const dir of ['right', 'up', 'left', 'down'] as const) {
      expect(wrapDeg(worldAngle(step[dir][0], step[dir][1]) - DIR_ANGLE[dir])).toBeCloseTo(0);
    }
  });

  it('starts facing the right way at once, then eases without a snap', () => {
    const h = placed(45);
    expect(h.angle).toBe(45);
    const seen = still(h, 135, 1.5);
    const steps = seen.map((a, i) => Math.abs(wrapDeg(a - (i ? seen[i - 1]! : 45))));
    expect(Math.max(...steps)).toBeLessThan(12);
    expect(seen.at(-1)).toBeCloseTo(135, 0);
  });

  it('turns the short way round, over the front too', () => {
    const seen = still(placed(315), 45, 1.5);
    expect(seen.every((a) => a >= 315 || a <= 45.001)).toBe(true);
    expect(wrapDeg(seen.at(-1)! - 45)).toBeCloseTo(0, 0);
  });

  it('turns as fast at 30 frames a second as at 120', () => {
    expect(still(placed(45), 135, 0.3, 1 / 30).at(-1)).toBeCloseTo(still(placed(45), 135, 0.3, 1 / 120).at(-1)!, -1);
  });

  it('faces where the feet really go, at any angle', () => {
    const h = placed(45);
    for (let i = 0; i < 90; i++) h.step(h.x + 1, h.y + 1, true, 45, FRAME);
    expect(wrapDeg(h.angle)).toBeCloseTo(0, 0);
  });

  it('snaps on a teleport', () => {
    const h = placed(45);
    h.step(400, 100, false, 225, FRAME);
    expect(h.angle).toBe(225);
  });

  it('steps by the distance walked, and stands when not walking', () => {
    const h = placed(45);
    expect(h.phase).toBeNull();
    const at = (n: number): number => {
      for (let i = 0; i < n; i++) h.step(h.x + 1, h.y, true, 45, FRAME);
      return h.phase!;
    };
    const a = at(5);
    expect(at(WALK_CYCLE_PX)).toBeCloseTo(a, 5);
    const b = h.phase!;
    h.step(h.x, h.y, true, 45, FRAME);
    expect(h.phase).toBe(b);
    h.step(h.x, h.y, false, 45, FRAME);
    expect(h.phase).toBeNull();
  });
});

describe('head: eyes first, then the head', () => {
  const run = (want: number, ms: number, dt = FRAME): { head: HeadMotion; log: { t: number; turn: number; glance: number | null; blink: boolean }[] } => {
    const head = new HeadMotion();
    head.step(0, 0, 0);
    const log = [];
    for (let t = dt * 1000; t <= ms; t += dt * 1000) {
      head.step(want, t, dt);
      log.push({ t, turn: head.turn, glance: head.glance, blink: head.blink });
    }
    return { head, log };
  };

  it('the eyes lead: they go at once while the head still waits', () => {
    const { log } = run(60, 1500);
    expect(log[0]).toMatchObject({ turn: 0, glance: 1 });
    expect(log.find((f) => f.t > 400)!.turn).toBeGreaterThan(20);
    expect(log.at(-1)!.turn).toBeCloseTo(60, 0);
    expect(log.at(-1)!.glance).toBeNull();
  });

  it('looks left with the eyes for a turn to the left', () => {
    expect(run(-60, 100).head.glance).toBe(-1);
  });

  it('blinks once on a big turn and not on a small one', () => {
    const blinks = (log: { blink: boolean }[]): number => log.filter((f, i) => f.blink && !log[i - 1]?.blink).length;
    expect(blinks(run(60, 1500).log)).toBe(1);
    expect(blinks(run(20, 1500).log)).toBe(0);
  });

  it('never turns further than 85 degrees', () => {
    expect(Math.max(...run(170, 2500).log.map((f) => f.turn))).toBeLessThanOrEqual(85);
  });

  it('moves the same at any frame rate', () => {
    expect(run(60, 500, 1 / 30).head.turn).toBeCloseTo(run(60, 500, 1 / 120).head.turn, -1);
  });
});

describe('gestures', () => {
  const all = Object.keys(GESTURE_MS) as Gesture[];
  it.each(all)('%s starts and ends at rest, and is over', (g) => {
    for (const at of [0, GESTURE_MS[g] - 1]) {
      const r = gestureAt(g, at)!;
      expect(Math.abs(r.turn)).toBeLessThan(8);
      expect(Math.abs(r.tilt)).toBeLessThan(0.15);
      expect(r.nod).toBeLessThanOrEqual(1);
    }
    expect(gestureAt(g, GESTURE_MS[g])).toBeNull();
    expect(gestureAt(g, -1)).toBeNull();
  });

  it('a shake goes both ways, a nod goes down, a tilt leans', () => {
    const sample = (g: Gesture): { turn: number; nod: number; tilt: number }[] => Array.from({ length: 100 }, (_, i) => ({ ...gestureAt(g, (GESTURE_MS[g] * i) / 100)! }));
    expect(Math.min(...sample('shake').map((s) => s.turn))).toBeLessThan(-30);
    expect(Math.max(...sample('shake').map((s) => s.turn))).toBeGreaterThan(30);
    expect(Math.max(...sample('nod').map((s) => s.nod))).toBe(2);
    expect(Math.max(...sample('tilt').map((s) => s.tilt))).toBe(1);
  });
});

describe('mouth', () => {
  it('moves only while the words are being typed', () => {
    const seen = new Set(Array.from({ length: 40 }, (_, i) => mouthAt(1000, 2000, 1000 + i * 50)));
    expect(seen).toEqual(new Set(['closed', 'half', 'open']));
    expect(mouthAt(1000, 2000, 3001)).toBe('closed');
    expect(mouthAt(1000, 2000, 999)).toBe('closed');
  });
});

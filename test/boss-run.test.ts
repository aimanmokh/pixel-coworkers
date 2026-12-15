import { describe, expect, it } from 'vitest';
import { Crowd } from '../src/core/crowd';
import type { Tile } from '../src/core/path';
import { BossSession } from '../src/web/boss-session';
import type { BossFloor } from '../src/web/boss-walk';
import { RUN_TILES_PER_SEC, WALK_TILES_PER_SEC } from '../src/web/character-pace';
import { office, lead } from './helpers/anime-people';

/** An open 30x30 room with a wall down x 20 and the boss chair at (2, 1). */
function session(): BossSession {
  const blocked = (t: Tile): boolean => t.x <= 0 || t.y <= 0 || t.x >= 29 || t.y >= 29 || t.x === 20 || (t.x === 2 && t.y === 1);
  const floor: BossFloor = { grid: { w: 30, h: 30, blocked: (x, y) => blocked({ x, y }) }, passable: (t) => !blocked(t), standable: (t) => !blocked(t), seat: () => ({ x: 2, y: 1 }) };
  const s = new BossSession(floor, new Crowd(), () => ({}));
  s.toggle();
  return s;
}

/** How far the boss gets in `ms`, in tiles. */
function far(s: BossSession, ms: number, frame = 50): number {
  const a = s.walker.pos();
  for (let t = 0; t < ms; t += frame) s.tick(frame / 1000, t, []);
  const b = s.walker.pos();
  return Math.hypot(b.x - a.x, b.y - a.y);
}

describe('running as the boss', () => {
  it('goes faster with Shift held, and back to a walk when it is let go', () => {
    const s = session();
    s.press('s');
    s.press('d');
    expect(far(s, 500)).toBeCloseTo(WALK_TILES_PER_SEC * 0.5, 4);
    s.setShift(true);
    expect(far(s, 500)).toBeCloseTo(RUN_TILES_PER_SEC * 0.5, 4);
    expect(s.view(0, [])!.pose.running).toBe(true);
    s.setShift(false);
    expect(far(s, 500)).toBeCloseTo(WALK_TILES_PER_SEC * 0.5, 4);
    expect(s.view(0, [])!.pose.running).toBe(false);
  });

  it('Shift alone does nothing, and letting go of the window ends the run', () => {
    const s = session();
    s.setShift(true);
    expect(far(s, 500)).toBe(0);
    expect(s.view(0, [])!.pose.running).toBe(false);
    s.releaseAll();
    s.press('s');
    s.press('d');
    expect(far(s, 500)).toBeCloseTo(WALK_TILES_PER_SEC * 0.5, 4);
  });

  it('a Shift click runs all the way there; the next plain click walks', () => {
    const s = session();
    s.click({ x: 15, y: 15 }, true);
    expect(far(s, 500)).toBeGreaterThan(WALK_TILES_PER_SEC * 0.5 * 1.3);
    s.click({ x: 3, y: 3 });
    expect(far(s, 500)).toBeLessThan(WALK_TILES_PER_SEC * 0.5 + 0.01);
  });

  it('never runs through a wall, even on a slow frame', () => {
    const s = session();
    s.setShift(true);
    s.press('s');
    s.press('d');
    far(s, 6000, 100);
    expect(s.walker.pos().x).toBeLessThan(20);
  });
});

describe('a running figure', () => {
  it('leans into the run and takes longer steps', () => {
    const cycles = (running: boolean): { lean: number; turns: number } => {
      const o = office();
      const a = lead('a', { x: 100, y: 300, dir: 'right' });
      o.run([a], 300);
      a.walking = true;
      a.running = running;
      let turns = 0;
      let before = 0;
      let lean = 0;
      for (let i = 0; i < 120; i++) {
        a.x += 2;
        const s = o.run([a], 1000 / 60)[0]!;
        if ((s.phase ?? 0) < before) turns += 1;
        before = s.phase ?? 0;
        lean = s.lean ?? 0;
      }
      return { lean, turns };
    };
    expect(cycles(true).lean).toBe(1);
    expect(cycles(false).lean).toBe(0);
    expect(cycles(true).turns).toBeLessThan(cycles(false).turns);
  });
});

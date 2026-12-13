import { describe, expect, it } from 'vitest';
import { Crowd } from '../src/core/crowd';
import type { Tile } from '../src/core/path';
import { BossSession, type Coworker } from '../src/web/boss-session';
import type { BossFloor } from '../src/web/boss-walk';
import { feet } from '../src/web/character-geometry';

/** An open 12x12 room with the boss chair at (2, 1) (furniture). */
function session(slots = {}): BossSession {
  const blocked = (t: Tile): boolean => t.x <= 0 || t.y <= 0 || t.x >= 11 || t.y >= 11 || (t.x === 2 && t.y === 1);
  const floor: BossFloor = { grid: { w: 12, h: 12, blocked: (x, y) => blocked({ x, y }) }, passable: (t) => !blocked(t), standable: (t) => !blocked(t), seat: () => ({ x: 2, y: 1 }) };
  return new BossSession(floor, new Crowd(), () => slots);
}

function coworker(sid: string, tile: Tile, waiting = false): Coworker & { glances: number } {
  const at = feet(tile);
  return {
    sid, x: at.x, y: at.y, glances: 0,
    currentTile: () => tile,
    isWaiting: () => waiting,
    isHidden: () => false,
    lookAt() {
      this.glances += 1;
    },
  };
}

function run(s: BossSession, ms: number, people: readonly Coworker[] = [], from = 0): number {
  let t = from;
  for (; t < from + ms; t += 50) s.tick(0.05, t, people);
  return t;
}

describe('Walk as Boss mode', () => {
  it('is off at first: keys and clicks are left alone', () => {
    const s = session();
    expect(s.active).toBe(false);
    expect(s.press('w')).toBe(false);
    expect(s.click({ x: 6, y: 6 })).toBe(false);
    expect(s.view(0, [])).toBeNull();
  });

  it('turning it on stands the boss up beside the desk; off walks them back to sit', () => {
    const s = session();
    s.toggle();
    expect(s.active).toBe(true);
    expect(s.walker.seated).toBe(false);
    expect(s.followPoint()).not.toBeNull();
    s.click({ x: 8, y: 8 });
    run(s, 4000);
    expect(s.walker.tile).toEqual({ x: 8, y: 8 });
    s.toggle();
    expect(s.followPoint()).toBeNull();
    expect(s.view(4000, [])).not.toBeNull();
    run(s, 6000, [], 4000);
    expect(s.walker.seated).toBe(true);
    expect(s.view(10_000, [])).toBeNull();
  });

  it('moves a tile at a time while a key is held, and stops when it is let go', () => {
    const s = session();
    s.toggle();
    const start = s.walker.tile;
    expect(s.press('s')).toBe(true);
    expect(s.press('d')).toBe(true);
    run(s, 300);
    expect(s.walker.tile.x).toBeGreaterThan(start.x);
    expect(s.walker.tile.y).toBe(start.y);
    s.release('S');
    s.release('d');
    const t = run(s, 1000, [], 300);
    const stopped = s.walker.tile;
    run(s, 1000, [], t);
    expect(s.walker.tile).toEqual(stopped);
  });

  it('offers and does E: sit beside the chair, and see work next to an agent', () => {
    const s = session();
    s.toggle();
    expect(s.prompt(0, [])).toBe('E: sit');
    expect(s.act(0, [])).toEqual({ kind: 'sit' });
    expect(s.walker.seated).toBe(true);
    expect(s.active).toBe(true);
    s.click({ x: 6, y: 6 });
    run(s, 4000);
    const ada = coworker('ada', { x: 7, y: 6 }, true);
    expect(s.prompt(4000, [ada])).toBe('E: answer');
    expect(s.act(4000, [ada])).toEqual({ kind: 'answer', sid: 'ada' });
    expect(s.walker.dir).toBe('right');
  });

  it('uses a sofa sitting on it', () => {
    const s = session({ lounge: [{ x: 5, y: 5, face: 'up' }] });
    s.toggle();
    s.click({ x: 5, y: 5 });
    run(s, 4000);
    expect(s.act(4000, [])).toEqual({ kind: 'use', station: 'lounge', face: 'up' });
    expect(s.view(4100, [])?.pose.seated).toBe(true);
  });

  it('coworkers glance at the boss walking past, once in a while', () => {
    const s = session();
    s.toggle();
    const bo = coworker('bo', { x: 4, y: 4 });
    s.click({ x: 4, y: 8 });
    run(s, 4000, [bo]);
    expect(bo.glances).toBe(1);
  });
});

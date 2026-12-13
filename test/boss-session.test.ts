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

  it('walks smoothly while keys are held, S+D straight down-right on screen, and stops when they are let go', () => {
    const s = session();
    s.toggle();
    s.click({ x: 3, y: 3 });
    run(s, 2000);
    const start = s.walker.pos();
    expect(s.press('s')).toBe(true);
    expect(s.press('d')).toBe(true);
    const track: { x: number; y: number }[] = [];
    for (let t = 2000; t < 2500; t += 50) {
      s.tick(0.05, t, []);
      track.push(s.walker.pos());
    }
    for (const p of track) {
      const sx = (p.x - start.x - (p.y - start.y)) * 16;
      const sy = (p.x - start.x + (p.y - start.y)) * 8;
      expect(sx).toBeGreaterThan(0);
      expect(sy).toBeCloseTo(sx, 6);
    }
    s.release('S');
    s.release('d');
    const t = run(s, 500, [], 2500);
    const stopped = s.walker.pos();
    expect(s.walker.isMoving()).toBe(false);
    run(s, 1000, [], t);
    expect(s.walker.pos()).toEqual(stopped);
  });

  it('offers E from a tile the body reaches into, not only the one under the feet', () => {
    const s = session();
    s.toggle();
    s.click({ x: 6, y: 6 });
    run(s, 4000);
    s.press('d');
    // D walks up-right on screen: x up, y down; a short tap leaves the boss near the edge of the tile.
    run(s, 100, [], 4000);
    s.release('d');
    const ada = coworker('ada', { x: 8, y: 5 });
    const pos = s.walker.pos();
    expect(pos.x).toBeGreaterThan(6.75);
    expect(s.walker.tile).toEqual({ x: 6, y: 6 });
    expect(s.prompt(4100, [ada])).toBe('E: talk · Q: see work');
  });

  it('offers and does E: sit beside the chair, and answer an agent next to them', () => {
    const s = session();
    s.toggle();
    expect(s.prompt(0, [])).toBe('E: sit');
    expect(s.act(0, [])).toEqual({ kind: 'sit' });
    expect(s.walker.seated).toBe(true);
    expect(s.active).toBe(true);
    s.click({ x: 6, y: 6 });
    run(s, 4000);
    const ada = coworker('ada', { x: 7, y: 6 }, true);
    expect(s.prompt(4000, [ada])).toBe('E: answer · Q: see work');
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

  it('says where the boss is on foot for agents coming to see them, and nowhere while seated or heading back', () => {
    const s = session();
    expect(s.away()).toBeNull();
    s.toggle();
    s.click({ x: 8, y: 8 });
    run(s, 4000);
    expect(s.away()).toEqual({ x: 8, y: 8 });
    s.toggle();
    expect(s.away()).toBeNull();
    run(s, 6000, [], 4000);
    expect(s.walker.seated).toBe(true);
    expect(s.away()).toBeNull();
  });
});

describe('petting the dog in Walk as Boss', () => {
  const blocked = (t: Tile): boolean => t.x <= 0 || t.y <= 0 || t.x >= 11 || t.y >= 11 || (t.x === 2 && t.y === 1);
  const floorWith = (wall: (x: number, y: number) => boolean = () => false): BossFloor => ({
    grid: { w: 12, h: 12, blocked: (x, y) => blocked({ x, y }) || wall(x, y) },
    passable: (t) => !blocked(t) && !wall(t.x, t.y),
    standable: (t) => !blocked(t) && !wall(t.x, t.y),
    seat: () => ({ x: 2, y: 1 }),
    wall,
  });
  const point = (x: number, y: number): { x: number; y: number } => ({ x, y });

  it('offers E: pet dog next to the dog and turns the boss to it', () => {
    let dog = point(9.5, 8.5);
    const s = new BossSession(floorWith(), new Crowd(), () => ({}), () => dog);
    s.toggle();
    s.click({ x: 8, y: 8 });
    const t = run(s, 4000);
    expect(s.prompt(t, [])).toBe('E: pet dog');
    expect(s.act(t, [])).toEqual({ kind: 'pet' });
    expect(s.walker.dir).toBe('right');
    expect(s.onFoot()).toEqual(s.walker.pos());
    dog = point(3.5, 3.5);
    expect(s.prompt(t, [])).toBeNull();
    s.toggle();
    expect(s.onFoot()).toBeNull();
  });

  it('offers it from a diagonal tile and from about 1.5 tiles away (1.0.1)', () => {
    let dog = point(9.5, 9.5);
    const s = new BossSession(floorWith(), new Crowd(), () => ({}), () => dog);
    s.toggle();
    s.click({ x: 8, y: 8 });
    const t = run(s, 4000);
    expect(s.prompt(t, [])).toBe('E: pet dog');
    dog = point(9.9, 8.6);
    expect(s.prompt(t, [])).toBe('E: pet dog');
    dog = point(10.3, 8.5);
    expect(s.prompt(t, [])).toBeNull();
  });

  it('does not reach through a wall', () => {
    const s = new BossSession(floorWith((x, y) => x === 9 && y >= 5), new Crowd(), () => ({}), () => point(9.9, 8.5));
    s.toggle();
    s.click({ x: 8, y: 8 });
    const t = run(s, 4000);
    expect(s.prompt(t, [])).toBeNull();
  });

  it('still puts an agent the boss can reach before the dog', () => {
    const s = new BossSession(floorWith(), new Crowd(), () => ({}), () => point(8.5, 7.5));
    s.toggle();
    s.click({ x: 8, y: 8 });
    const t = run(s, 4000);
    expect(s.prompt(t, [coworker('ada', { x: 9, y: 9 })])).toBe('E: talk · Q: see work');
  });
});

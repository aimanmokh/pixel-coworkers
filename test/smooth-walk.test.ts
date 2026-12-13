import { afterAll, describe, expect, it } from 'vitest';
import * as building from '../src/core/building';
import { Crowd } from '../src/core/crowd';
import { MAIN } from '../src/core/floors/main';
import { TILE, type Dir } from '../src/core/office';
import { findPath, type Tile } from '../src/core/path';
import { BODY_R, overlap, type Point } from '../src/web/boss-motion';
import type { SimContext } from '../src/web/character-types';
import { feet } from '../src/web/character-geometry';
import { Footing, type Mover } from '../src/web/character-footing';
import { WALK_TILES_PER_SEC } from '../src/web/character-pace';
import { Pacer, planRoute, sampleAt, walkFacing, type Route } from '../src/web/smooth-walk';
import { officeSim, tool } from './helpers/office-sim';
import { randomDoc } from './helpers/random-doc';

/**
 * Smooth walking for people in the office: tile paths string-pulled into straight runs at any
 * angle with rounded corners, eased in and out, still one person to a tile, and on time.
 */

afterAll(() => building.applyPlan(MAIN));

const centre = (t: Tile): Point => ({ x: t.x + 0.5, y: t.y + 0.5 });
const blockedOrOut = (x: number, y: number): boolean => x < 0 || y < 0 || x >= building.GRID.w || y >= building.GRID.h || building.GRID.blocked(x, y);

/** Every few routes across the office: the door to each desk and slot, and desk to desk. */
function routesToCheck(): { from: Tile; to: Tile }[] {
  const seats: Tile[] = [...building.DESKS.map((d) => d.seat), ...Object.values(building.SLOTS).flat()];
  const pairs = seats.map((to) => ({ from: building.DOOR, to }));
  for (let i = 0; i + 1 < building.DESKS.length; i++) pairs.push({ from: building.DESKS[i]!.seat, to: building.DESKS[i + 1]!.seat });
  return pairs;
}

/** Points on a route `step` tiles apart, both ends included. */
function samples(route: Route, step = 0.02): Point[] {
  const out: Point[] = [];
  const cursor = { i: 0 };
  const at = { x: 0, y: 0, hx: 0, hy: 0 };
  for (let s = 0; s < route.length; s += step) {
    sampleAt(route, s, cursor, at);
    out.push({ x: at.x, y: at.y });
  }
  sampleAt(route, route.length, cursor, at);
  out.push({ x: at.x, y: at.y });
  return out;
}

/** What is wrong with the routes of this office: clipped furniture or walls, crossed tiles, a missed goal. */
function routeProblems(): string[] {
  const out: string[] = [];
  for (const { from, to } of routesToCheck()) {
    const path = findPath(building.GRID, from, to);
    if (!path || path.length === 0) continue;
    const route = planRoute(centre(from), from, path, building.GRID);
    const name = `${from.x},${from.y} -> ${to.x},${to.y}`;
    const clip = samples(route).find((p) => overlap(p, BODY_R, blockedOrOut) > 1e-6);
    if (clip) out.push(`${name}: body clips at ${clip.x.toFixed(2)},${clip.y.toFixed(2)}`);
    const bad = route.tiles.find((t) => blockedOrOut(t.x, t.y));
    if (bad) out.push(`${name}: crosses blocked ${bad.x},${bad.y}`);
    const last = route.tiles.at(-1)!;
    if (last.x !== to.x || last.y !== to.y) out.push(`${name}: ends on ${last.x},${last.y}`);
  }
  return out;
}

describe('smoothed routes', () => {
  it('never clip a wall corner or furniture in the shipped office, and end on the goal', () => {
    building.applyPlan(MAIN);
    expect(routeProblems().slice(0, 5)).toEqual([]);
  });

  it.each([1000, 8919, 16838, 24757, 32676, 40595, 48514, 56433])('never clip anything in random layout %i', (seed) => {
    building.applyDoc(randomDoc(seed));
    expect(routeProblems().slice(0, 5)).toEqual([]);
  });

  it('walks straight across open floor at an angle, not in a staircase', () => {
    building.applyPlan(MAIN);
    const diagonal = routesToCheck().some(({ from, to }) => {
      const path = findPath(building.GRID, from, to);
      if (!path || path.length < 4) return false;
      const route = planRoute(centre(from), from, path, building.GRID);
      return route.length < path.length - 0.5;
    });
    expect(diagonal).toBe(true);
  });

  it('enters each crossed tile in order, the feet inside the tile they are entering', () => {
    building.applyPlan(MAIN);
    const path = findPath(building.GRID, building.DOOR, building.DESKS[0]!.seat)!;
    const route = planRoute(centre(building.DOOR), building.DOOR, path, building.GRID);
    const cursor = { i: 0 };
    const at = { x: 0, y: 0, hx: 0, hy: 0 };
    route.tiles.forEach((t, k) => {
      const mid = k + 1 < route.tiles.length ? (route.enter[k]! + route.enter[k + 1]!) / 2 : (route.enter[k]! + route.length) / 2;
      sampleAt(route, mid, cursor, at);
      expect([Math.floor(at.x), Math.floor(at.y)]).toEqual([t.x, t.y]);
    });
  });
});

describe('facing from the way they walk', () => {
  const S = Math.SQRT1_2;
  it('faces along the grid when walking along it', () => {
    expect(walkFacing({ x: 1, y: 0 }, 'up')).toBe('right');
    expect(walkFacing({ x: -1, y: 0 }, 'up')).toBe('left');
    expect(walkFacing({ x: 0, y: 1 }, 'left')).toBe('down');
    expect(walkFacing({ x: 0, y: -1 }, 'left')).toBe('up');
  });

  it('keeps the facing it had on a grid diagonal between two facings (no flicker)', () => {
    const cases: [Point, Dir, Dir][] = [
      [{ x: S, y: S }, 'right', 'right'],
      [{ x: S, y: S }, 'down', 'down'],
      [{ x: -S, y: S }, 'left', 'left'],
      [{ x: -S, y: -S }, 'up', 'up'],
      [{ x: S, y: -S }, 'right', 'right'],
    ];
    for (const [v, prev, want] of cases) expect(walkFacing(v, prev)).toBe(want);
  });

  it('turns to one of the two facings beside a diagonal when coming from the opposite one', () => {
    expect(['right', 'down']).toContain(walkFacing({ x: S, y: S }, 'up'));
    expect(['left', 'up']).toContain(walkFacing({ x: -S, y: -S }, 'right'));
  });

  it('keeps the facing when not moving', () => {
    expect(walkFacing({ x: 0, y: 0 }, 'left')).toBe('left');
  });
});

describe('easing in and out', () => {
  /** Distance moved each frame (tiles) on a straight walk of `nominal` tiles, whole speed 1 tile a frame. */
  function profile(nominal: number, budget = 0.1, ramp = 0.9): number[] {
    const p = new Pacer();
    p.plan(nominal, ramp);
    const moves: number[] = [];
    let s = 0;
    for (let i = 0; i < 10_000 && s < nominal - 1e-9; i++) {
      const d = p.step(budget, nominal - s);
      moves.push(d);
      s += d;
    }
    return moves;
  }

  it('starts slow, cruises at a steady pace, and slows before stopping', () => {
    const m = profile(10);
    const top = Math.max(...m);
    expect(m[0]!).toBeLessThan(top * 0.3);
    expect(m.at(-1)!).toBeLessThan(top * 0.3);
    const mid = m.slice(Math.floor(m.length * 0.4), Math.floor(m.length * 0.6));
    for (const d of mid) expect(d).toBeCloseTo(top, 6);
  });

  it('takes about the time the walk took at a constant pace', () => {
    // 0.073 tiles a frame: the office pace at 60 fps.
    for (const n of [1, 2, 5, 12, 30]) {
      const frames = profile(n, 0.073).length;
      expect(Math.abs(frames - n / 0.073) / (n / 0.073)).toBeLessThan(0.1);
    }
  });

  it('carries the pace into a new path when already walking', () => {
    const p = new Pacer();
    p.plan(10, 0.9);
    for (let i = 0; i < 20; i++) p.step(0.1, 5);
    p.plan(8, 0.9);
    expect(p.step(0.1, 8)).toBeGreaterThan(0.08);
  });
});

/** A floor with nobody else on it, for one walker. */
function emptyFloor(): SimContext {
  const crowd = new Crowd();
  return { crowd, locate: () => undefined } as unknown as SimContext;
}

function walker(at: Tile): Mover {
  const p = feet(at);
  return { sid: 'me', x: p.x, y: p.y, dir: 'down', lookAt: () => undefined };
}

/** Walk `from` -> `to` at the office pace; frames taken, and the per-frame speeds in px. */
function walkAcross(from: Tile, to: Tile, sim = emptyFloor()): { frames: number; speeds: number[]; who: Mover; dirs: Set<Dir>; foot: Footing } {
  const foot = new Footing(from);
  const who = walker(from);
  foot.stepOnto(who, sim);
  foot.path = findPath(building.GRID, from, to)!;
  const dt = 1 / 60;
  const pxPerSec = WALK_TILES_PER_SEC * TILE;
  const speeds: number[] = [];
  const dirs = new Set<Dir>();
  let frames = 0;
  while (foot.path.length > 0 && frames < 10_000) {
    const before = { x: who.x, y: who.y };
    foot.walk(who, pxPerSec * dt, frames * 16, sim, pxPerSec * 0.2);
    speeds.push(Math.hypot(who.x - before.x, who.y - before.y));
    dirs.add(who.dir);
    frames += 1;
  }
  return { frames, speeds, who, dirs, foot };
}

/** Two tiles `n` apart along x with open floor (no seats) on and beside the line between them. */
function straightRun(n: number): { from: Tile; to: Tile } {
  const open = (x: number, y: number): boolean => !blockedOrOut(x, y) && (building.GRID.stepCost?.(x, y) ?? 0) === 0;
  for (let y = 1; y < building.GRID.h - 1; y++) {
    for (let x = 0; x + n < building.GRID.w; x++) {
      let ok = true;
      for (let i = 0; i <= n && ok; i++) ok = open(x + i, y) && open(x + i, y - 1) && open(x + i, y + 1);
      if (ok) return { from: { x, y }, to: { x: x + n, y } };
    }
  }
  throw new Error('no straight run in the office');
}

describe('walking a route on the floor', () => {
  it('arrives exactly on the centre of the destination tile', () => {
    building.applyPlan(MAIN);
    const to = building.DESKS[2]!.seat;
    const { who, foot } = walkAcross(building.DOOR, to);
    expect(foot.tile).toEqual({ x: to.x, y: to.y });
    expect(who.x).toBe(feet(to).x);
    expect(who.y).toBe(feet(to).y);
  });

  it('never takes longer than the tile-by-tile walk took, and arrives sooner when it cuts a diagonal', () => {
    building.applyPlan(MAIN);
    let sooner = 0;
    for (const { from, to } of routesToCheck()) {
      const path = findPath(building.GRID, from, to);
      if (!path || path.length < 2) continue;
      const { frames } = walkAcross(from, to);
      const before = path.length / WALK_TILES_PER_SEC / (1 / 60);
      expect(frames).toBeLessThanOrEqual(Math.ceil(before));
      if (frames < before * 0.9) sooner += 1;
    }
    expect(sooner).toBeGreaterThan(0);
  });

  it('takes about the old time on a straight run', () => {
    building.applyPlan(MAIN);
    const { from, to } = straightRun(6);
    const tiles = to.x - from.x;
    const { frames } = walkAcross(from, to);
    const before = tiles / WALK_TILES_PER_SEC / (1 / 60);
    expect(Math.abs(frames - before) / before).toBeLessThan(0.1);
  });

  it('cruises at the normal walking pace, diagonals included', () => {
    building.applyPlan(MAIN);
    const pace = (WALK_TILES_PER_SEC * TILE) / 60;
    for (const { from, to } of routesToCheck().slice(0, 12)) {
      const path = findPath(building.GRID, from, to);
      if (!path || path.length < 8) continue;
      const { speeds } = walkAcross(from, to);
      const mid = speeds.slice(Math.floor(speeds.length * 0.4), Math.floor(speeds.length * 0.6));
      for (const v of mid) expect(Math.abs(v - pace) / pace).toBeLessThan(0.15);
    }
  });

  it('eases in and out: slow first and last frames, never a jump', () => {
    building.applyPlan(MAIN);
    const { speeds } = walkAcross(building.DOOR, building.DESKS[0]!.seat);
    const top = Math.max(...speeds);
    expect(speeds[0]!).toBeLessThan(top * 0.35);
    expect(speeds.at(-1)!).toBeLessThan(top * 0.35);
    for (let i = 1; i < speeds.length; i++) expect(Math.abs(speeds[i]! - speeds[i - 1]!)).toBeLessThan(top * 0.3);
  });

  it('holds the tile under its feet at every frame', () => {
    building.applyPlan(MAIN);
    const sim = emptyFloor();
    const foot = new Footing(building.DOOR);
    const who = walker(building.DOOR);
    foot.stepOnto(who, sim);
    foot.path = findPath(building.GRID, building.DOOR, building.DESKS[4]!.seat)!;
    for (let f = 0; f < 2000 && foot.path.length > 0; f++) {
      foot.walk(who, (WALK_TILES_PER_SEC * TILE) / 60, f * 16, sim, WALK_TILES_PER_SEC * TILE * 0.2);
      const under = { x: Math.floor(who.x / TILE), y: Math.floor((who.y - 6) / TILE) };
      expect(under).toEqual({ x: foot.tile.x, y: foot.tile.y });
      expect(sim.crowd.isOccupied(foot.tile, 'someone-else')).toBe(true);
    }
  });

  it('waits before a tile someone else holds, outside it, and goes on once it is free', () => {
    building.applyPlan(MAIN);
    const from = building.DOOR;
    const to = building.DESKS[0]!.seat;
    const path = findPath(building.GRID, from, to)!;
    const route = planRoute(centre(from), from, path, building.GRID);
    const blocker = route.tiles[2]!;
    const sim = emptyFloor();
    sim.crowd.place('other', blocker);
    const foot = new Footing(from);
    const who = walker(from);
    foot.stepOnto(who, sim);
    foot.path = path;
    // The clock stands still, so nobody looks for a way round: they only wait.
    for (let f = 0; f < 120; f++) foot.walk(who, (WALK_TILES_PER_SEC * TILE) / 60, 0, sim, WALK_TILES_PER_SEC * TILE * 0.2);
    expect(foot.yielding.blockedSince).not.toBeNull();
    const under = { x: Math.floor(who.x / TILE), y: Math.floor((who.y - 6) / TILE) };
    expect(under).not.toEqual({ x: blocker.x, y: blocker.y });
    // Waiting, they settle in the middle of the tile they hold rather than at its edge.
    expect(who.x).toBeCloseTo(feet(foot.tile).x, 3);
    expect(who.y).toBeCloseTo(feet(foot.tile).y, 3);
    sim.crowd.release('other');
    for (let f = 0; f < 2000 && foot.path.length > 0; f++) foot.walk(who, (WALK_TILES_PER_SEC * TILE) / 60, 100, sim, WALK_TILES_PER_SEC * TILE * 0.2);
    expect(foot.tile).toEqual({ x: to.x, y: to.y });
  });
});

describe('a simulated office day with smooth walking', () => {
  it('keeps everyone walking inside the tile they hold in the crowd (claimed before stepping in)', () => {
    building.applyPlan(MAIN);
    const o = officeSim();
    for (let i = 0; i < 4; i++) o.lead(`lead${i}`, 0);
    for (let i = 0; i < 6; i++) o.hire(`hire${i}`, `lead${i % 4}`, 0);
    for (const sid of o.chars.keys()) {
      for (let k = 0; k < 8; k++) {
        const at = 2000 + k * 3500 + ((sid.length * 137) % 900);
        tool(sid, (['read', 'edit', 'bash', 'web'] as const)[k % 4]!, at, 'npm test', 1500).forEach((ev) => o.push(sid, ev, at));
      }
    }
    const outside: string[] = [];
    let walkingFrames = 0;
    o.run(0, 32_000, (now) => {
      for (const c of o.chars.values()) {
        if (c.isHidden(now) || c.street || !c.isWalking()) continue;
        walkingFrames += 1;
        const fx = c.x / TILE;
        const fy = (c.y - 6) / TILE;
        const held = c.currentTile();
        // Inside the held tile; a point exactly on its edge counts (the feet cross there).
        const inside = fx >= held.x - 1e-6 && fx <= held.x + 1 + 1e-6 && fy >= held.y - 1e-6 && fy <= held.y + 1 + 1e-6;
        if (!inside) outside.push(`${now}: ${c.sid} at ${fx.toFixed(2)},${fy.toFixed(2)} holds ${held.x},${held.y}`);
      }
    });
    expect(walkingFrames).toBeGreaterThan(500);
    expect(outside.slice(0, 5)).toEqual([]);
  });
});

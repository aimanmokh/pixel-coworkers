import { afterEach, describe, expect, it, vi } from 'vitest';
import { GRID, insideFloor } from '../src/core/building';
import { Crowd } from '../src/core/crowd';
import { findPath, type Tile } from '../src/core/path';
import { officeFloor } from '../src/web/boss-mode';
import { BossSession } from '../src/web/boss-session';
import { bossSideSpot, nextVisit } from '../src/web/boss-visit';
import type { Character } from '../src/web/character';
import { BossWhereabouts } from '../src/web/door-wait';
import { asideRoute } from '../src/web/give-way';
import { officeSim, tool, type OfficeSim } from './helpers/office-sim';
import { resetSite, SITES } from './helpers/sites';

/**
 * Walk as Boss: you are the boss, so agents who want you never keep you boxed in. Whoever is in the
 * way of a boss who is held up steps aside within a couple of seconds, one person to a tile.
 */

vi.setConfig({ testTimeout: 60_000 });
afterEach(resetSite);

const FRAME_MS = 33;
const HELD_AT_MOST_MS = 2000;
const same = (a: Tile, b: Tile): boolean => a.x === b.x && a.y === b.y;
const site = (name: string): void => SITES.find((s) => s.name === name)!.apply();

interface Scene {
  readonly office: OfficeSim;
  readonly boss: BossSession;
  readonly leads: readonly Character[];
  /** Run on, frame by frame; the longest the boss stood still while trying to walk, in ms. */
  run(ms: number, each?: (now: number) => void): number;
  now(): number;
}

function scene(): Scene {
  const office = officeSim();
  const boss = new BossSession(officeFloor(), office.sim.crowd, () => ({}));
  const where = new BossWhereabouts();
  const { occupied } = office.sim;
  Object.assign(office.sim, { bossAway: () => where.at, bossPush: () => boss.push(), occupied: (t: Tile, who: string) => occupied(t, who) || boss.holds(t) });
  const leads = ['a', 'b', 'c', 'd'].map((sid) => office.lead(sid, 0, true));
  boss.setActive(true);
  let now = 0;
  const run = (ms: number, each?: (now: number) => void): number => {
    let held = 0;
    let worst = 0;
    office.run(now, now + ms, (t) => {
      each?.(t);
      const from = boss.walker.pos();
      boss.tick(FRAME_MS / 1000, t, []);
      where.update(boss.away(), boss.walker.isMoving() || boss.walker.isBusy(), t);
      const to = boss.walker.pos();
      const still = Math.hypot(to.x - from.x, to.y - from.y) < 1e-3;
      held = still && boss.walker.isBusy() ? held + FRAME_MS : 0;
      worst = Math.max(worst, held);
    });
    now += ms + FRAME_MS;
    return worst;
  };
  return { office, boss, leads, run, now: () => now };
}

const ask = (s: Scene, who: Character, now: number): void => s.office.push(who.sid, tool(who.sid, 'ask', now)[0], now);

describe('agents who want the boss in the Small studio', () => {
  it.each([
    ['between the desks and the bookcase', { x: 9, y: 5 }],
    ['behind the bookcase', { x: 11, y: 7 }],
    ['in the corner by the easel', { x: 1, y: 10 }],
    ['in the doorway to the lobby', { x: 5, y: 12 }],
  ])('let the boss out again: %s', (_name, spot) => {
    site('template small-studio');
    const s = scene();
    s.boss.click(spot);
    s.run(8000);
    s.leads.forEach((l) => ask(s, l, s.now()));
    s.run(15_000);
    expect(s.leads.filter((l) => l.intent?.arrivedAt != null)).toHaveLength(4);
    expect(s.boss.click({ x: 16, y: 9 + 1 })).toBe(true);
    const held = s.run(20_000);
    expect(held).toBeLessThanOrEqual(HELD_AT_MOST_MS);
    expect(s.boss.walker.isBusy()).toBe(false);
  });
});

/** A repeatable stream of numbers in [0, 1). */
function dice(seed: number): () => number {
  let r = seed;
  return () => (r = (r * 1103515245 + 12345) % 2147483648) / 2147483648;
}

function openFloor(): Tile[] {
  const floor = officeFloor();
  const all = Array.from({ length: GRID.w * GRID.h }, (_, i) => ({ x: i % GRID.w, y: Math.floor(i / GRID.w) }));
  return all.filter((t) => insideFloor(t.x, t.y) && floor.standable(t));
}

describe('an office rearranged while someone is out of the boss\'s way', () => {
  it('forgets where they stood: they carry on from their new desk', () => {
    site('template small-studio');
    const s = scene();
    const [a] = s.leads;
    const was = { x: 9, y: 7 };
    Object.assign(a!, { seated: false });
    s.office.sim.crowd.place('a', was);
    s.run(100);
    Object.assign((a as unknown as { aside: object }).aside, { was: { slot: { ...was, face: 'up' }, seated: false }, until: 0 });
    a!.relocate(a!.home, 0, true, s.office.sim);
    s.run(3000);
    expect(same(a!.currentTile(), a!.home)).toBe(true);
  });
});

describe.each(['shipped plan', 'template small-studio', 'template big-open-office'])('a boss all over the office with everyone after them: %s', (name) => {
  it('is never held up for long, and nobody stands on the boss', () => {
    site(name);
    const s = scene();
    const roll = dice(4 * 7919);
    const open = openFloor();
    let onTheBoss = 0;
    const held = s.run(150_000, (now) => {
      if (roll() < FRAME_MS / 6000) ask(s, s.leads[Math.floor(roll() * 4)]!, now);
      if (!s.boss.walker.isBusy() && roll() < FRAME_MS / 2000) s.boss.click(open[Math.floor(roll() * open.length)]!);
      if (!s.boss.walker.seated && s.leads.some((l) => same(l.currentTile(), s.boss.walker.tile))) onTheBoss += 1;
    });
    expect(held).toBeLessThanOrEqual(HELD_AT_MOST_MS);
    expect(onTheBoss).toBe(0);
  });
});

/** A corridor one tile wide at x 5 between two rooms (y under 4, y over 8) of a 11 x 13 floor. */
const corridor = (t: Tile): boolean => t.x <= 0 || t.y <= 0 || t.x >= 10 || t.y >= 12 || (t.y >= 4 && t.y <= 8 && t.x !== 5);
const nobody = (): boolean => false;

describe('where someone steps aside to', () => {
  const push = { boss: { x: 5, y: 7 }, way: [6, 5, 4, 3, 2].map((y) => ({ x: 5, y })) };

  it('out of the corridor the boss is coming up, off the way, never past the boss', () => {
    const route = asideRoute({ x: 5, y: 6 }, push, corridor, nobody, nobody)!;
    const end = route.at(-1)!;
    expect(end.y).toBeLessThan(4);
    expect(end.x).not.toBe(5);
    expect(route.some((t) => same(t, push.boss))).toBe(false);
  });

  it('never onto someone, and nowhere when shut in', () => {
    const people = [{ x: 4, y: 3 }, { x: 6, y: 3 }];
    const end = asideRoute({ x: 5, y: 6 }, push, corridor, nobody, (t) => people.some((p) => same(p, t)))!.at(-1)!;
    expect(people.some((p) => same(p, end))).toBe(false);
    expect(asideRoute({ x: 1, y: 1 }, { boss: { x: 2, y: 1 }, way: [{ x: 1, y: 1 }] }, (t) => t.y !== 1 || t.x < 1, nobody, nobody)).toBeNull();
  });
});

describe('where someone waits for the boss', () => {
  it('out of a one-tile passage the boss stands in, rather than closing an end of it', () => {
    const boss = { x: 5, y: 5 };
    const spot = bossSideSpot(boss, { x: 5, y: 1 }, corridor, (t) => same(t, boss))!;
    expect(spot.y < 4 || spot.y > 8).toBe(true);
  });

  it('somewhere else when the boss steps onto the spot they were heading for, or stands in their way', () => {
    const on = { boss: { x: 3, y: 4 }, visiting: { x: 3, y: 3 }, presented: false };
    expect(nextVisit({ ...on, heading: { x: 3, y: 4 } }).kind).toBe('boss');
    expect(nextVisit({ ...on, heading: { x: 4, y: 4 } }).kind).toBe('stay');
    expect(nextVisit({ ...on, heading: { x: 4, y: 4 }, heldByBoss: true }).kind).toBe('boss');
  });
});

describe('what the boss asks to have cleared', () => {
  it('the way ahead, once someone has held them up for a moment, by the keys or on a click walk', () => {
    const crowd = new Crowd();
    const s = new BossSession(officeFloor(), crowd, () => ({}));
    s.setActive(true);
    const { tile } = s.walker;
    const next = findPath(GRID, tile, { x: tile.x, y: tile.y + 3 })![0]!;
    const steer = { [`${tile.x + 1},${tile.y}`]: 'sd', [`${tile.x - 1},${tile.y}`]: 'wa', [`${tile.x},${tile.y + 1}`]: 'sa', [`${tile.x},${tile.y - 1}`]: 'wd' }[`${next.x},${next.y}`]!;
    crowd.place('someone', next);
    for (const k of steer) s.press(k);
    for (let t = 0; t < 250; t += 50) s.tick(0.05, t, []);
    expect(s.push()).toBeNull();
    for (let t = 250; t < 900; t += 50) s.tick(0.05, t, []);
    expect(s.push()?.way.some((t) => same(t, next))).toBe(true);
    crowd.release('someone');
    expect(s.push()).toBeNull();
  });
});

import { afterEach, describe, expect, it, vi } from 'vitest';
import { DOOR, GRID, insideFloor } from '../src/core/building';
import { findPath, type Tile } from '../src/core/path';
import { reachableFrom } from '../src/core/plan-grid';
import { officeFloor } from '../src/web/boss-mode';
import { BossSession } from '../src/web/boss-session';
import { nextVisit, waitsAtDoor } from '../src/web/boss-visit';
import type { Character } from '../src/web/character';
import { bossPlace, BossWhereabouts, doorWaitTiles } from '../src/web/door-wait';
import { PAVEMENT } from '../src/web/street-layout';
import { officeSim, tool, type OfficeSim } from './helpers/office-sim';
import { resetSite, SITES } from './helpers/sites';

vi.setConfig({ testTimeout: 60_000 });
afterEach(resetSite);

const OFFICES = SITES.filter((s) => s.name !== 'template blank').map((s) => [s.name, s] as const);
const outside = { x: 5, y: 9, outside: true } as const;

describe('where the boss counts as being', () => {
  it('outside, and in the street door itself, is "at the door"; on the floor it is the tile; seated it is nowhere', () => {
    expect(bossPlace(null)).toBeNull();
    expect(bossPlace({ x: DOOR.x, y: DOOR.y - 3 })).toEqual({ x: DOOR.x, y: DOOR.y - 3 });
    for (const t of [{ x: DOOR.x, y: PAVEMENT.from }, { x: DOOR.x, y: DOOR.y }, { x: DOOR.x + 1, y: DOOR.y }]) expect(bossPlace(t)).toEqual({ ...{ x: DOOR.x, y: DOOR.y }, outside: true });
  });
});

describe('a boss on the way back in', () => {
  const inside = (rows: number): Tile => ({ x: DOOR.x, y: DOOR.y - rows });

  it('is let through first: those at the door go to them once they stop or are well past', () => {
    const w = new BossWhereabouts();
    w.update({ x: DOOR.x, y: PAVEMENT.from }, true, 0);
    w.update(inside(2), true, 100);
    expect(w.at?.outside).toBe(true);
    w.update(inside(2), false, 200);
    w.update(inside(2), false, 500);
    expect(w.at?.outside).toBe(true);
    w.update(inside(2), false, 700);
    expect(w.at).toEqual(inside(2));
    w.update({ x: DOOR.x, y: PAVEMENT.from }, true, 800);
    w.update(inside(9), true, 900);
    expect(w.at).toEqual(inside(9));
    w.update(null, false, 1000);
    expect(w.at).toBeNull();
  });
});

describe('when an agent changes course for a boss who goes out or comes in', () => {
  const s = { heading: { x: 5, y: 8 }, presented: false };
  it('goes to the door when the boss goes out, waits there, and goes to them when they come back', () => {
    expect(nextVisit({ ...s, boss: outside, visiting: { x: 5, y: 8 } })).toEqual({ kind: 'boss', at: outside });
    expect(nextVisit({ ...s, boss: outside, visiting: outside })).toEqual({ kind: 'stay' });
    expect(nextVisit({ ...s, boss: { x: 5, y: 7 }, visiting: outside })).toEqual({ kind: 'boss', at: { x: 5, y: 7 } });
  });

  it('holds a report only while there is nothing else to do, and a question while it is open', () => {
    const at = { boss: outside, visiting: outside };
    expect(waitsAtDoor({ ...at, act: 'report', pending: 0, backlog: 1 })).toBe(true);
    expect(waitsAtDoor({ ...at, act: 'report', pending: 0, backlog: 2 })).toBe(false);
    expect(waitsAtDoor({ ...at, act: 'ask', pending: 1, backlog: 3 })).toBe(true);
    expect(waitsAtDoor({ ...at, act: 'ask', pending: 0, backlog: 1 })).toBe(false);
    expect(waitsAtDoor({ boss: { x: 1, y: 1 }, visiting: { x: 1, y: 1 }, act: 'report', pending: 0, backlog: 1 })).toBe(false);
  });
});

interface Scene {
  readonly office: OfficeSim;
  readonly boss: BossSession;
  readonly where: BossWhereabouts;
  readonly leads: readonly Character[];
}

/** Three leads at their desks and the boss out on the pavement. */
function scene(): { s: Scene; now: number } {
  const office = officeSim();
  const boss = new BossSession(officeFloor(), office.sim.crowd, () => ({}));
  const where = new BossWhereabouts();
  const { occupied } = office.sim;
  Object.assign(office.sim, { bossAway: () => where.at, bossPush: () => boss.push(), occupied: (t: Tile, who: string) => occupied(t, who) || boss.holds(t) });
  const s = { office, boss, where, leads: ['a', 'b', 'c'].map((sid) => office.lead(sid, 0, true)) };
  boss.setActive(true);
  expect(boss.click({ x: DOOR.x, y: PAVEMENT.from })).toBe(true);
  const now = run(s, 0, 30_000);
  expect(insideFloor(boss.walker.tile.x, boss.walker.tile.y)).toBe(false);
  return { s, now };
}

function run(s: Scene, from: number, ms: number, each?: (now: number) => void): number {
  s.office.run(from, from + ms, (now) => {
    s.boss.tick(0.033, now, []);
    s.where.update(s.boss.away(), s.boss.walker.isBusy(), now);
    each?.(now);
  });
  return from + ms + 33;
}

const report = (s: Scene, now: number): void => s.leads.forEach((l) => s.office.push(l.sid, { t: 'turn_end', sid: l.sid, ts: now }, now));

describe.each(OFFICES)('agents who need a boss who is outside: %s', (_name, site) => {
  it('the waiting places are inside, near the door and off the way in', () => {
    site.apply();
    const tiles = doorWaitTiles();
    expect(tiles.length).toBeGreaterThanOrEqual(3);
    for (const t of tiles) {
      expect(insideFloor(t.x, t.y) && !GRID.blocked(t.x, t.y)).toBe(true);
      expect(findPath(GRID, DOOR, t)!.length).toBeLessThanOrEqual(14);
    }
    const taken = new Set(tiles.map((t) => `${t.x},${t.y}`));
    const past = reachableFrom({ ...GRID, blocked: (x, y) => GRID.blocked(x, y) || taken.has(`${x},${y}`) }, DOOR);
    expect(past.size, 'everyone waiting at once closes no way through').toBe(reachableFrom(GRID, DOOR).size - taken.size);
  });

  it('wait inside with a hand up, then report to the boss who comes back in', () => {
    site.apply();
    const { s, now } = scene();
    report(s, now);
    let t = run(s, now, 40_000, () => s.leads.forEach((l) => expect(insideFloor(l.currentTile().x, l.currentTile().y)).toBe(true)));
    for (const l of s.leads) {
      expect(l.intent?.act).toBe('report');
      expect(l.intent?.arrivedAt).toBeNull();
      expect(l.arrived()).toBe(true);
      expect(l.pose(t).arms).toBe('raise');
      expect(doorWaitTiles().some((p) => p.x === l.currentTile().x && p.y === l.currentTile().y)).toBe(true);
    }
    expect(new Set(s.leads.map((l) => `${l.currentTile().x},${l.currentTile().y}`)).size).toBe(3);
    const seen = new Set<string>();
    s.boss.click(inward());
    t = run(s, t, 60_000, () => s.leads.forEach((l) => l.act() === 'report' && l.intent?.arrivedAt != null && seen.add(l.sid)));
    expect(insideFloor(s.boss.walker.tile.x, s.boss.walker.tile.y)).toBe(true);
    expect([...seen].sort()).toEqual(['a', 'b', 'c']);
  });
});

/** Open floor some way in from the door, with room round it for people to come and stand. */
function inward(): Tile {
  const floor = officeFloor();
  const steps = (t: Tile): number => findPath(GRID, DOOR, t)?.length ?? 0;
  const roomy = (x: number, y: number): boolean => [-1, 0, 1].every((dy) => [-1, 0, 1].every((dx) => floor.passable({ x: x + dx, y: y + dy })) && insideFloor(x, y + dy));
  for (let y = DOOR.y - 1; y > 2; y--) for (let x = 1; x < GRID.w; x++) if (floor.standable({ x, y }) && roomy(x, y) && steps({ x, y }) >= 5 && steps({ x, y }) < 30) return { x, y };
  throw new Error('no floor inside the door');
}

describe('an agent at the door with other things to do', () => {
  it('moves on when a new prompt comes in, and a question asked while outside waits for its answer', () => {
    const { s, now } = scene();
    report(s, now);
    let t = run(s, now, 20_000);
    const [a, b] = s.leads;
    s.office.push('a', { t: 'prompt', sid: 'a', ts: t, text: 'next' }, t);
    t = run(s, t, 15_000);
    expect(a!.act()).not.toBe('report');
    expect(b!.act()).toBe('report');
    const [start, end] = tool('b', 'ask', t);
    s.office.push('b', start, t);
    t = run(s, t, 20_000);
    expect(b!.act()).toBe('ask');
    expect(b!.pose(t).arms).toBe('raise');
    s.office.push('b', end, t);
    t = run(s, t, 10_000);
    expect(b!.act()).not.toBe('ask');
  });
});

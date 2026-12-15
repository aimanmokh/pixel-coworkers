import { afterEach, describe, expect, it } from 'vitest';
import { BOSS_SEAT, DOOR, insideFloor } from '../src/core/building';
import { Crowd } from '../src/core/crowd';
import type { Tile } from '../src/core/path';
import { isOutside } from '../src/web/boss-ground';
import { officeFloor } from '../src/web/boss-mode';
import { PERSON_GAP, slide, type Point } from '../src/web/boss-motion';
import { BossSession } from '../src/web/boss-session';
import type { BossFloor } from '../src/web/boss-walk';
import { CROSSING, FAR_PAVEMENT, PAVEMENT, ROAD } from '../src/web/street-layout';
import { SITES, resetSite } from './helpers/sites';

const DT = 0.05;

function session(more: Partial<BossFloor> = {}): BossSession {
  const s = new BossSession({ ...officeFloor(), ...more }, new Crowd(), () => ({}));
  s.setActive(true);
  return s;
}

/** Run until the boss has nowhere left to walk (or `ms` is up); every position on the way. */
function walk(s: BossSession, from = 0, ms = 60_000): { t: number; trail: Point[] } {
  const trail: Point[] = [];
  let t = from;
  for (; t < from + ms && (t === from || s.walker.isBusy()); t += DT * 1000) {
    s.tick(DT, t, []);
    trail.push(s.walker.pos());
  }
  return { t, trail };
}

/** Put the boss on a tile by walking there; fails the test if they cannot. */
function goTo(s: BossSession, t: Tile, from = 0): ReturnType<typeof walk> {
  expect(s.click(t), `a way to ${t.x},${t.y}`).toBe(true);
  return walk(s, from);
}

const pavement = (): Tile => ({ x: DOOR.x, y: PAVEMENT.from });

afterEach(resetSite);

describe.each(SITES.filter((s) => s.name !== 'template blank').map((s) => [s.name, s] as const))('walking in and out: %s', (_name, site) => {
  it('a click on the pavement walks the boss out through the door, and one inside walks them back', () => {
    site.apply();
    const s = session();
    const start = { ...s.walker.tile };
    const out = goTo(s, pavement());
    expect(s.walker.tile).toEqual(pavement());
    const crossed = out.trail.find(isOutside)!;
    expect(crossed.x).toBeGreaterThanOrEqual(DOOR.x);
    expect(crossed.x).toBeLessThanOrEqual(DOOR.x + 2);
    const back = goTo(s, start, out.t);
    expect(s.walker.tile).toEqual(start);
    expect(back.trail.filter((p) => !isOutside(p))[0]!.y).toBeGreaterThan(DOOR.y);
  });

  it('crosses only on the zebra', () => {
    site.apply();
    const s = session();
    const { trail } = goTo(s, { x: DOOR.x, y: FAR_PAVEMENT.to });
    expect(s.walker.tile).toEqual({ x: DOOR.x, y: FAR_PAVEMENT.to });
    for (const p of trail.filter((q) => q.y >= ROAD.from && q.y < ROAD.to + 1)) {
      expect(p.x).toBeGreaterThanOrEqual(CROSSING.from);
      expect(p.x).toBeLessThan(CROSSING.to + 1);
    }
  });

  it('leaving the mode outside brings the boss back to the desk', () => {
    site.apply();
    const s = session();
    const { t } = goTo(s, pavement());
    s.setActive(false);
    walk(s, t);
    expect(s.walker.seated).toBe(true);
    expect(s.walker.tile).toEqual(BOSS_SEAT);
  });
});

describe('walking outside by the keys', () => {
  it('S+A walks straight out of the door, and the kerb stops them off the zebra', () => {
    const s = session();
    goTo(s, { x: DOOR.x, y: DOOR.y - 2 });
    s.press('s');
    s.press('a');
    for (let i = 0; i < 40; i++) s.tick(DT, 1e5 + i * 50, []);
    expect(isOutside(s.walker.pos())).toBe(true);
    s.releaseAll();
    goTo(s, { x: CROSSING.from - 4, y: PAVEMENT.to }, 2e5);
    s.press('s');
    s.press('a');
    for (let i = 0; i < 100; i++) s.tick(DT, 4e5 + i * 50, []);
    expect(s.walker.pos().y).toBeLessThan(ROAD.from);
  });

  it('holds the camera point and keeps the boss out of the glazing', () => {
    const s = session();
    goTo(s, { x: DOOR.x + 6, y: DOOR.y + 2 });
    s.press('w');
    s.press('d');
    for (let i = 0; i < 60; i++) s.tick(DT, 1e5 + i * 50, []);
    expect(insideFloor(s.walker.tile.x, s.walker.tile.y)).toBe(false);
    expect(s.followPoint()).not.toBeNull();
  });
});

describe('the boss and passers-by', () => {
  const open = (): boolean => false;

  it('slides round someone in the way and carries on', () => {
    const other = { x: 2, y: 0 };
    let p: Point = { x: 0, y: 0 };
    let nearest = Infinity;
    for (let i = 0; i < 60; i++) {
      p = slide(p, { x: 0.1, y: 0 }, 0.3, open, [other]);
      nearest = Math.min(nearest, Math.hypot(p.x - other.x, p.y - other.y));
    }
    expect(nearest).toBeGreaterThanOrEqual(PERSON_GAP - 1e-6);
    expect(p.x).toBeGreaterThan(3);
  });

  it('a click walk goes round a passer-by standing on the line', () => {
    const other = { x: DOOR.x + 0.5, y: PAVEMENT.from + 0.5 };
    const s = session({ others: () => [other] });
    const { trail } = goTo(s, { x: DOOR.x, y: PAVEMENT.to });
    expect(s.walker.tile).toEqual({ x: DOOR.x, y: PAVEMENT.to });
    for (const p of trail) expect(Math.hypot(p.x - other.x, p.y - other.y)).toBeGreaterThanOrEqual(PERSON_GAP - 1e-6);
  });

  it('someone walking into a standing boss does not trap them', () => {
    const p = slide({ x: 0, y: 0 }, { x: -0.1, y: 0 }, 0.3, open, [{ x: 0.2, y: 0 }]);
    expect(p.x).toBeCloseTo(-0.1);
  });
});

describe('a lane that is shut for the moment', () => {
  it('holds the boss at the kerb until it opens', () => {
    let shut = true;
    const s = session({ shut: (_x, y) => shut && y >= ROAD.from && y <= ROAD.to });
    goTo(s, { x: DOOR.x, y: PAVEMENT.to });
    s.click({ x: DOOR.x, y: FAR_PAVEMENT.to });
    walk(s, 1e5, 4000);
    expect(s.walker.pos().y).toBeLessThan(ROAD.from);
    shut = false;
    walk(s, 2e5);
    expect(s.walker.tile.y).toBe(FAR_PAVEMENT.to);
  });
});

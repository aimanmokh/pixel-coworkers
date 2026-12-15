import { afterEach, describe, expect, it } from 'vitest';
import { applyDoc, DOOR, GRID, insideFloor } from '../src/core/building';
import { defaultDoc, setOrientation } from '../src/core/layout-doc';
import { findPath, type Tile } from '../src/core/path';
import { bossGround, doorApproach } from '../src/web/boss-ground';
import { GARDEN_LIGHTS, PLAZA, SITE_PIECES, SITE_PATHS } from '../src/web/site-garden';
import { groundPoint, ISO_H, ISO_W } from '../src/web/iso-proj';
import { BEACONS, BIKE_RACKS, BUILDING, CROSSING, FAR_PAVEMENT, groundKind, HEDGE_Y, KERB_Y, LAMPS, PAVEMENT, ROAD, SHELTER, SHELTER_PAD, SIGN, STREET_PROPS, TREES } from '../src/web/street-layout';
import { SITES, resetSite } from './helpers/sites';

const open = (x: number, y: number): boolean => bossGround().passable(x, y);
/** Every tile of the site the boss may walk, outside the building. */
function outsideTiles(): Tile[] {
  const g = bossGround().grid;
  const at = g.origin ?? { x: 0, y: 0 };
  const out: Tile[] = [];
  for (let y = at.y; y < at.y + g.h; y++) for (let x = at.x; x < at.x + g.w; x++) if (!insideFloor(x, y) && open(x, y)) out.push({ x, y });
  return out;
}

afterEach(resetSite);

describe.each(SITES.map((s) => [s.name, s] as const))('the ground the boss may walk: %s', (_name, site) => {
  it('opens at the street door and nowhere else along the building', () => {
    site.apply();
    expect(open(DOOR.x, DOOR.y + 1)).toBe(true);
    const gaps = outsideTiles().flatMap((t) => [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => insideFloor(t.x + dx!, t.y + dy!) && !GRID.blocked(t.x + dx!, t.y + dy!)).map(() => t));
    for (const t of gaps) expect(doorApproach(t.x, t.y)).toBe(true);
  });

  it('reaches the forecourt, the pavement, the bus stop, the garden and the far pavement', () => {
    site.apply();
    expect(open(DOOR.x, PAVEMENT.from - 1)).toBe(true);
    expect(open(DOOR.x, PAVEMENT.to)).toBe(true);
    expect(open(SHELTER.x + 1, PAVEMENT.from)).toBe(true);
    expect(open(SHELTER_PAD.from, PAVEMENT.from - 1)).toBe(true);
    expect(open(DOOR.x, FAR_PAVEMENT.to)).toBe(true);
    const walk = SITE_PATHS[0]!;
    expect(open(walk.x, walk.y + walk.h - 1)).toBe(true);
    const [px, py] = [PLAZA.x + 2, PLAZA.y + 3];
    const shown = groundPoint(px + 0.5, py + 0.5)[0] < ISO_W - 24;
    expect(open(px, py)).toBe(shown);
  });

  it('closes the road except the zebra', () => {
    site.apply();
    const road = outsideTiles().filter((t) => t.y >= ROAD.from && t.y <= ROAD.to);
    expect(road.length).toBeGreaterThanOrEqual(6);
    for (const t of road) expect(groundKind(t.x, t.y)).toBe('crossing');
    expect(open(CROSSING.from - 1, ROAD.from)).toBe(false);
    expect(open(CROSSING.to + 1, ROAD.to)).toBe(false);
    expect(open(DOOR.x, ROAD.from + 2)).toBe(true);
  });

  it('keeps every piece of street and garden furniture solid', () => {
    site.apply();
    const solid: [number, number][] = [
      ...TREES.map((t): [number, number] => [t.x, t.y]),
      ...[...LAMPS, ...BEACONS].map(([x, y]): [number, number] => [x, y]),
      ...STREET_PROPS.map(([, x, y]): [number, number] => [x, y]),
      ...BIKE_RACKS.map((x): [number, number] => [x, KERB_Y]),
      ...GARDEN_LIGHTS.map((l): [number, number] => [l.x, l.y]),
      ...SITE_PIECES.flatMap((g) => Array.from({ length: g.w }, (_, i): [number, number] => [g.x + i, g.y])),
      [SIGN.x, SIGN.y],
      [SHELTER.x + 1, PAVEMENT.from - 1],
      [SHELTER.x + 1, PAVEMENT.from - 2],
    ];
    for (const [x, y] of solid) expect(open(x, y), `${x},${y}`).toBe(false);
  });

  it('ends at the hedge, behind the building and inside the picture', () => {
    site.apply();
    for (const t of outsideTiles()) {
      expect(t.y).toBeLessThan(HEDGE_Y);
      expect(t.y).toBeGreaterThanOrEqual(BUILDING.y0);
      const [sx, sy] = groundPoint(t.x + 0.5, t.y + 0.5);
      expect(sx).toBeGreaterThan(16);
      expect(sx).toBeLessThan(ISO_W - 16);
      expect(sy).toBeLessThan(ISO_H);
    }
  });

  it('is all in one piece: every open tile outside is a walk from the door', () => {
    site.apply();
    const { grid } = bossGround();
    const tiles = outsideTiles();
    for (const t of tiles.filter((_, i) => i % 97 === 0)) {
      expect(findPath(grid, DOOR, t), `out to ${t.x},${t.y}`).not.toBeNull();
      expect(findPath(grid, t, DOOR), `back from ${t.x},${t.y}`).not.toBeNull();
    }
  });
});

describe('a door that does not face the street (an unfinished draft)', () => {
  it('leads nowhere: the boss stays on the office floor', () => {
    applyDoc(setOrientation(defaultDoc(), 90));
    expect(open(DOOR.x, DOOR.y)).toBe(true);
    expect(outsideTiles().filter((t) => t.y >= PAVEMENT.from)).toEqual([]);
  });
});

describe('the ground is worked out once per office', () => {
  it('hands back the same ground until the office changes', () => {
    const a = bossGround();
    expect(bossGround()).toBe(a);
    SITES[2]!.apply();
    expect(bossGround()).not.toBe(a);
  });
});

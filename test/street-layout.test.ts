import { describe, expect, it } from 'vitest';
import { CROSSING, FAR_LANE_Y, groundKind, KERB_Y, LAMPS, NEAR_LANE_Y, ROAD, SHELTER, streetDepth, STRIP_Y, TREES } from '../src/web/street-layout';
import { STREET_SIZE } from '../src/web/scale-spec';

describe('the street to one scale (1 tile = 1 m)', () => {
  it('runs forecourt, pavement, kerb, two 3 m lanes and the far pavement', () => {
    expect(groundKind(10, 30)).toBe('grass');
    expect(groundKind(20, 30)).toBe('paving');
    expect(groundKind(10, 33)).toBe('sidewalk');
    expect(groundKind(10, KERB_Y)).toBe('kerb');
    expect(ROAD.to - ROAD.from + 1).toBe(6);
    expect(groundKind(CROSSING.from, ROAD.from + 1)).toBe('crossing');
  });

  it('puts vehicles in the middle of their lanes, wholly on the road', () => {
    expect(NEAR_LANE_Y).toBe(ROAD.from + 1.5);
    expect(FAR_LANE_Y).toBe(ROAD.from + 4.5);
    for (const [, wide] of Object.values(STREET_SIZE)) {
      expect(NEAR_LANE_Y - wide / 2).toBeGreaterThanOrEqual(ROAD.from);
      expect(FAR_LANE_Y + wide / 2).toBeLessThanOrEqual(ROAD.to + 1);
    }
  });

  it('lines the street furniture up half a tile from the kerb, every 8 tiles, never on the road or the crossing', () => {
    expect(ROAD.from - (STRIP_Y + 0.5)).toBe(0.5);
    for (const [x, y] of LAMPS) {
      expect(y).toBe(STRIP_Y);
      expect(x + 1 <= CROSSING.from || x >= CROSSING.to + 1).toBe(true);
    }
    const xs = LAMPS.map(([x]) => x).sort((a, b) => a - b);
    for (let i = 1; i < xs.length; i++) expect(xs[i]! - xs[i - 1]!).toBe(8);
  });

  it('plants trees in grass or in a pavement pit, never in a planter or on the road', () => {
    for (const t of TREES) expect(t.pit ? groundKind(t.x, t.y) === 'kerb' || groundKind(t.x, t.y) === 'sidewalk' : groundKind(t.x, t.y) === 'grass').toBe(true);
  });

  it('keeps the shelter on the pavement with its open side to the road', () => {
    expect(SHELTER.y).toBeGreaterThanOrEqual(ROAD.from - 3);
    expect(SHELTER.y + SHELTER.h).toBeLessThanOrEqual(STRIP_Y);
  });

  it('sorts the street by where things stand (foot y), so a lamp behind the bus is never drawn on it', () => {
    const lamp = streetDepth(27, STRIP_Y, 1, 1);
    const bus = streetDepth(20, NEAR_LANE_Y - 1.25, 12, 2.5);
    expect(lamp).toBeLessThan(bus);
    expect(streetDepth(0, 33, 1, 1)).toBeLessThan(streetDepth(40, 33.5, 1, 1));
  });
});

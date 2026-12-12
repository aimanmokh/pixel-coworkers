import { describe, expect, it } from 'vitest';
import { BUS_STOP_X, CROSSING, FAR_LANE_Y, FAR_PAVEMENT, groundKind, HEDGE_Y, hedgeGap, KERB_Y, LAMPS, NEAR_LANE_Y, PAVEMENT, ROAD, SHELTER, streetDepth, STRIP_Y, TREES } from '../src/web/street-layout';
import { isBayWindow } from '../src/web/iso-facade';
import { groundPoint } from '../src/web/iso-proj';
import { HORIZON } from '../src/web/iso-atmosphere';
import { STREET_SIZE } from '../src/web/scale-spec';

describe('the street to one scale (1 tile = 1 m)', () => {
  it('runs forecourt, pavement, kerb, two 3 m lanes and the far pavement', () => {
    expect(groundKind(5, 30)).toBe('grass');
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

  it('lines the street furniture up half a tile from the kerb, evenly spaced, never on the road or the crossing', () => {
    expect(ROAD.from - (STRIP_Y + 0.5)).toBe(0.5);
    for (const [x, y] of LAMPS) {
      expect(y).toBe(STRIP_Y);
      expect(x + 1 <= CROSSING.from || x >= CROSSING.to + 1).toBe(true);
    }
    const xs = LAMPS.map(([x]) => x).sort((a, b) => a - b);
    for (let i = 1; i < xs.length; i++) expect(xs[i]! - xs[i - 1]!).toBe(12);
  });

  it('plants trees in grass or in a pavement pit, never in a planter or on the road', () => {
    for (const t of TREES) expect(t.pit ? groundKind(t.x, t.y) === 'kerb' || groundKind(t.x, t.y) === 'sidewalk' : groundKind(t.x, t.y) === 'grass').toBe(true);
  });

  it('sets the shelter at the back of the pavement on a paved pad, leaving the pavement clear', () => {
    expect(SHELTER.y + SHELTER.h).toBe(PAVEMENT.from);
    for (let x = SHELTER.x; x < SHELTER.x + SHELTER.w; x++) for (let y = Math.floor(SHELTER.y); y < PAVEMENT.from; y++) expect(groundKind(x, y)).toBe('paving');
  });

  it('stops the bus at the shelter wholly short of the crossing', () => {
    expect(BUS_STOP_X + 6).toBeLessThanOrEqual(CROSSING.from - 1);
  });

  it('keeps every lamp pole in front of a solid pier, never a window bay or the door', () => {
    for (const [x] of LAMPS) {
      const facade = x + 0.5 - (STRIP_Y + 0.5 - 29);
      if (facade < 1 || facade > 41) continue;
      for (const n of [Math.floor(facade - 0.3), Math.floor(facade + 0.3)]) {
        expect(isBayWindow(n)).toBe(false);
        expect(n === 20 || n === 21).toBe(false);
      }
    }
  });

  it('opens the far hedge where the crossing lands and paves a path through it', () => {
    for (let x = CROSSING.from; x <= CROSSING.to; x++) {
      expect(groundKind(x, FAR_PAVEMENT.to)).toBe('sidewalk');
    }
    expect(hedgeGap(20)).toBe(true);
    expect(hedgeGap(21)).toBe(true);
    expect(hedgeGap(15)).toBe(false);
    expect(groundKind(20, HEDGE_Y)).toBe('paving');
    expect(groundKind(FAR_PAVEMENT.from - 6, FAR_PAVEMENT.from)).toBe('kerb-far');
  });

  it('keeps trees off the crossing line and grounded below the horizon', () => {
    for (const t of TREES) {
      // On screen a thing stands in column x - y; the crossing spans these columns, a canopy 1.5 either side.
      const col = t.x - t.y;
      const crossing = [CROSSING.from - (ROAD.to + 1), CROSSING.to + 1 - ROAD.from];
      if (t.y > ROAD.to) expect(col + 1.5 < crossing[0]! || col - 1.5 > crossing[1]!).toBe(true);
      expect(groundPoint(t.x + 0.5, t.y + 0.5)[1]).toBeGreaterThan(HORIZON + 24);
    }
  });

  it('sorts the street by where things stand (foot y), so a lamp behind the bus is never drawn on it', () => {
    const lamp = streetDepth(27, STRIP_Y, 1, 1);
    const bus = streetDepth(20, NEAR_LANE_Y - 1.25, 12, 2.5);
    expect(lamp).toBeLessThan(bus);
    expect(streetDepth(0, 33, 1, 1)).toBeLessThan(streetDepth(40, 33.5, 1, 1));
  });
});

import { describe, expect, it } from 'vitest';
import { BEACONS, BIKE_RACKS, BUS_STOP_KERB, BUS_STOP_X, CROSSING, FAR_LANE_Y, FAR_PAVEMENT, groundKind, HEDGE_Y, hedgeGap, KERB_Y, LAMP_TOP_PX, LAMPS, NEAR_LANE_Y, PAVEMENT, ROAD, SHELTER, STREET_PROPS, streetDepth, STRIP_Y, TREES } from '../src/web/street-layout';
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
    for (let i = 1; i < xs.length; i++) {
      expect(xs[i]! - xs[i - 1]!).toBeGreaterThanOrEqual(8);
      expect(xs[i]! - xs[i - 1]!).toBeLessThanOrEqual(16);
    }
  });

  it('keeps lamp poles off the bus doors, the bike racks, the beacons and the bins', () => {
    const taken = [...BUS_STOP_KERB.map(([x]) => Math.floor(x)), ...BIKE_RACKS, ...BEACONS.filter(([, y]) => y === STRIP_Y).map(([x]) => x), ...STREET_PROPS.map(([, x]) => x)];
    for (const [x] of LAMPS) expect(taken, `lamp at ${x}`).not.toContain(x);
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

  it('keeps every lamp below the building on screen: no pole against the glazing or through a room (round 2)', () => {
    for (const [x, y] of LAMPS) {
      const [, foot] = groundPoint(x + 0.5, y + 0.5);
      // The building's front edge (y 29) or its east side (x 41), in the pole's screen column.
      const col = x - y;
      const edge = col <= 12 ? groundPoint(col + 29, 29)[1] : groundPoint(41, 41 - col)[1];
      expect(foot - LAMP_TOP_PX, `lamp at ${x}`).toBeGreaterThan(edge);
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

  it('stands no tree or beacon in front of the far-lane queue at the give-way line (round 2: vans on the hedge and trees)', () => {
    // Vehicles wait with their fronts at the give-way line, up to four long; on screen a thing stands in column x - y.
    const front = CROSSING.from - 0.6;
    const queue = [front - 24 - (FAR_LANE_Y + 1), front - (FAR_LANE_Y - 1)];
    const clear = (col: number, half: number): boolean => col + half < queue[0]! || col - half > queue[1]!;
    for (const t of TREES.filter((tr) => tr.y > FAR_LANE_Y)) expect(clear(t.x + 0.5 - (t.y + 0.5), 1.5), `tree at ${t.x},${t.y}`).toBe(true);
    for (const [x, y] of BEACONS.filter(([, by]) => by > FAR_LANE_Y)) expect(clear(x + 0.5 - (y + 0.5), 0.3), `beacon at ${x},${y}`).toBe(true);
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

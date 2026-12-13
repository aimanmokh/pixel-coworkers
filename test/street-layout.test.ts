import { describe, expect, it } from 'vitest';
import { BUS_BAY, TACTILE, BEACONS, BIKE_RACKS, BUILDING, BUS_STOP_KERB, BUS_STOP_X, CROSSING, DOOR_X, FAR_LANE_Y, FAR_PAVEMENT, FORECOURT, groundKind, HEDGE_Y, hedgeGap, KEEP_CLEAR, KERB_Y, LAMP_TOP_PX, LAMPS, NEAR_LANE_Y, PAVEMENT, ROAD, SHELTER, SIGN, STREET, STREET_PROPS, streetDepth, STRIP_Y, TREES } from '../src/web/street-layout';
import { MAIN, MAIN_SHELL } from '../src/core/floors/main';
import { frameSpan, groundPoint } from '../src/web/iso-proj';
import { HORIZON } from '../src/web/iso-atmosphere';
import { STREET_SIZE } from '../src/web/scale-spec';

describe('the street to one scale (1 tile = 1 m)', () => {
  it('works the street out from the footprint and the street door', () => {
    expect(BUILDING).toEqual({ x0: 1, y0: 2, x1: 28, y1: 43 });
    expect(DOOR_X).toBe(MAIN_SHELL.entrance!.x);
    expect(PAVEMENT.from).toBe(BUILDING.y1 + 4);
    // The crossing is centred on the two-tile revolving door, and so is the stretch people keep clear.
    expect((CROSSING.from + CROSSING.to + 1) / 2).toBe(DOOR_X + 1);
    expect((KEEP_CLEAR.from + KEEP_CLEAR.to) / 2).toBe(DOOR_X);
    expect(SIGN.y).toBeGreaterThan(BUILDING.y1);
  });

  it('runs the street well past the building both ways, so nothing crowds one corner', () => {
    expect(DOOR_X - STREET.from).toBeGreaterThanOrEqual(40);
    expect(STREET.to - DOOR_X).toBeGreaterThanOrEqual(40);
    const xs = LAMPS.map(([x]) => x);
    expect(xs.filter((x) => x < DOOR_X).length).toBeGreaterThanOrEqual(4);
    // Right of the door the picture's bottom edge comes sooner: lamps past it would show only their heads (SITE-08).
    expect(xs.filter((x) => x > DOOR_X).length).toBeGreaterThanOrEqual(2);
  });

  it('runs forecourt, pavement, kerb, two 3 m lanes and the far pavement', () => {
    expect(groundKind(SHELTER.x - 3, BUILDING.y1 + 2)).toBe('grass');
    for (let x = FORECOURT.from; x <= FORECOURT.to; x++) expect(groundKind(x, BUILDING.y1 + 2), `forecourt at ${x}`).toBe('paving');
    expect(FORECOURT.from).toBeLessThan(BUILDING.x0);
    expect(FORECOURT.to).toBeGreaterThan(BUILDING.x1);
    expect(groundKind(10, PAVEMENT.to)).toBe('sidewalk');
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

  it('stands no lamp in front of the shelter on screen (a pole across its glass)', () => {
    const cols = [SHELTER.x - (SHELTER.y + SHELTER.h), SHELTER.x + SHELTER.w - SHELTER.y];
    for (const [x, y] of LAMPS) {
      const col = x + 0.5 - (y + 0.5);
      expect(col < cols[0]! - 0.5 || col > cols[1]! + 0.5, `lamp at ${x}`).toBe(true);
    }
  });

  it('sets the shelter at the back of the pavement on a paved pad, leaving the pavement clear', () => {
    expect(SHELTER.y + SHELTER.h).toBe(PAVEMENT.from);
    for (let x = SHELTER.x; x < SHELTER.x + SHELTER.w; x++) for (let y = Math.floor(SHELTER.y); y < PAVEMENT.from; y++) expect(groundKind(x, y)).toBe('paving');
  });

  it('sets the shelter pad apart from the building apron with lawn between (FRONT-04)', () => {
    const padRow = PAVEMENT.from - 1;
    const padEnd = SHELTER.x + SHELTER.w + 1;
    expect(groundKind(padEnd - 1, padRow)).toBe('paving');
    for (let x = padEnd; x < FORECOURT.from; x++) expect(groundKind(x, padRow), `gap at ${x}`).toBe('grass');
    expect(FORECOURT.from - padEnd).toBeGreaterThanOrEqual(3);
  });

  it('stands no lamp pole on screen where the pad or the forecourt meets the lawn (FRONT-04)', () => {
    // A lawn edge x = X over rows [y0, y1) covers screen columns X - y1 .. X - y0; a pole stands in column x - y.
    const edge = (X: number, y0: number, y1: number): [number, number] => [X - y1 - 0.5, X - y0 + 0.5];
    const edges = [edge(SHELTER.x + SHELTER.w + 1, Math.floor(SHELTER.y), PAVEMENT.from), edge(FORECOURT.from, BUILDING.y1 + 1, PAVEMENT.from)];
    for (const [x, y] of LAMPS.filter(([lx]) => lx < DOOR_X)) {
      const col = x - y;
      for (const [a, b] of edges) expect(col < a || col > b, `lamp at ${x}`).toBe(true);
    }
  });

  it('stands the entrance sign out of line with the umbrella stand and bin inside the glazing (FRONT-13)', () => {
    expect(SIGN.x).toBe(DOOR_X + 5);
    const inside = MAIN.furniture.filter((f) => f.rect.y + f.rect.h - 1 === BUILDING.y1 && (f.kind === 'umbrellaStand' || f.kind === 'bin'));
    expect(inside.length).toBeGreaterThan(0);
    for (const f of inside) expect(Math.abs(SIGN.x - SIGN.y - (f.rect.x - f.rect.y)), `${f.kind} at ${f.rect.x}`).toBeGreaterThanOrEqual(1);
  });

  it('stands no lamp past the picture\'s bottom edge, where only a head would show, with no foot or pool (SITE-08)', () => {
    for (const [x, y] of LAMPS) expect(x + 0.5, `lamp at ${x}`).toBeLessThanOrEqual(frameSpan(y + 0.5).to);
  });

  it('marks the stop: a flag on the kerb ahead of the front door and a painted bay the bus stops in (FRONT-15)', () => {
    const flag = STREET_PROPS.find(([name]) => name === 'iso-bus-flag');
    expect(flag).toBeDefined();
    const [, fx, fy] = flag!;
    expect(fy).toBe(STRIP_Y);
    const front = BUS_STOP_KERB.at(-1)![0];
    expect(fx + 0.5 - front).toBeGreaterThan(0.5);
    expect(fx + 0.5 - front).toBeLessThan(2.5);
    expect(BUS_BAY.from).toBeLessThanOrEqual(BUS_STOP_X - 6);
    expect(BUS_BAY.to).toBeGreaterThanOrEqual(BUS_STOP_X + 6);
    expect(BUS_BAY.to).toBeLessThan(CROSSING.from - 1);
  });

  it('lays tactile paving on dropped kerbs at both ends of the crossing (FRONT-15)', () => {
    const near = TACTILE.filter(([, y]) => y === KERB_Y).map(([x]) => x);
    const far = TACTILE.filter(([, y]) => y === FAR_PAVEMENT.from).map(([x]) => x);
    for (const side of [near, far]) expect(side.sort((a, b) => a - b)).toEqual(Array.from({ length: CROSSING.to - CROSSING.from + 1 }, (_, i) => CROSSING.from + i));
  });

  it('stops the bus at the shelter wholly short of the crossing', () => {
    expect(BUS_STOP_X + 6).toBeLessThanOrEqual(CROSSING.from - 1);
  });

  it('keeps every lamp below the building on screen: no pole against the glazing or through a room (round 2)', () => {
    for (const [x, y] of LAMPS) {
      const [, foot] = groundPoint(x + 0.5, y + 0.5);
      // The building's front edge or its east side, in the pole's screen column.
      const col = x - y;
      const front = BUILDING.y1 + 1;
      const east = BUILDING.x1 + 1;
      const edge = col + front <= east ? groundPoint(col + front, front)[1] : groundPoint(east, east - col)[1];
      expect(foot - LAMP_TOP_PX, `lamp at ${x}`).toBeGreaterThan(edge);
    }
  });

  it('opens the far hedge where the crossing lands and paves a path through it', () => {
    for (let x = CROSSING.from; x <= CROSSING.to; x++) {
      expect(groundKind(x, FAR_PAVEMENT.to)).toBe('sidewalk');
    }
    expect(hedgeGap(DOOR_X)).toBe(true);
    expect(hedgeGap(DOOR_X + 1)).toBe(true);
    expect(hedgeGap(DOOR_X - 5)).toBe(false);
    expect(groundKind(DOOR_X, HEDGE_Y)).toBe('paving');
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
    const lamp = streetDepth(DOOR_X + 7, STRIP_Y, 1, 1);
    const bus = streetDepth(DOOR_X, NEAR_LANE_Y - 1.25, 12, 2.5);
    expect(lamp).toBeLessThan(bus);
    expect(streetDepth(0, 33, 1, 1)).toBeLessThan(streetDepth(40, 33.5, 1, 1));
  });
});

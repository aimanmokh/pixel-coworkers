import { flat, GEO, legStamp, type Build, type Stamp, type View } from './kit';

/**
 * Standing and walking legs per build and view, built from the leg generator so every build uses the
 * same gait. se: the screen-right foot is the near (lower) one; ne: the screen-left foot is.
 * Rows at rest: legs 28-35, shoes 36-37, sole row 38, shadow 39. Row 33 (stretch row) always equals
 * row 32 so the tall row operation lengthens a straight segment.
 */

interface LegPair {
  readonly L: { x: number; w: number };
  readonly R: { x: number; w: number };
}

export function legPair(build: Build, view: View): LegPair {
  const g = GEO[build];
  const [wl, wr] = view === 'se' ? g.legW : [g.legW[1], g.legW[0]];
  const lx = g.coreL;
  return { L: { x: lx, w: wl }, R: { x: lx + wl + 1, w: wr } };
}

/** Standing legs; `top` = first leg row (28 at rest). */
export function standLegs(build: Build, view: View, top = 28): Stamp[] {
  const { L, R } = legPair(build, view);
  const n = 36 - top;
  const lShoe = view === 'se' ? 'high' : 'low';
  const rShoe = view === 'se' ? 'low' : 'high';
  return [legStamp({ xs: flat(L.x, n), top, w: L.w, shoe: lShoe }, view), legStamp({ xs: flat(R.x, n), top, w: R.w, shoe: rShoe }, view)];
}

/** Legs apart (wide stance, ping-pong ready / cheer squat). `spread` px each side at the feet. */
export function stanceLegs(build: Build, view: View, spread: 1 | 2, top = 28): Stamp[] {
  const { L, R } = legPair(build, view);
  const n = 36 - top;
  const ramp = (x: number, d: number): number[] => Array.from({ length: n }, (_, i) => x + d * Math.min(spread, Math.floor((i * (spread + 1)) / n)));
  const lShoe = view === 'se' ? 'high' : 'low';
  const rShoe = view === 'se' ? 'low' : 'high';
  return [legStamp({ xs: ramp(L.x, -1), top, w: L.w, shoe: lShoe }, view), legStamp({ xs: ramp(R.x, 1), top, w: R.w, shoe: rShoe }, view)];
}

/**
 * Walk cycle (4 frames: contact, passing, contact, passing). Contact frames spread the legs 2 px
 * each side with the stepping foot planted low; passing frames have the body 1 px higher (legs start
 * at row 27), one leg straight under the body and the other lifted 2 px.
 */
export function walkLegs(build: Build, view: View, frame: number): Stamp[] {
  const { L, R } = legPair(build, view);
  const out = (x: number): number[] => [x, x, x + 1, x + 1, x + 1, x + 1, x + 2, x + 2];
  const inn = (x: number): number[] => [x, x, x - 1, x - 1, x - 1, x - 1, x - 2, x - 2];
  switch (frame % 4) {
    case 0:
      return [
        legStamp({ xs: inn(L.x), top: 28, w: L.w, shoe: 'high' }, view),
        legStamp({ xs: out(R.x), top: 28, w: R.w, shoe: 'low' }, view),
      ];
    case 1:
      return [
        legStamp({ xs: [L.x, L.x, L.x, L.x, L.x, L.x, L.x], top: 27, w: L.w, shoe: 'high' }, view),
        legStamp({ xs: flat(R.x, 9), top: 27, w: R.w, shoe: 'low' }, view),
      ];
    case 2:
      return [
        legStamp({ xs: inn(L.x), top: 28, w: L.w, shoe: 'low' }, view),
        legStamp({ xs: out(R.x), top: 28, w: R.w, shoe: 'high' }, view),
      ];
    default:
      return [
        legStamp({ xs: flat(L.x, 9), top: 27, w: L.w, shoe: 'low' }, view),
        legStamp({ xs: [R.x, R.x, R.x, R.x, R.x, R.x, R.x], top: 27, w: R.w, shoe: 'high' }, view),
      ];
  }
}

/** Shadow span under standing / walking feet. */
export function feetShadow(build: Build, frame?: number): readonly [number, number] {
  const g = GEO[build];
  const spread = frame === undefined || frame % 2 === 1 ? 0 : 2;
  return [g.coreL - 1 - spread, g.coreR + 1 + spread];
}

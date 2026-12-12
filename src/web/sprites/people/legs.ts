/**
 * Legs for the chibi bodies, generated so they always reach the floor whatever the hip height (the
 * walk bob, a squat or a jump come for free): trousers from the torso bottom to the hip row, two
 * stubby legs, 2-row shoes with the toe toward the facing side (right in both views) and a sole
 * outline. Seated legs come forward off the seat (se) or hide behind the hips (ne).
 */
import { Canvas, GEO, type Build, type Stamp, type View } from './kit';

export interface Foot {
  /** Sole rises this many px (passing foot, jump). */
  readonly lift?: number;
  /** Sole sits this many px lower (forward foot, nearer the viewer). */
  readonly drop?: number;
}

const SOLE_Y = 30;

function pants(c: Canvas, b: Build, from: number, to: number, dx: number): void {
  const g = GEO[b];
  for (let y = from; y <= to; y++) {
    c.set(g.outL + dx, y, 'O').set(g.outR + dx, y, 'O');
    for (let x = g.outL + 1; x < g.outR; x++) c.set(x + dx, y, x === g.outR - 1 ? 'p' : 'P');
  }
}

function leg(c: Canvas, [x0, x1]: readonly [number, number], top: number, f: Foot, shadeLast: boolean, glint: boolean): void {
  const sole = SOLE_Y - (f.lift ?? 0) + (f.drop ?? 0);
  const shoeTop = sole - 2;
  for (let y = top; y < shoeTop; y++) {
    c.set(x0 - 1, y, 'O').set(x1 + 1, y, 'O');
    for (let x = x0; x <= x1; x++) c.set(x, y, shadeLast && x === x1 ? 'p' : 'P');
  }
  for (let x = x0 - 1; x <= x1 + 1; x++) c.set(x, shoeTop, x === x0 - 1 || x === x1 + 1 ? 'O' : 'B');
  for (let x = x0 - 1; x <= x1 + 2; x++) c.set(x, shoeTop + 1, x === x0 - 1 || x === x1 + 2 ? 'O' : 'B');
  for (let x = x0; x <= x1 + 1; x++) c.set(x, sole, 'O');
  if (glint) c.set(x0, shoeTop, 'i');
}

/** Standing / walking legs. `torsoBottom` is the last trouser row of the torso (neck + 6). */
export function legs(b: Build, view: View, hipY: number, torsoBottom: number, l: Foot = {}, r: Foot = {}): Stamp {
  const g = GEO[b];
  const c = new Canvas();
  pants(c, b, torsoBottom + 1, hipY, 0);
  const glint = view === 'se';
  // the near leg is drawn last: screen-left in se, screen-right in ne
  if (view === 'se') {
    leg(c, g.legR, hipY + 1, r, true, glint);
    leg(c, g.legL, hipY + 1, l, false, glint);
  } else {
    leg(c, g.legL, hipY + 1, l, false, glint);
    leg(c, g.legR, hipY + 1, r, true, glint);
  }
  return { rows: c.rows(), x: 0, y: 0 };
}

/**
 * Seated lower body (hips on the seat at the hip row, as high as when standing, so chibis sit
 * where today's chairs expect a seat). se: thighs come toward the viewer, knees, shins hang down,
 * shoes pointing right. ne: we see the hips on the seat from behind; the legs are in front, hidden.
 */
export function seatedLegs(b: Build, view: View, hipY: number, torsoBottom: number): Stamp {
  const g = GEO[b];
  const c = new Canvas();
  pants(c, b, torsoBottom + 1, hipY + 1, 0);
  if (view === 'ne') {
    for (let x = g.outL; x <= g.outR; x++) c.set(x, hipY + 2, 'O');
    return { rows: c.rows(), x: 0, y: 0 };
  }
  // thighs toward the viewer: one row wider to the right, then the knees
  const y = hipY + 2;
  c.set(g.outL, y, 'O').set(g.outR + 1, y, 'O');
  for (let x = g.outL + 1; x <= g.outR; x++) c.set(x, y, x === g.outR ? 'p' : 'P');
  c.set(g.outR + 1, hipY + 1, 'O').set(g.outR, hipY + 1, 'p');
  // shins and shoes (two short legs side by side, a little to the right of the lap)
  const shin = (x0: number, x1: number, shade: boolean): void => {
    for (let yy = y + 1; yy <= y + 2; yy++) {
      c.set(x0 - 1, yy, 'O').set(x1 + 1, yy, 'O');
      for (let x = x0; x <= x1; x++) c.set(x, yy, shade && x === x1 ? 'p' : 'P');
    }
    for (let x = x0 - 1; x <= x1 + 2; x++) c.set(x, y + 3, x === x0 - 1 || x === x1 + 2 ? 'O' : 'B');
    for (let x = x0; x <= x1 + 1; x++) c.set(x, y + 4, 'O');
    c.set(x0, y + 3, 'i');
  };
  shin(g.legR[0] + 1, g.legR[1] + 1, true);
  shin(g.legL[0] + 1, g.legL[1] + 1, false);
  return { rows: c.rows(), x: 0, y: 0 };
}

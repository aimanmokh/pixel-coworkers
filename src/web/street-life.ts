import { COLS, ROWS, TILE } from '../core/office';
import { drawIsoPerson } from './iso-person';
import { projectWorld, type Item } from './iso-proj';
import { drawFeetShadow } from './iso-shadows';
import { lookFor, paletteOf } from './people/look';
import type { Pose } from './person';

/**
 * Passers-by on the pavement, so the street is not empty. Each walker slot replays a pass along the
 * pavement on its own cycle, worked out from the clock alone (no state to keep), and every pass is a
 * different person. Fewer walkers at night.
 */

/** Walkers' lines on the front half of the pavement (tile y), clear of the bus shelter. */
const LINES = [ROWS + 2.35, ROWS + 2.8] as const;
const FROM_X = -16;
const TO_X = COLS + 16;
/** Tiles per second: an unhurried walk (about 1.2 m/s at 0.5 m a tile). */
const SPEED = 2.4;
const STEPS_PER_TILE = 2.5;
const DAY_WALKERS = 5;
const NIGHT_WALKERS = 2;

export interface Walker {
  readonly sid: string;
  readonly x: number;
  readonly y: number;
  readonly dir: 'left' | 'right';
  readonly step: number;
}

/** Where walker slot `k` is at `now` (ms), or null while it waits off-screen between passes. */
export function walkerAt(k: number, now: number): Walker | null {
  const span = TO_X - FROM_X;
  const walk = span / SPEED;
  const cycle = walk + 6 + ((k * 7) % 11);
  const t = now / 1000 + k * 13.7;
  const pass = Math.floor(t / cycle);
  const phase = t - pass * cycle;
  if (phase > walk) return null;
  const right = (pass + k) % 2 === 0;
  const dist = phase * SPEED;
  return {
    sid: `walker-${k}-${pass}`,
    x: right ? FROM_X + dist : TO_X - dist,
    y: LINES[(k + pass) % LINES.length]!,
    dir: right ? 'right' : 'left',
    step: Math.floor(dist * STEPS_PER_TILE),
  };
}

function walkerItem(w: Walker, now: number): Item {
  const look = lookFor(w.sid);
  const figure = { sid: w.sid, look, palette: paletteOf(look), x: w.x * TILE, y: w.y * TILE + 6 };
  const pose: Pose = { dir: w.dir, step: w.step, seated: false, arms: 'down', frame: 0, headDown: false, lift: 0, blink: false, moving: true };
  return {
    depth: w.x + w.y,
    draw: (ctx) => {
      drawFeetShadow(ctx, ...projectWorld(figure.x, figure.y));
      drawIsoPerson(ctx, figure, pose, now, () => undefined);
    },
  };
}

/** Sortable items for everyone walking by right now. */
export function streetWalkerItems(now: number, night: boolean): Item[] {
  const count = night ? NIGHT_WALKERS : DAY_WALKERS;
  return Array.from({ length: count }, (_, k) => walkerAt(k, now))
    .filter((w): w is Walker => w !== null)
    .map((w) => walkerItem(w, now));
}

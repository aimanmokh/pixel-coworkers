import { band, inNarrow, KEEP, PASS_GAP } from './pavement';
import type { Heading, Side } from './types';

/**
 * How a walker gets past others: look a couple of metres ahead, pick the free line across the
 * pavement nearest their own lane (stepping aside or overtaking), and slow down or wait when no
 * line is free, instead of walking through anyone. Someone kept waiting too long (two people
 * face to face with nowhere to go) is `stuck`: they keep to their own edge and edge past.
 */

/** Someone (or something) on the pavement: vx is signed tiles per second, 0 when standing. */
export interface Body {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly vx: number;
}

export interface Walker extends Body {
  readonly side: Side;
  readonly heading: Heading;
  /** The pace they would like to walk at. */
  readonly want: number;
}

export interface Steer {
  /** The line across the pavement to move toward. */
  readonly y: number;
  /** The pace to walk at now (0 = wait). */
  readonly speed: number;
}

const LOOK = 2.2;
const BESIDE = 0.45;
/** Closest anyone gets to the person in front before matching their pace or stopping. */
const FOLLOW = 0.75;
const STEP = 0.15;

const ahead = (w: Walker, o: Body): number => (o.x - w.x) * w.heading;

/** A body ahead that walks our way at least as fast never needs passing. */
const pullingAway = (w: Walker, o: Body): boolean => ahead(w, o) > 0.6 && o.vx * w.heading >= w.want * 0.95;

function blocks(w: Walker, o: Body, y: number): boolean {
  const dx = ahead(w, o);
  if (dx <= -BESIDE || dx > LOOK || pullingAway(w, o)) return false;
  if (Math.abs(o.y - y) < PASS_GAP) return true;
  // Someone right beside us sits between our line and the new one: we cannot step through them.
  return Math.abs(dx) < BESIDE && (o.y - w.y) * (y - w.y) > 0 && Math.abs(o.y - w.y) < Math.abs(y - w.y) + PASS_GAP / 2;
}

/** Lines across the band, nearest the preferred one first. */
function candidates(min: number, max: number, preferred: number): number[] {
  const ys: number[] = [];
  for (let y = min; y <= max + 1e-9; y += STEP) ys.push(y);
  ys.push(max, Math.min(max, Math.max(min, preferred)));
  return ys.sort((a, b) => Math.abs(a - preferred) - Math.abs(b - preferred));
}

/** Pace that keeps clear of whoever is close in front on our current line. */
function paceBehind(w: Walker, others: readonly Body[]): number {
  let speed = w.want;
  for (const o of others) {
    const dx = ahead(w, o);
    if (dx <= 0 || dx > FOLLOW + 0.4 || Math.abs(o.y - w.y) >= PASS_GAP * 0.85) continue;
    const theirs = o.vx * w.heading;
    if (dx < FOLLOW) speed = Math.min(speed, Math.max(0, theirs));
    else speed = Math.min(speed, Math.max(theirs, w.want * 0.5));
  }
  return speed;
}

/**
 * Stuck face to face: take the free line nearest their own edge. With none free, the one with the
 * lower id steps to its own edge anyway while the other waits; once it is there, the other's edge
 * is free. Either way they only edge past once lined up and nobody is right in front.
 */
function edgePast(w: Walker, near: readonly Body[], min: number, max: number): Steer {
  const edge = (w.heading === 1) === (KEEP === 'left') ? min : max;
  const lines = candidates(min, max, edge);
  const free = lines.find((c) => !near.some((o) => blocks(w, o, c)));
  const leads = !near.some((o) => o.id < w.id && blocks(w, o, edge));
  const y = free ?? (leads ? edge : w.y);
  const inFront = near.some((o) => ahead(w, o) > 0 && ahead(w, o) < FOLLOW && Math.abs(o.y - w.y) < 0.3);
  return { y, speed: Math.abs(w.y - y) < 0.08 && !inFront ? w.want * 0.5 : 0 };
}

/** Where to walk and how fast, given everyone else nearby. */
export function steer(w: Walker, others: readonly Body[], preferred: number, stuck = false): Steer {
  const near = others.filter((o) => o.id !== w.id && Math.abs(o.x - w.x) <= LOOK + 0.5);
  const { min, max } = inNarrow(w.side, w.x) ? band(w.side, w.x) : band(w.side, w.x + w.heading * 1.6);
  if (stuck) return edgePast(w, near, min, max);
  const free = candidates(min, max, preferred).find((y) => !near.some((o) => blocks(w, o, y)));
  return { y: free ?? w.y, speed: paceBehind(w, near) };
}

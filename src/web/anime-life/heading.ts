import { TILE, type Dir } from '../../core/office';

/**
 * Which way a body faces: one continuous angle in screen-ground degrees (anime/types.ts), eased
 * the short way toward where the feet really go, or toward what the person stands or sits at.
 */

/** Into (-180, 180]. */
export function wrapDeg(a: number): number {
  const r = ((a % 360) + 360) % 360;
  return r > 180 ? r - 360 : r;
}

/** The angle of a step in world pixels (or tiles): atan2(dx, 2*dy) on the 2:1 screen. */
export const worldAngle = (dx: number, dy: number): number => (Math.atan2(dx - dy, dx + dy) * 180) / Math.PI;

/** The four ways furniture faces, as angles: the screen diagonals. */
export const DIR_ANGLE: Readonly<Record<Dir, number>> = { right: 45, up: 135, left: 225, down: 315 };

/** World pixels per two-step walk: a step a tile, so the legs keep up with the floor without a blur. */
export const WALK_CYCLE_PX = 2 * TILE;
/** A running step covers this much more ground. */
const RUN_STRIDE = 1.4;
/** 30 % of the way every 65 ms, as in the approved office scene (life.py), per second. */
const TURN_RATE = 5.5;
/** Further than this in one go is a jump, not a step. */
const TELEPORT_PX = 1.5 * TILE;
/** A shorter move does not say which way someone goes. */
const MIN_MOVE_PX = 0.05;
const SETTLED_DEG = 0.3;

export class Heading {
  angle = 0;
  x = 0;
  y = 0;
  private placed = false;
  private walked = 0;
  private walking = false;
  /** The way the last real step went. */
  private course: number | null = null;

  /** Progress through the two-step walk (0 to 1), or null when not walking. */
  get phase(): number | null {
    return this.walking ? (this.walked / WALK_CYCLE_PX) % 1 : null;
  }

  /** Forget where the person was: the next step puts them down facing the right way at once. */
  lift(): void {
    this.placed = false;
  }

  step(x: number, y: number, walking: boolean, goal: number, dt: number, running = false): void {
    const dx = x - this.x;
    const dy = y - this.y;
    const moved = Math.hypot(dx, dy);
    this.x = x;
    this.y = y;
    this.walking = walking;
    if (!this.placed || moved > TELEPORT_PX) return this.put(goal);
    if (walking) this.walked += running ? moved / RUN_STRIDE : moved;
    if (!walking) this.course = null;
    else if (moved > MIN_MOVE_PX) this.course = worldAngle(dx, dy);
    this.turnTo(this.course ?? goal, dt);
  }

  private put(goal: number): void {
    this.placed = true;
    this.course = null;
    this.angle = ((goal % 360) + 360) % 360;
  }

  private turnTo(goal: number, dt: number): void {
    const left = wrapDeg(goal - this.angle);
    const step = Math.abs(left) < SETTLED_DEG ? left : left * (1 - Math.exp(-TURN_RATE * dt));
    this.angle = (((this.angle + step) % 360) + 360) % 360;
  }
}

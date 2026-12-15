/**
 * How a head turns: the eyes go first, the head catches up, with a blink on the way when it goes
 * far. The curve is the approved one (character-concepts/life.py, class Head): per 70 ms frame
 * v = 0.55 v + 0.17 (want - a), a += v. Solved here as the same damped spring in closed form, so
 * it looks alike at any frame rate.
 */

export const HEAD_MAX = 85;
const FRAME_S = 0.07;
/** Decay and swing per second of z^2 - 1.38 z + 0.55, the recurrence above. */
const DECAY = -Math.log(Math.sqrt(0.55)) / FRAME_S;
const SWING = Math.acos(1.38 / (2 * Math.sqrt(0.55))) / FRAME_S;
/** A change bigger than this is a new look: the eyes lead for a moment. */
const LOOK_DEG = 14;
const BLINK_DEG = 35;
const HOLD_MS = 140;
const BLINK_FROM_MS = 70;
const BLINK_MS = 120;

const clamp = (a: number): number => Math.max(-HEAD_MAX, Math.min(HEAD_MAX, a));

export class HeadMotion {
  turn = 0;
  private v = 0;
  private want = 0;
  private lookedAt = -Infinity;
  private blinkAt = -Infinity;
  private now = 0;

  /** Eyes toward the target until the head is nearly there. */
  get glance(): -1 | 1 | null {
    const left = this.want - this.turn;
    return left > LOOK_DEG ? 1 : left < -LOOK_DEG ? -1 : null;
  }

  get blink(): boolean {
    const into = this.now - this.blinkAt;
    return into >= 0 && into < BLINK_MS;
  }

  step(want: number, now: number, dt: number): void {
    const to = clamp(want);
    const change = Math.abs(to - this.want);
    this.now = now;
    this.want = to;
    if (change > LOOK_DEG) this.lookedAt = now;
    if (change > BLINK_DEG) this.blinkAt = now + BLINK_FROM_MS;
    if (now - this.lookedAt >= HOLD_MS) this.swing(dt);
  }

  private swing(dt: number): void {
    const e = this.turn - this.want;
    const b = (this.v + DECAY * e) / SWING;
    const fade = Math.exp(-DECAY * dt);
    const c = Math.cos(SWING * dt);
    const s = Math.sin(SWING * dt);
    this.turn = clamp(this.want + fade * (e * c + b * s));
    this.v = fade * ((b * SWING - DECAY * e) * c - (e * SWING + DECAY * b) * s);
  }
}

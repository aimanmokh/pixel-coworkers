import { mod, radians } from '../pixels';
import type { AnimeState } from '../types';
import { Spring, Steps, trail } from './spring';

/** How one person's hair, clothes and body trail behind what they do, in whole pixels. */
export type MotionValues = Required<Pick<AnimeState, 'hairSway' | 'hairLift' | 'clothSway' | 'dangle' | 'lean' | 'dip'>>;

export const NO_MOTION: MotionValues = { hairSway: 0, hairLift: 0, clothSway: 0, dangle: 0, lean: 0, dip: 0 };

export interface MotionInput {
  /** Where the feet are, in world pixels. */
  readonly x: number;
  readonly y: number;
  /** The angles and walk phase drawn this frame, as in AnimeState. */
  readonly body: number;
  readonly turn: number;
  readonly phase: number | null;
  readonly seated: boolean;
  /** windAt() for someone outdoors; nothing indoors. */
  readonly wind?: number;
}
export type MotionDetail = 'full' | 'low';

const SLICE_S = 1 / 120;
/** After a longer wait (a hidden tab) everything is simply at rest. */
const PAUSE_S = 0.5;
/** Normal walking pace in world pixels per second: the speeds below are shares of it. */
const WALK_PX_S = 70;
const FASTEST = 1.6;
/** Further than this in one step is a jump to another place. */
const JUMP_PX = 24;
const SPIN_MAX = 900;
/** How hard loose things are thrown on when a walk stops. */
const STOP_THROW = 22;

const clamp = (v: number, most: number): number => Math.min(most, Math.max(-most, v));
const turned = (from: number, to: number): number => mod(to - from + 180, 360) - 180;

/** What the person is doing this frame, as shares of a normal walk. */
interface Drive {
  /** Sideways on screen; right is positive. */
  readonly aside: number;
  readonly pace: number;
  /** Degrees per second. */
  readonly bodySpin: number;
  readonly headSpin: number;
  readonly headCos: number;
  readonly bodyCos: number;
  /** -1 to 1 with each pair of steps. */
  readonly stride: number;
  readonly wind: number;
}

export class PersonMotion {
  private last: MotionInput | null = null;
  private aside = 0;
  private asideBefore = 0;
  private readonly hair = new Spring(1.6, 0.13);
  private readonly lift = new Spring(3, 0.45);
  private readonly cloth = new Spring(1.4, 0.2);
  private readonly hang = new Spring(2, 0.2);
  private readonly body = new Spring(3.2, 0.6);
  private readonly knees = new Spring(4, 0.6);
  private readonly steps = {
    hairSway: new Steps(-3, 3), hairLift: new Steps(0, 1), clothSway: new Steps(-3, 3), dangle: new Steps(-2, 2), lean: new Steps(-1, 1), dip: new Steps(0, 1),
  };
  private shown: MotionValues = NO_MOTION;

  values(): MotionValues {
    return this.shown;
  }

  /** Everything hangs still: after a jump, a pause, or with reduced motion. */
  rest(): void {
    for (const s of [this.hair, this.lift, this.cloth, this.hang, this.body, this.knees, ...Object.values(this.steps)]) s.rest();
    this.last = null;
    this.aside = 0;
    this.asideBefore = 0;
    this.shown = NO_MOTION;
  }

  /** Once a frame, with the seconds since the last one. Fewer pixel steps in low detail. */
  step(dt: number, input: MotionInput, detail: MotionDetail = 'full'): MotionValues {
    const last = this.last;
    if (last === null || dt > PAUSE_S || Math.hypot(input.x - last.x, input.y - last.y) > JUMP_PX) {
      this.rest();
      this.last = input;
      return this.shown;
    }
    if (!(dt > 0)) return this.shown;
    this.knocks(last, input);
    const drive = this.driveOf(last, input, dt);
    const slices = Math.ceil(dt / SLICE_S);
    for (let i = 0; i < slices; i++) this.swing(drive, dt / slices);
    this.last = input;
    this.shown = this.pixels(detail);
    return this.shown;
  }

  private driveOf(last: MotionInput, now: MotionInput, dt: number): Drive {
    const dx = (now.x - last.x) / dt / WALK_PX_S;
    const dy = (now.y - last.y) / dt / WALK_PX_S;
    const bodySpin = clamp(turned(last.body, now.body) / dt, SPIN_MAX);
    return {
      aside: clamp((dx - dy) * Math.SQRT1_2, FASTEST),
      pace: Math.min(FASTEST, Math.hypot(dx, dy)),
      bodySpin,
      headSpin: clamp(bodySpin + (now.turn - last.turn) / dt, SPIN_MAX),
      headCos: Math.cos(radians(now.body + now.turn)),
      bodyCos: Math.cos(radians(now.body)),
      stride: now.phase === null ? 0 : Math.sin(now.phase * 2 * Math.PI),
      wind: now.wind ?? 0,
    };
  }

  /** Feet landing, the last step of a walk, sitting down and getting up. */
  private knocks(last: MotionInput, now: MotionInput): void {
    const half = (p: number | null): number => (p === null ? -1 : Math.floor(p * 2) % 2);
    const landed = now.phase !== null && last.phase !== null && half(now.phase) !== half(last.phase);
    const stopped = now.phase === null && last.phase !== null;
    if (landed) this.lift.kick(15);
    if (stopped) {
      this.lift.kick(28);
      this.knees.kick(46);
      this.hair.kick(STOP_THROW * this.aside);
      this.cloth.kick(STOP_THROW * 0.8 * this.aside);
      this.hang.kick(STOP_THROW * 0.6 * this.aside);
    }
    if (now.seated === last.seated) return;
    this.lift.kick(now.seated ? 34 : 14);
    this.knees.kick(now.seated ? 60 : 20);
  }

  private swing(d: Drive, dt: number): void {
    this.aside = trail(this.aside, d.aside, 0.05, dt);
    this.asideBefore = trail(this.asideBefore, d.aside, 0.22, dt);
    const push = this.aside - this.asideBefore;
    // The back of the head moves against the turn, so what hangs there is thrown the other way.
    const whip = (d.headSpin / 260) * d.headCos;
    const twirl = (d.bodySpin / 320) * d.bodyCos;
    const bounce = d.stride * d.pace * 0.45;
    this.hair.step(-2 * this.aside - 1.4 * push + 1.35 * whip + 0.8 * bounce + 2.5 * d.wind, dt);
    this.cloth.step(-1.7 * this.aside + 1.5 * twirl + 0.8 * bounce + 2.3 * d.wind, dt);
    this.hang.step(-0.9 * this.aside - 1.4 * push + 0.9 * twirl + d.stride * d.pace * 0.8 + 1.3 * d.wind, dt);
    this.body.step(1.9 * push + 0.0012 * d.bodySpin * d.pace, dt);
    this.lift.step(0, dt);
    this.knees.step(0, dt);
  }

  private pixels(detail: MotionDetail): MotionValues {
    const s = this.steps;
    const sways = detail === 'full';
    return {
      hairSway: sways ? s.hairSway.see(this.hair.value) : clamp(s.hairSway.see(this.hair.value / 2), 1) * 2,
      hairLift: s.hairLift.see(sways ? this.lift.value : 0),
      clothSway: s.clothSway.see(sways ? this.cloth.value : 0),
      dangle: s.dangle.see(sways ? this.hang.value : 0),
      lean: s.lean.see(this.body.value),
      dip: s.dip.see(this.knees.value),
    };
  }
}

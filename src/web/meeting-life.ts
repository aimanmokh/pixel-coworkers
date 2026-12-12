import type { BuildState } from '../core/codeboard';

/**
 * The boardroom's small reactions (docs: detail pass, BRD features): the TV wakes when someone is
 * in, puts the plan up once a meeting sits down and flashes a test result; chairs stay pushed out
 * after people get up; the carafe drains over a long meeting. Pure state, so it can be tested.
 */

export type TvMode = 'off' | 'on' | 'plan' | 'pass' | 'fail';
export type BuildResult = 'pass' | 'fail';

export interface TvInput {
  /** Someone is in the TV's room. */
  readonly inUse: boolean;
  /** People sitting in the room. */
  readonly seated: number;
  /** The TV is the meeting room's screen (not, say, the lounge's). */
  readonly meeting: boolean;
  /** Items in the plan on the board. */
  readonly todos: number;
  /** A test result landing right now. */
  readonly flash: BuildResult | null;
  readonly now: number;
}

export function tvMode(i: TvInput): TvMode {
  if (!i.inUse) return 'off';
  if (i.flash) return i.flash;
  return i.meeting && i.seated >= 2 && i.todos > 0 ? 'plan' : 'on';
}

/** How long a test result stays on the screen. */
const FLASH_MS = 4_000;

/** Watches the build: a pass or fail that lands shows for a few seconds; the state it started in does not. */
export class BuildFlash {
  private last: BuildState | null = null;
  private landed: { result: BuildResult; at: number } | null = null;

  at(state: BuildState, now: number): BuildResult | null {
    if (this.last !== null && state !== this.last && (state === 'pass' || state === 'fail')) this.landed = { result: state, at: now };
    this.last = state;
    if (!this.landed || now - this.landed.at > FLASH_MS) return null;
    return this.landed.result;
  }
}

/** Remembers who sat where, for the traces a meeting leaves. */
export class MeetingMemory {
  /** A pushed-out chair is tucked back in after this long. */
  static readonly ASKEW_MS = 90_000;
  /** The carafe is empty-ish (never quite) after this long. */
  private static readonly DRAIN_MS = 25 * 60_000;
  private static readonly LOW = 0.2;

  private sat = new Set<string>();
  private left = new Map<string, number>();
  private started: number | null = null;

  /** Call every frame with the seats taken now and whether anyone is in the room. */
  update(now: number, seated: ReadonlySet<string>, inUse: boolean): void {
    if (!inUse) {
      this.sat = new Set();
      this.left = new Map();
      this.started = null;
      return;
    }
    if (this.started === null && seated.size > 0) this.started = now;
    for (const seat of this.sat) if (!seated.has(seat)) this.left.set(seat, now);
    for (const seat of seated) this.left.delete(seat);
    this.sat = new Set(seated);
  }

  /** Whether the empty chair at this seat is still pushed out from the table. */
  askew(seat: string, now: number): boolean {
    const at = this.left.get(seat);
    return at !== undefined && now - at <= MeetingMemory.ASKEW_MS;
  }

  /** How full the carafe is: 1 between meetings, falling to a little over the meeting's length. */
  carafeLevel(now: number): number {
    if (this.started === null) return 1;
    const drained = Math.min(1, (now - this.started) / MeetingMemory.DRAIN_MS);
    return Math.max(MeetingMemory.LOW, 1 - drained * (1 - MeetingMemory.LOW) - 0.05);
  }
}

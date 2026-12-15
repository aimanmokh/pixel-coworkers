import { NO_MOTION, PersonMotion, type MotionDetail, type MotionInput, type MotionValues } from './person-motion';

/** The loose motion of everyone in the office, by session id. */
export class CrowdMotion {
  private readonly people = new Map<string, PersonMotion>();
  private still = false;

  /** With reduced motion everything hangs still. */
  setReduced(reduced: boolean): void {
    if (reduced && !this.still) this.people.clear();
    this.still = reduced;
  }

  /** Move one person on by `dt` seconds; spread the answer into their AnimeState. Call once a frame each. */
  step(sid: string, dt: number, input: MotionInput, detail: MotionDetail = 'full'): MotionValues {
    if (this.still) return NO_MOTION;
    let person = this.people.get(sid);
    if (!person) {
      person = new PersonMotion();
      this.people.set(sid, person);
    }
    return person.step(dt, input, detail);
  }

  /** What was last worked out for someone; zeros for a stranger. */
  valuesFor(sid: string): MotionValues {
    return this.people.get(sid)?.values() ?? NO_MOTION;
  }

  /** Forget everyone who has left. */
  keep(present: ReadonlySet<string>): void {
    for (const sid of this.people.keys()) if (!present.has(sid)) this.people.delete(sid);
  }
}

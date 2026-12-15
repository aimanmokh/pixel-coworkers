import type { Act } from '../../src/core/director';
import type { Dir } from '../../src/core/office';
import type { AnimeState } from '../../src/web/anime/types';
import { animeLookFor } from '../../src/web/anime-life/engine';
import { AnimeLife, type BossFigure } from '../../src/web/anime-life/office-life';
import type { AnimePerson } from '../../src/web/anime-life/person-life';
import type { Bubble } from '../../src/web/character-types';
import { lookFor, type Look } from '../../src/web/people/look';
import type { Arms, Pose } from '../../src/web/person';

/** A coworker as the anime life sees one, with every knob open to a test. */
export class OfficePerson implements AnimePerson {
  x = 0;
  y = 0;
  dir: Dir = 'down';
  seated = false;
  walking = false;
  running = false;
  waiting = false;
  arms: Arms = 'down';
  doing: Act | null = null;
  given = 'Zara';
  glance: { x: number; y: number; until: number } | null = null;
  bubbleNow: Bubble | null = null;
  readonly look: Look;

  constructor(
    readonly sid: string,
    readonly parent: string | null,
    set: Partial<Pick<OfficePerson, 'x' | 'y' | 'dir' | 'seated' | 'arms'>> & { readonly act?: Act },
  ) {
    const { act, ...rest } = set;
    Object.assign(this, rest);
    this.doing = act ?? null;
    this.look = lookFor(sid, { kind: 'lead' });
  }

  get intent(): { arrivedAt: number; text: string } | null {
    return this.doing ? { arrivedAt: 0, text: '' } : null;
  }
  firstName(): string {
    return this.given;
  }
  act(): Act | null {
    return this.doing;
  }
  isWaiting(): boolean {
    return this.waiting;
  }
  isAsleep(): boolean {
    return false;
  }
  isTalking(): boolean {
    return false;
  }
  failStreak(): number {
    return 0;
  }
  bubble(): Bubble | null {
    return this.bubbleNow;
  }
  pose(): Pose {
    return { dir: this.dir, step: 0, seated: this.seated, arms: this.arms, frame: 0, headDown: false, lift: 0, blink: false, moving: this.walking, running: this.running };
  }
}

type Set = ConstructorParameters<typeof OfficePerson>[2];
export const lead = (sid: string, set: Set): OfficePerson => new OfficePerson(sid, null, set);
export const hire = (sid: string, set: Set): OfficePerson => new OfficePerson(sid, 'lead', set);

const FRAME = 1000 / 60;

export interface TestOffice {
  readonly life: AnimeLife;
  now: number;
  /** The wind everywhere; 0 to begin with. */
  wind: number;
  /** Run for `ms`; the states of the first person, one per frame. */
  run(people: readonly OfficePerson[], ms: number, boss?: { x: number; y: number; moving?: boolean }): AnimeState[];
  state(p: OfficePerson): AnimeState;
}

export function office(reduced = false): TestOffice {
  const life = new AnimeLife(animeLookFor, undefined, () => reduced);
  const o: TestOffice = {
    life,
    now: 1000,
    wind: 0,
    run(people, ms, boss) {
      const seen: AnimeState[] = [];
      const at: BossFigure | null = boss ? { x: boss.x, y: boss.y, moving: boss.moving ?? false } : null;
      for (const end = o.now + ms; o.now < end - 0.01; ) {
        o.now += FRAME;
        life.frame({ now: o.now, people: people.map((c) => ({ c, pose: c.pose() })), boss: at, petAt: -Infinity, roomOf: () => 'studio', windOf: () => o.wind });
        const states = people.map((c) => life.stateOf(c, c.pose(), o.now));
        if (states[0]) seen.push({ ...states[0] });
      }
      return seen;
    },
    state: (p) => life.stateOf(p, p.pose(), o.now),
  };
  return o;
}

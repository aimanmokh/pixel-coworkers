import { hash } from '../people/look';

/**
 * Who looks up when the boss walks past or somebody arrives. Calm by design: only people close by
 * in the same room, a few at a time, each after a delay of their own, then not again for a while;
 * people at work often do not look up at all.
 */

export interface NoticeRules {
  readonly reach: number;
  /** At most this many look at once. */
  readonly most: number;
  readonly coolMs: number;
  readonly delayMs: readonly [number, number];
  readonly holdMs: readonly [number, number];
  /** Share of the times someone at work looks up. */
  readonly busyShare: number;
}

export interface Place {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly room: string | null;
}
export interface Onlooker extends Place {
  readonly busy: boolean;
}

interface Look {
  readonly source: string;
  readonly from: number;
  readonly until: number;
}

const between = ([lo, hi]: readonly [number, number], roll: number): number => lo + (roll % 997) / 997 * (hi - lo);

export class Noticer {
  private readonly looks = new Map<string, Look>();
  private readonly cool = new Map<string, number>();
  private readonly at = new Map<string, Place>();
  private now = 0;

  constructor(private readonly rules: NoticeRules) {}

  update(now: number, sources: readonly Place[], people: readonly Onlooker[]): void {
    this.now = now;
    for (const s of sources) this.at.set(s.id, s);
    for (const [id, l] of this.looks) if (now >= l.until) this.looks.delete(id);
    if (sources.length === 0) return;
    for (const p of people) {
      if (this.looks.size >= this.rules.most) return;
      if (this.looks.has(p.id) || now < (this.cool.get(p.id) ?? -Infinity)) continue;
      const s = sources.find((q) => this.near(p, q));
      if (s) this.consider(p, s, now);
    }
  }

  /** Where someone looks right now because of what they noticed. */
  targetOf(id: string): Place | null {
    const l = this.looks.get(id);
    return l && this.now >= l.from ? (this.at.get(l.source) ?? null) : null;
  }

  forget(id: string): void {
    this.looks.delete(id);
    this.cool.delete(id);
    this.at.delete(id);
  }

  private near(p: Onlooker, s: Place): boolean {
    return p.id !== s.id && p.room === s.room && Math.hypot(p.x - s.x, p.y - s.y) <= this.rules.reach;
  }

  private consider(p: Onlooker, s: Place, now: number): void {
    const roll = hash(`${p.id}:${s.id}:${Math.floor(now / 1000)}`);
    this.cool.set(p.id, now + this.rules.coolMs * (1 + (roll % 60) / 100));
    if (p.busy && (roll >>> 8) % 100 >= this.rules.busyShare * 100) return;
    const from = now + between(this.rules.delayMs, roll >>> 4);
    this.looks.set(p.id, { source: s.id, from, until: from + between(this.rules.holdMs, roll >>> 12) });
  }
}

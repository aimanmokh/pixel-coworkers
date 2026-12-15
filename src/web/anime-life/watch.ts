import { TILE } from '../../core/office';
import { wrapDeg, worldAngle } from './heading';

/**
 * Whom a person's head turns to among the people around them, seated, standing or walking: whoever
 * is speaking (from one to the other when several talk), the boss, a raised hand, or whoever goes
 * by. Only the head follows, so nobody leaves what they do. Each look lasts a moment at least, and
 * everyone looks up in their own time.
 */

/** Why someone is worth a look. */
export type Reason = 'speaking' | 'boss' | 'waiting' | 'near';
const RANK: Readonly<Record<Reason, number>> = { speaking: 3, boss: 2, waiting: 1, near: 0 };

export interface Seen {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly room: string | null;
  readonly reason: Reason;
}

interface Rule {
  readonly reach: number;
  /** A look lasts at most this long, and the same person gets none for a while after. */
  readonly most: number;
  readonly again: number;
}
export type Rules = Readonly<Record<Reason, Rule | null>>;

/** The boss takes an interest in everybody. */
export const BOSS_EYES: Rules = {
  speaking: { reach: 5 * TILE, most: 3500, again: 0 },
  boss: null,
  waiting: { reach: 4 * TILE, most: 3000, again: 1500 },
  near: { reach: 2.4 * TILE, most: 2400, again: 5000 },
};
/** Walking, standing about or on a break. */
export const FREE_EYES: Rules = {
  speaking: { reach: 4 * TILE, most: 3500, again: 800 },
  boss: { reach: 4 * TILE, most: 5000, again: 1200 },
  waiting: null,
  near: { reach: 2.2 * TILE, most: 1500, again: 6000 },
};
/** At work: up for the boss and for someone talking right beside them, then back to it. */
export const BUSY_EYES: Rules = {
  speaking: { reach: 2.5 * TILE, most: 1600, again: 7000 },
  boss: { reach: 3.2 * TILE, most: 2000, again: 5000 },
  waiting: null,
  near: null,
};

/** Further round than this is out of sight. */
const SIGHT_DEG = 110;
/** A look lasts at least this long, so a head never darts about. */
const LEAST_MS = 900;
/** Someone walking off is followed this much further than they were noticed. */
const LEAVE = 1.25;

interface Eyes {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly room: string | null;
  /** The way the body faces. */
  readonly facing: number;
}

export class Watch {
  private target: { readonly id: string; readonly reason: Reason; readonly since: number } | null = null;
  private lookFrom = -Infinity;
  private readonly seenAt = new Map<string, number>();

  /** `delayMs`: how long this person takes to look up. */
  constructor(private readonly delayMs: number) {}

  look(now: number, me: Eyes, rules: Rules, people: readonly Seen[]): Seen | null {
    const at = this.target;
    const current = at ? people.find((p) => p.id === at.id && inSight(me, p)) : undefined;
    if (at && current && now - at.since < LEAST_MS) return current;
    if (at && current && this.holds(now, me, current, rules, this.best(now, me, rules, people))) return current;
    if (at) {
      this.seenAt.set(at.id, now);
      this.target = null;
    }
    const next = this.best(now, me, rules, people);
    if (!next) {
      this.lookFrom = -Infinity;
      return null;
    }
    if (at === null && this.lookFrom === -Infinity) this.lookFrom = now + this.delayMs;
    if (at === null && now < this.lookFrom) return null;
    this.lookFrom = -Infinity;
    this.target = { id: next.id, reason: next.reason, since: now };
    return next;
  }

  forget(id: string): void {
    this.seenAt.delete(id);
  }

  /** Still worth looking at, and nobody more pressing. */
  private holds(now: number, me: Eyes, current: Seen, rules: Rules, best: Seen | null): boolean {
    const rule = rules[current.reason];
    const since = this.target?.since ?? now;
    if (!rule || now - since >= rule.most || away(me, current) > rule.reach * LEAVE) return false;
    return best === null || RANK[best.reason] <= RANK[current.reason];
  }

  /** The most pressing, then whoever was looked at longest ago, then the nearest. */
  private best(now: number, me: Eyes, rules: Rules, people: readonly Seen[]): Seen | null {
    let best: Seen | null = null;
    for (const p of people) {
      const rule = rules[p.reason];
      if (!rule || p.id === me.id || away(me, p) > rule.reach || !inSight(me, p)) continue;
      if (p.id !== this.target?.id && now - this.last(p.id) < rule.again) continue;
      if (best === null || this.before(me, p, best)) best = p;
    }
    return best;
  }

  private before(me: Eyes, a: Seen, b: Seen): boolean {
    const rank = RANK[a.reason] - RANK[b.reason];
    if (rank !== 0) return rank > 0;
    const last = this.last(a.id) - this.last(b.id);
    return Number.isNaN(last) || last === 0 ? away(me, a) < away(me, b) : last < 0;
  }

  private last(id: string): number {
    return this.seenAt.get(id) ?? -Infinity;
  }
}

const away = (a: { readonly x: number; readonly y: number }, b: { readonly x: number; readonly y: number }): number => Math.hypot(a.x - b.x, a.y - b.y);

function inSight(me: Eyes, p: Seen): boolean {
  const dx = p.x - me.x;
  const dy = p.y - me.y;
  return p.room === me.room && Math.hypot(dx, dy) >= 2 && Math.abs(wrapDeg(worldAngle(dx, dy) - me.facing)) <= SIGHT_DEG;
}

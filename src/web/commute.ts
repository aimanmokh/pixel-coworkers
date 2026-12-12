import type { Dir } from '../core/office';

/**
 * Hires come and go by bus (docs/LIVING-OFFICE.md). A batch of new hires rides in, steps off a few
 * at a time when the doors open and walks up the forecourt to the revolving door; a hire who is
 * done walks out to the shelter and waits there (so the shelter shows who has finished), and the
 * next bus takes everyone waiting. If nobody calls a bus for a while, the stop calls one.
 *
 * The street side is behind `BusStop`, so the vehicle code (traffic.ts today, the street's own bus
 * API later) plugs in without this file changing. Points are in tile coordinates (x, y of the
 * floor plan, extended past the front wall onto the forecourt and pavement), tile centres at .5.
 */

export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface BusStop {
  /** A bus is standing at the stop with its doors open. */
  doorsOpen(now: number): boolean;
  /** Ask for a bus to the stop; a no-op while one is already on its way or standing there. */
  call(): void;
  /** Where people step off the bus (its front door). */
  readonly door: Point;
  /** Kerb points by each of the bus's doors: people board through the nearest. */
  readonly doors: readonly Point[];
  /** Where people wait for the bus, best first: under the shelter, then along the pavement. */
  readonly queue: readonly Point[];
  /** The route between the bus door and the office door, bus end first. */
  readonly route: readonly Point[];
}

/** A walk off the office grid. The person follows `pts`, then turns to `face` and sets `done`. */
export interface StreetWalk {
  /** Where the walk starts, if not where the person stands (stepping off the bus). */
  from?: Point;
  readonly pts: readonly Point[];
  readonly face: Dir;
  done: boolean;
}

/** What the commute needs from a person (Character implements it). */
export interface Rider {
  readonly sid: string;
  hiddenUntil: number;
  street: StreetWalk | null;
  /** Back on the office grid, just inside the street door. */
  enterBuilding(now: number): void;
}

/** If nobody is picked up for this long, the stop calls a bus. */
export const CALL_AFTER_MS = 20_000;
/** People step off this far apart, squeezed to fit the bus's stop, but never closer than a stride. */
const STEP_OFF_GAP_MS = 400;
const STEP_OFF_WITHIN_MS = 2_400;
const STEP_OFF_MIN_GAP_MS = 250;
/** How often a waiting stop asks for a bus again (the request is ignored while one is coming). */
const RECALL_EVERY_MS = 5_000;
/** Those waiting step aboard one at a time, this far apart, so nobody bunches at the door. */
export const BOARD_GAP_MS = 500;

type Out = { readonly r: Rider; state: 'walking' | 'waiting' | 'boarding'; readonly spot: number; since: number };

export class Commute {
  private readonly riding: Rider[] = [];
  private readonly walkingIn: Rider[] = [];
  private readonly out = new Map<string, Out>();
  private waitingSince: number | null = null;
  private lastCall = -Infinity;
  private nextBoardAt = 0;

  constructor(private readonly stop: BusStop) {}

  /** A new hire rides in: hidden until the bus is here. */
  arrive(r: Rider, now: number): void {
    r.hiddenUntil = Infinity;
    this.riding.push(r);
    this.callBus(now);
  }

  /** A finished hire walks out to the stop and waits there. */
  depart(r: Rider, now: number): void {
    const taken = new Set([...this.out.values()].map((o) => o.spot));
    const index = this.stop.queue.findIndex((_, i) => !taken.has(i));
    const to = this.stop.queue[index] ?? overflowSpot(this.stop, taken.size);
    r.street = { pts: [...[...this.stop.route].reverse(), { x: to.x, y: this.stop.route[0]!.y }, to], face: 'down', done: false };
    this.out.set(r.sid, { r, state: 'walking', spot: index >= 0 ? index : taken.size, since: now });
    this.waitingSince ??= now;
  }

  /** Is this person on their way home (the office should not count them as leaving yet)? */
  has(sid: string): boolean {
    return this.out.has(sid);
  }

  /** Helpers stepping aboard right now (the bus holds its doors for them). */
  boarding(): number {
    return [...this.out.values()].filter((o) => o.state === 'boarding').length;
  }

  /** Who is waiting at the stop right now. */
  waiting(): string[] {
    return [...this.out.values()].filter((o) => o.state === 'waiting').map((o) => o.r.sid);
  }

  /** Advance everyone; returns the ids of those who got on the bus (gone for good). */
  update(now: number): string[] {
    if (this.stop.doorsOpen(now)) this.doorsOpen(now);
    for (let i = this.walkingIn.length - 1; i >= 0; i--) {
      const r = this.walkingIn[i]!;
      if (r.street?.done) {
        r.street = null;
        r.enterBuilding(now);
        this.walkingIn.splice(i, 1);
      }
    }
    const boarded: string[] = [];
    for (const o of this.out.values()) {
      if (!o.r.street?.done) continue;
      if (o.state === 'walking') {
        o.state = 'waiting';
        o.since = now;
      }
      else if (o.state === 'boarding') boarded.push(o.r.sid);
    }
    boarded.forEach((sid) => this.out.delete(sid));
    if (this.out.size === 0) this.waitingSince = null;
    if (this.waitingSince !== null && now - this.waitingSince > CALL_AFTER_MS) this.callBus(now);
    return boarded;
  }

  private doorsOpen(now: number): void {
    const n = this.riding.length;
    const gap = n > 0 ? Math.max(STEP_OFF_MIN_GAP_MS, Math.min(STEP_OFF_GAP_MS, STEP_OFF_WITHIN_MS / n)) : 0;
    this.riding.splice(0).forEach((r, i) => {
      r.hiddenUntil = now + i * gap;
      r.street = { from: this.stop.door, pts: [...this.stop.route], face: 'up', done: false };
      this.walkingIn.push(r);
    });
    this.boardNext(now);
    this.waitingSince = [...this.out.values()].some((o) => o.state !== 'boarding') ? now : null;
  }

  /** The longest waiting steps aboard through the nearest door, once the one before is a gap ahead. */
  private boardNext(now: number): void {
    if (now < this.nextBoardAt) return;
    const next = [...this.out.values()].filter((o) => o.state === 'waiting').sort((a, b) => a.since - b.since || a.spot - b.spot)[0];
    if (!next) return;
    const at = this.stop.queue[next.spot] ?? this.stop.door;
    const door = [...this.stop.doors].sort((a, b) => Math.abs(a.x - at.x) - Math.abs(b.x - at.x))[0] ?? this.stop.door;
    next.state = 'boarding';
    next.r.street = { pts: [door], face: 'down', done: false };
    this.nextBoardAt = now + BOARD_GAP_MS;
  }

  private callBus(now: number): void {
    if (now - this.lastCall < RECALL_EVERY_MS) return;
    this.lastCall = now;
    this.stop.call();
  }
}

/** Past the last waiting spot: further along the same line, a stride apart. */
function overflowSpot(stop: BusStop, n: number): Point {
  const [a, b] = [stop.queue.at(-2) ?? stop.door, stop.queue.at(-1) ?? stop.door];
  const k = n - stop.queue.length + 1;
  return { x: b.x + (b.x - a.x) * k, y: b.y + (b.y - a.y) * k };
}

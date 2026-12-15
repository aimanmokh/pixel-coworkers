import { onPlanApplied } from '../../core/building';
import { PERSON_GAP, slide } from '../boss-motion';
import { ARCHETYPES } from './archetypes';
import { FRONT_OF_BENCH, type BusQueue, type BusSpot } from './bus-queue';
import { lookingWay, readyToCross } from './crossing';
import { CROSS_X, KERB_WAIT_Y, SHELTER_FRONT_Y, SHELTER_ZONE, band, laneY, offScene } from './pavement';
import { steer, type Body, type Walker } from './steer';
import type { Archetype, Errand, Facing, Heading, Icon, Mode, Prop, Side, Stop, StreetView } from './types';

/**
 * One passer-by: where they are, what they are doing and the small state machine that moves them
 * along the pavement, to the kerb and over the zebra, into the bus queue and onto the bus, under
 * the shelter out of the rain, or into a short stop (a glance at the office, a call, a photo).
 * Off the pavement they follow short paths of waypoints, always into the shelter from its open
 * front, never through its panels.
 */

const LATERAL = 0.9;
const ARRIVE = 0.04;
const FADE_MS = 600;
const BOARD_FADE_MS = 450;
/** Waiting this long with nowhere to go, a walker edges past at the far side. */
const STUCK_MS = 2500;
/** Everything here measured from the street or the building, worked out again whenever the office is (onPlanApplied). */
function derive() {
  /** The shelter's open front (the back of the pavement), where people step in and out. */
  const FRONT_Y = SHELTER_FRONT_Y;
  /** Where the walk toward the bus stop begins: a few metres before the shelter, either way. */
  const BUS_TRIGGER: Readonly<Record<Heading, number>> = { 1: SHELTER_ZONE.from - 1, [-1]: SHELTER_ZONE.to + 1 } as Record<Heading, number>;
  return { FRONT_Y, BUS_TRIGGER };
}

let { FRONT_Y, BUS_TRIGGER } = derive();
onPlanApplied(() => ({ FRONT_Y, BUS_TRIGGER } = derive()));

export interface Tick {
  readonly dt: number;
  readonly now: number;
  readonly street: StreetView;
  readonly bodies: readonly Body[];
  /** The boss on foot outside, also one of `bodies`: nobody ever walks through the boss. */
  readonly boss?: Body | null;
  readonly queue: BusQueue;
  /** Stretches of the near kerb with a vehicle stopped at it (x ranges): walkers keep off that edge. */
  readonly kerbBlocked: readonly (readonly [number, number])[];
  /** Places taken or being walked to at the crossing's kerbs (one person each); a new pick is added. */
  readonly kerbTaken: Point[];
}

export interface Init {
  readonly id: string;
  readonly archetype: Archetype;
  readonly side: Side;
  readonly heading: Heading;
  readonly x: number;
  readonly want: number;
  readonly prop: Prop | null;
  readonly umbrella: string | null;
  readonly bundled: boolean;
  readonly errand: Errand;
  readonly stops: readonly Stop[];
  readonly jitter: number;
  readonly patienceMs: number;
  readonly born: number;
}

type Point = readonly [number, number];

export class Civilian {
  readonly id: string;
  readonly archetype: Archetype;
  side: Side;
  heading: Heading;
  x: number;
  y: number;
  vx = 0;
  /** Took a step this tick (for the walk cycle). */
  moving = false;
  readonly want: number;
  prop: Prop | null;
  readonly umbrella: string | null;
  readonly bundled: boolean;
  errand: Errand;
  readonly stops: Stop[];
  mode: Mode = 'walk';
  /** The stop under way (mode 'stop'). */
  stop: Stop | null = null;
  /** Time in the current mode, ms. */
  t = 0;
  /** Tiles walked, for the stride. */
  walked = 0;
  readonly born: number;
  alpha = 0;
  icon: { kind: Icon; until: number } | null = null;
  /** Who they are chatting with or waving at. */
  partner: { id: string; x: number } | null = null;
  private path: Point[] = [];
  private then: (k: Tick) => void = () => undefined;
  private crossed = false;
  private busSpot: BusSpot | null = null;
  private readonly jitter: number;
  private readonly patienceMs: number;
  private boardStart = 0;
  /** Time spent unable to move on while walking. */
  private blockedMs = 0;

  constructor(i: Init) {
    this.id = i.id;
    this.archetype = i.archetype;
    this.side = i.side;
    this.heading = i.heading;
    this.x = i.x;
    this.want = i.want;
    this.prop = i.prop;
    this.umbrella = i.umbrella;
    this.bundled = i.bundled;
    this.errand = i.errand;
    this.stops = [...i.stops];
    this.jitter = i.jitter;
    this.patienceMs = i.patienceMs;
    this.born = i.born;
    this.y = this.lane();
  }

  get bob(): boolean {
    return ARCHETYPES[this.archetype].bob;
  }

  /** Where they are walking to or waiting at, at the crossing's kerb. */
  kerbPlace(): Point | null {
    if (this.mode === 'kerb') return [this.x, this.y];
    return this.mode === 'to-kerb' ? (this.path.at(-1) ?? null) : null;
  }

  /** Free to be drawn into a chat, a wave or a look up at the office. */
  get free(): boolean {
    return this.mode === 'walk' && this.partner === null;
  }

  get seated(): boolean {
    return this.mode === 'wait-bus' && this.busSpot?.kind === 'seat';
  }

  asWalker(): Walker {
    return { id: this.id, x: this.x, y: this.y, vx: this.vx, side: this.side, heading: this.heading, want: this.want };
  }

  /** Already waiting at the stop when the street comes into view. */
  waitAt(spot: BusSpot): void {
    this.busSpot = spot;
    this.x = spot.x;
    this.y = spot.y;
    this.mode = 'wait-bus';
    this.errand = { kind: 'bus' };
  }

  /** Start a stop right here (a chat, a wave, looking up at the building). */
  interrupt(stop: Stop, partner: { id: string; x: number } | null = null): void {
    this.mode = 'stop';
    this.stop = stop;
    this.t = 0;
    this.vx = 0;
    this.partner = partner;
  }

  showIcon(kind: Icon, now: number, ms: number): void {
    this.icon = { kind, until: now + ms };
  }

  update(k: Tick): void {
    this.t += k.dt;
    this.moving = false;
    if (this.icon && k.now > this.icon.until) this.icon = null;
    if (this.mode !== 'board') this.alpha = Math.min(1, (k.now - this.born) / FADE_MS);
    if (this.mode === 'walk') return this.walk(k);
    if (this.mode === 'stop') return this.stopped(k);
    if (this.mode === 'kerb') return this.atKerb(k);
    if (this.mode === 'wait-bus') return this.waitBus(k);
    if (this.mode === 'board') return this.board(k);
    if (this.mode === 'huddle') return this.huddle(k);
    if (this.mode !== 'gone') this.follow(k);
  }

  /** Which way they face. */
  facing(): Facing {
    if (this.partner) return this.partner.x > this.x ? 'right' : 'left';
    if (this.mode === 'kerb') return lookingWay(this.t);
    if (this.path.length > 0) return this.pathFacing();
    if (this.mode === 'wait-bus') return this.seated ? 'down' : 'left';
    if (this.mode === 'huddle' || this.mode === 'board') return 'down';
    return this.heading === 1 ? 'right' : 'left';
  }

  private pathFacing(): Facing {
    const [tx, ty] = this.path[0]!;
    const dx = tx - this.x;
    const dy = ty - this.y;
    if (Math.abs(dy) > Math.abs(dx)) return dy > 0 ? 'down' : 'up';
    return dx > 0 ? 'right' : 'left';
  }

  private lane(): number {
    const { min, max } = band(this.side, this.x);
    return Math.min(max, Math.max(min, laneY(this.side, this.heading, this.x) + this.jitter));
  }

  private preferredY(k: Tick): number {
    const next = this.stops[0];
    if (next && next.at !== null && (next.at - this.x) * this.heading < 1.5) return next.y ?? band(this.side, this.x).min;
    const lane = this.lane();
    const blocked = this.side === 'near' && k.kerbBlocked.some(([a, b]) => this.x > a - 0.8 && this.x < b + 0.8);
    return blocked ? Math.min(lane, band('near', this.x).min + 0.5) : lane;
  }

  /** Walk a path of waypoints, then carry on with `then`. */
  private walkPath(mode: Mode, path: readonly Point[], then: (k: Tick) => void): void {
    this.mode = mode;
    this.path = [...path];
    this.then = then;
    this.t = 0;
  }

  private follow(k: Tick): void {
    const next = this.path[0];
    if (!next) {
      this.vx = 0;
      const then = this.then;
      this.then = () => undefined;
      this.t = 0;
      return then(k);
    }
    const speed = this.mode === 'cross' ? this.want * 1.1 : Math.min(this.want, 1.2);
    const [tx, ty] = next;
    const d = Math.hypot(tx - this.x, ty - this.y);
    const step = speed * (k.dt / 1000);
    const f = d <= ARRIVE ? 1 : Math.min(1, step / d);
    // On the zebra nobody stops: they keep walking to the far kerb, and only wait there to step up.
    const onStripes = this.mode === 'cross' && this.path.length > 1;
    if (!onStripes && this.giveWay(k, this.x + (tx - this.x) * f, this.y + (ty - this.y) * f)) return;
    const to = this.roundBoss(k, { x: (tx - this.x) * f, y: (ty - this.y) * f });
    this.vx = (to.x - this.x) / Math.max(1e-6, k.dt / 1000);
    this.x = to.x;
    this.y = to.y;
    this.walked += Math.min(step, d);
    this.moving = d > ARRIVE;
    const reached = Math.hypot(tx - to.x, ty - to.y) < 1e-6;
    if (reached || (k.boss && Math.hypot(tx - k.boss.x, ty - k.boss.y) < PERSON_GAP && d < PERSON_GAP * 2)) this.path.shift();
  }

  /** One step along a path, round the boss if they are in the way. */
  private roundBoss(k: Tick, delta: { x: number; y: number }): { readonly x: number; readonly y: number } {
    if (!k.boss) return { x: this.x + delta.x, y: this.y + delta.y };
    return slide(this, delta, 0, () => false, [k.boss]);
  }

  /** Whether stepping sideways to y keeps clear of anyone right beside us. */
  private roomAt(bodies: readonly Body[], x: number, y: number): boolean {
    // Never a sideways step that ends within half a metre of anyone and closer than before (a stopper drifting into a walker's line).
    const near = (b: Body, yy: number): number => Math.hypot(b.x - x, b.y - yy);
    return !bodies.some((b) => b.id !== this.id && ((Math.abs(b.x - x) < 0.4 && Math.abs(b.y - y) < 0.3) || near(b, y) < 0.5) && Math.abs(b.y - y) < Math.abs(b.y - this.y));
  }

  /** Off the pavement lanes, wait for anyone about to be walked into (but not forever). */
  private giveWay(k: Tick, nx: number, ny: number): boolean {
    const close = (b: Body, x: number, y: number): number => Math.hypot(b.x - x, (b.y - y) * 1.5);
    const inWay = k.bodies.some((b) => b.id !== this.id && close(b, nx, ny) < 0.45 && close(b, nx, ny) < close(b, this.x, this.y));
    this.blockedMs = inWay ? this.blockedMs + k.dt : 0;
    if (!inWay || this.blockedMs > STUCK_MS) return false;
    this.vx = 0;
    return true;
  }

  private walk(k: Tick): void {
    if (this.arrivedAtErrand(k)) return;
    const next = this.stops[0];
    if (next && next.at !== null && (next.at - this.x) * this.heading <= 0) {
      this.stops.shift();
      this.interrupt(next);
      return;
    }
    const s = steer(this.asWalker(), k.bodies, this.preferredY(k), this.blockedMs > STUCK_MS);
    const speed = s.speed;
    this.blockedMs = speed < 0.05 ? this.blockedMs + k.dt : Math.max(0, this.blockedMs - k.dt * 0.5);
    if (this.blockedMs > STUCK_MS + 2500) this.blockedMs = 0;
    this.vx = speed * this.heading;
    this.moving = speed > 0.02;
    this.x += this.vx * (k.dt / 1000);
    this.walked += speed * (k.dt / 1000);
    const y = approach(this.y, s.y, LATERAL * (k.dt / 1000));
    if (this.roomAt(k.bodies, this.x, y)) this.y = y;
    if (offScene(this.x, this.heading)) this.mode = 'gone';
  }

  /** Reached the zebra, the bus stop or the shelter: switch to that errand. */
  private arrivedAtErrand(k: Tick): boolean {
    const e = this.errand;
    const reached = (x: number): boolean => (x - this.x) * this.heading <= 0;
    if (e.kind === 'cross' && !this.crossed) {
      const cx = this.side === 'near' ? CROSS_X.out : CROSS_X.back;
      if (!reached(cx)) return false;
      const spot = kerbSpot(this.side, cx, k.kerbTaken);
      k.kerbTaken.push(spot);
      this.walkPath('to-kerb', [spot], () => void (this.mode = 'kerb'));
      return true;
    }
    if (e.kind === 'bus' && this.side === 'near') return this.towardBus(k, reached);
    if (e.kind === 'shelter' && this.side === 'near') {
      const spot = huddleSpot(k.bodies);
      if (spot === null) return void (this.errand = { kind: 'pass' }), false;
      if (!reached(spot[0])) return false;
      this.walkPath('to-shelter', [[spot[0], FRONT_Y], spot], () => void (this.mode = 'huddle'));
      return true;
    }
    return false;
  }

  private towardBus(k: Tick, reached: (x: number) => boolean): boolean {
    if (!this.busSpot) {
      if (!reached(BUS_TRIGGER[this.heading])) return false;
      this.busSpot = k.queue.join(this.id);
      if (!this.busSpot) this.errand = { kind: 'pass' };
      return false;
    }
    const spot = this.busSpot;
    if (!reached(spot.x - 0.6 * this.heading)) return false;
    this.walkPath('to-shelter', pathTo(spot, this.y), () => void (this.mode = 'wait-bus'));
    return true;
  }

  private atKerb(k: Tick): void {
    if (!readyToCross(this.t, k.street.vehicles)) return;
    const far = this.side === 'near';
    const y = far ? band('far', this.x).min + 0.15 : band('near', this.x).max - 0.1;
    // Over the road to the other kerb, then a step up onto the pavement once nobody is walking past.
    const kerb = KERB_WAIT_Y[far ? 'far' : 'near'];
    this.walkPath('cross', [[this.x, kerb], [this.x, y]], () => {
      this.side = far ? 'far' : 'near';
      this.crossed = true;
      // Stops were planned for the pavement they left.
      this.stops.length = 0;
      this.mode = 'walk';
    });
  }

  private waitBus(k: Tick): void {
    if (k.queue.isBoarding(this.id)) return this.startBoarding(k);
    const spot = k.queue.spotOf(this.id);
    if (spot && Math.hypot(spot.x - this.x, spot.y - this.y) > ARRIVE) {
      this.busSpot = spot;
      this.walkPath('to-shelter', [[spot.x, spot.y]], () => void (this.mode = 'wait-bus'));
      return;
    }
    if (this.t > this.patienceMs) this.leaveShelter(k, true);
  }

  /** Step out of the shelter by its open front and walk on. */
  private leaveShelter(k: Tick, gaveUp: boolean): void {
    k.queue.leave(this.id);
    this.busSpot = null;
    this.errand = { kind: 'pass' };
    if (gaveUp) this.showIcon('dots', k.now, 1400);
    const out: Point[] = this.y < FRONT_Y ? [[this.x, FRONT_Y]] : [];
    this.walkPath('to-shelter', out, () => void (this.mode = 'walk'));
  }

  private startBoarding(k: Tick): void {
    const doors = k.street.bus?.doors ?? [];
    const door = [...doors].sort((a, b) => Math.abs(a[0] - this.x) - Math.abs(b[0] - this.x))[0] ?? [this.x, FRONT_Y + 1];
    this.boardStart = 0;
    this.walkPath('board', [[this.x, Math.max(this.y, FRONT_Y)], door], (at) => {
      this.mode = 'board';
      this.boardStart = Math.max(1, at.now);
    });
  }

  private board(k: Tick): void {
    if (this.boardStart === 0) {
      if (!k.queue.isBoarding(this.id)) return this.backToSpot(k);
      return this.follow(k);
    }
    this.alpha = Math.max(0, 1 - (k.now - this.boardStart) / BOARD_FADE_MS);
    if (this.alpha > 0) return;
    k.queue.leave(this.id);
    this.mode = 'gone';
  }

  /** The doors closed before they got on: back to their place. */
  private backToSpot(k: Tick): void {
    const spot = k.queue.spotOf(this.id);
    if (!spot) return this.leaveShelter(k, true);
    this.busSpot = spot;
    this.walkPath('to-shelter', pathTo(spot, this.y), () => void (this.mode = 'wait-bus'));
  }

  private huddle(k: Tick): void {
    const ms = this.errand.kind === 'shelter' ? this.errand.ms : 0;
    if (this.t >= ms) this.leaveShelter(k, false);
  }

  private stopped(k: Tick): void {
    const s = this.stop;
    if (!s) return void (this.mode = 'walk');
    if (s.y !== undefined && s.y !== null) {
      const y = approach(this.y, s.y, LATERAL * (k.dt / 1000));
      if (this.roomAt(k.bodies, this.x, y)) this.y = y;
    }
    if (s.kind === 'bin' && this.t > s.ms * 0.6) this.prop = null;
    if (this.t < s.ms) return;
    this.stop = null;
    this.partner = null;
    this.mode = 'walk';
    this.t = 0;
  }
}

/** Into the shelter or onto its pad across its open front; onto the pavement line by stepping straight across. */
function pathTo(spot: BusSpot, fromY: number): Point[] {
  return spot.y < FRONT_Y ? [[spot.x, FRONT_Y], [spot.x, spot.y]] : [[spot.x, fromY], [spot.x, spot.y]];
}

/** Under the roof, in front of the bench (the bus queue leaves these free). */
const HUDDLE: readonly Point[] = FRONT_OF_BENCH;
/** Nobody huddles closer than this to anyone already there. */
const HUDDLE_GAP = 0.6;

/** A free place to stand under the shelter roof out of the rain, if any. */
function huddleSpot(bodies: readonly Body[]): Point | null {
  return HUDDLE.find(([x, y]) => !bodies.some((b) => Math.hypot(b.x - x, b.y - y) < HUDDLE_GAP)) ?? null;
}

/** Waiting places at the kerb: the edge first, then a step back onto the pavement each. */
const KERB_STEP_BACK = 0.65;
const KERB_PLACES = 3;

/** The first free place to wait to cross at x, a stride from anyone else waiting there. */
function kerbSpot(side: Side, x: number, taken: readonly Point[]): Point {
  const back = side === 'near' ? -KERB_STEP_BACK : KERB_STEP_BACK;
  const places: Point[] = Array.from({ length: KERB_PLACES }, (_, i) => [x, KERB_WAIT_Y[side] + i * back]);
  return places.find(([px, py]) => !taken.some(([tx, ty]) => Math.hypot(tx - px, ty - py) < KERB_STEP_BACK - 0.05)) ?? places.at(-1)!;
}

function approach(v: number, to: number, step: number): number {
  return Math.abs(to - v) <= step ? to : v + Math.sign(to - v) * step;
}

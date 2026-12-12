import { Director, type Act, type FlashKind, type Intent } from '../core/director';
import { DOOR, GRID, SLOTS } from '../core/building';
import { BREAK_SPOTS, TILE, type BreakSpot, type Dir, type Slot, type SlotStation } from '../core/office';
import { findPath, type Tile } from '../core/path';
import type { Reservations } from '../core/reservations';
import type { Crowd } from '../core/crowd';
import { blinking, faceFor, type Face, type ReactionFace } from '../core/mood';
import type { AgentEvent } from '../core/types';
import { hashString, type Arms, type Palette, type Pose } from './person';
import { lookFor, paletteOf, type Look } from './people/look';
import type { Activity } from './people/poses';

/** One coworker: a Director deciding what to do, plus a body that walks there and does it. */

const WALK_TILES_PER_SEC = 4.4;
/** A worker's habits, fixed for the whole session (derived from its id, so the same every time). */
interface Traits {
  readonly coffeeAfterMs: number;
  readonly coffeeCooldownMs: number;
  readonly sleepAfterMs: number;
  readonly pace: number;
}

function traitsFor(sid: string): Traits {
  const h = hashString(`${sid}:traits`);
  return {
    coffeeAfterMs: 12_000 + (h % 29) * 1000,
    coffeeCooldownMs: 180_000 + ((h >>> 5) % 181) * 1000,
    sleepAfterMs: 120_000 + ((h >>> 11) % 121) * 1000,
    pace: 0.92 + ((h >>> 17) % 17) / 100,
  };
}

const FIRST_NAMES: readonly string[] = [
  'Aisyah', 'Danial', 'Mei Ling', 'Arjun', 'Farah', 'Hakim', 'Siti', 'Kumar', 'Nadia', 'Wei Jie',
  'Amir', 'Priya', 'Zara', 'Haris', 'Lina', 'Rizal', 'Sofia', 'Iqbal', 'Hana', 'Jason',
  'Alya', 'Faiz', 'Kavitha', 'Irfan', 'Yuki', 'Omar', 'Dina', 'Ravi', 'Sara', 'Adam',
];

/** The name a session would like; the office picks the next free one if it is taken. */
export function preferredName(sid: string): string {
  return FIRST_NAMES[hashString(`${sid}:name`) % FIRST_NAMES.length]!;
}

/** First free name, starting from the session's preferred one. */
export function uniqueName(sid: string, taken: ReadonlySet<string>): string {
  const start = hashString(`${sid}:name`) % FIRST_NAMES.length;
  for (let i = 0; i < FIRST_NAMES.length; i++) {
    const name = FIRST_NAMES[(start + i) % FIRST_NAMES.length]!;
    if (!taken.has(name)) return name;
  }
  for (let n = 2; ; n++) {
    const name = `${FIRST_NAMES[start]!} ${n}`;
    if (!taken.has(name)) return name;
  }
}

/** Thoughts shorter than this stay invisible, or the office would flicker. */
const THINK_VISIBLE_AFTER_MS = 3_000;
const THINK_TIMER_AFTER_MS = 15_000;
const COFFEE_STAY_MS = 9_000;
const LEAVE_AFTER_MS = 30 * 60_000;

export interface Effect {
  readonly kind: FlashKind | 'puff' | 'sweat' | 'startle' | 'confetti';
  readonly x: number;
  readonly y: number;
  readonly born: number;
}

export interface Bubble {
  readonly kind: 'speak' | 'note' | 'think' | 'thought' | 'ask' | 'zzz' | 'tag' | 'reply';
  readonly text: string;
  readonly title?: string;
  /** When set, the text is typed out from this moment over `typeMs`. */
  readonly since?: number;
  readonly typeMs?: number;
}

/** Typing speed for bubbles: ~35 chars/s, faster for long text so it finishes in time to read. */
export function typingMs(text: string, holdMs: number): number {
  return Math.min(text.length * 28, Math.max(700, holdMs * 0.55));
}

/** What a character needs from the rest of the office while it updates. */
export interface SimContext {
  readonly res: Reservations;
  readonly live: boolean;
  locate(idOrName: string): Character | undefined;
  /** True if someone other than `who` stands on, or has claimed, this tile. */
  occupied(tile: Tile, who: string): boolean;
  /** Tile-by-tile bodies, so walkers never pass through each other. */
  readonly crowd: Crowd;
}

export interface Card {
  readonly kind: 'code' | 'term';
  readonly title: string;
  readonly lines: Intent['lines'];
  readonly output: readonly string[];
  readonly failed: boolean;
}

type IdlePhase = 'arrive' | 'hang' | 'return' | 'sit' | 'coffee' | 'break' | 'sleep' | 'lunch' | 'leave';

/** How long a break lasts, by where it is taken. */
const BREAK_MS: Readonly<Record<BreakSpot, number>> = { pingpong: 26_000, arcade: 18_000, snack: 32_000, terrace: 28_000 };
/** A lead takes a longer break only after sitting idle this long, and not more often than this. */
const BREAK_AFTER_MS = 40_000;
const BREAK_EVERY_MS = 4 * 60_000;
/** What hands do on a break: rally the ball, tap the buttons, eat, or just relax. */
const BREAK_ARMS: Readonly<Record<BreakSpot, (now: number) => Arms>> = {
  pingpong: (now) => (Math.floor(now / 450) % 2 === 0 ? 'raise' : 'swing'),
  arcade: () => 'type',
  snack: (now) => (Math.floor(now / 1600) % 3 === 0 ? 'cup' : 'hold'),
  terrace: (now) => (Math.floor(now / 5000) % 4 === 0 ? 'cup' : 'down'),
};

const LUNCH_AFTER_IDLE_MS = 5 * 60_000;
const LUNCH_LENGTH_MS = 45 * 60_000;
const isLunchtime = (d: Date): boolean => d.getHours() * 60 + d.getMinutes() >= 12 * 60 && d.getHours() * 60 + d.getMinutes() < 13 * 60 + 30;

const STRETCH_EVERY_MS = 25 * 60_000;

interface Reaction {
  readonly arms: Arms;
  readonly until: number;
  readonly bounce: boolean;
  readonly bow?: boolean;
  readonly face?: ReactionFace;
}

const key = (t: Tile): string => `${t.x},${t.y}`;
const SUBAGENT_LINGER_MS = 1_500;
const SUBAGENT_GIVE_UP_MS = 90_000;
const NEIGHBOURS: ReadonlyArray<readonly [number, number, Dir]> = [
  [-1, 0, 'right'],
  [1, 0, 'left'],
  [0, 1, 'up'],
  [0, -1, 'down'],
];
const feet = (t: Tile): { x: number; y: number } => ({ x: t.x * TILE + 8, y: t.y * TILE + 14 });

export class Character {
  readonly palette: Palette;
  /** Who this person looks like (docs/CHARACTERS.md): stable for the session, from the id, role and team. */
  readonly look: Look;
  readonly director = new Director();
  readonly effects: Effect[] = [];
  x: number;
  y: number;
  dir: Dir = 'up';
  seated = false;
  gone = false;
  /** Last full reply this agent gave, for the click-to-read panel. */
  lastReply = '';
  /** The session's AI title (lead agents only); shown instead of the folder name when known. */
  title: string | null = null;
  /** False for standing spots (aisles), where a hire works on their feet. */
  homeSeated = true;
  intent: Intent | null = null;
  lastEventAt: number;

  private tile: Tile;
  private path: Tile[] = [];
  private dest: { face: Dir; seated: boolean } | null = null;
  private walked = 0;
  private idleSince: number;
  private idlePhase: IdlePhase = 'return';
  private phaseAt: number;
  private lastCoffeeAt = -Infinity;
  private readonly traits: Traits;
  private glance: { dir: Dir; until: number } | null = null;
  private faceTarget: Character | null = null;
  private lastSweatAt = 0;
  private reaction: Reaction | null = null;
  private worked = false;
  private readonly bornAt: number;

  constructor(
    readonly sid: string,
    public project: string,
    readonly home: Slot,
    readonly desk: number | null,
    now: number,
    asleep: boolean,
    readonly parent: string | null = null,
    readonly role = '',
    public badge: string | null = null,
  ) {
    this.bornAt = now;
    this.traits = traitsFor(sid);
    this.look = lookFor(sid, parent ? { kind: 'hire', type: role, team: badge ?? '' } : { kind: 'lead' });
    this.palette = paletteOf(this.look, parent ? badge : null);
    this.lastEventAt = now;
    this.idleSince = asleep ? now - traitsFor(sid).sleepAfterMs : now;
    this.phaseAt = now;
    const seat = this.seat();
    this.tile = asleep ? seat : DOOR;
    ({ x: this.x, y: this.y } = feet(this.tile));
    if (asleep) {
      this.seated = true;
      this.idlePhase = 'sleep';
      this.coatHung = true;
      this.bootedAt = -1;
    } else if (!parent) {
      this.idlePhase = 'arrive';
    }
  }

  /** Leads hang their coat on the rack by the door when they arrive; it stays there while they are in. */
  coatHung = false;
  /** When this worker first sat down at their desk and switched the monitor on. */
  private bootedAt = 0;
  private hangAt = 0;
  private lastStretchAt = 0;

  seat(): Slot {
    return this.home;
  }

  displayName(): string {
    return this.title ?? this.project;
  }

  currentTile(): Tile {
    return this.tile;
  }

  push(ev: AgentEvent, now: number): void {
    if (ev.t === 'prompt' && this.isAsleep()) this.wakeUp(now);
    this.lastEventAt = now;
    if (ev.t === 'say') this.lastReply = ev.text;
    this.director.push(ev, now);
  }

  isWaiting(now: number): boolean {
    return this.director.isWaiting(now);
  }

  arrived(): boolean {
    return this.path.length === 0 && this.dest === null;
  }

  isAsleep(): boolean {
    return !this.intent && this.idlePhase === 'sleep';
  }

  isAtCoffee(): boolean {
    return !this.intent && this.idlePhase === 'coffee' && this.arrived();
  }

  update(dt: number, now: number, sim: SimContext): void {
    if (now < this.hiddenUntil) return;
    this.takeFlashes(now);
    const intent = this.director.update(now);
    if (intent !== this.intent) this.retarget(intent, now, sim);
    if (now >= this.pauseUntil) this.walk(dt, now, sim);
    else sim.crowd.place(this.sid, this.tile);
    this.advanceInLine(now, sim);
    if (this.path.length === 0) this.settle(now);
    if (!this.intent) this.idle(now, sim);
    this.faceConversation(now);
    this.fret(now);
  }

  /** Turn toward a point for a moment (a glance, or facing whoever is talking). */
  lookAt(x: number, y: number, ms: number, now: number): void {
    const dx = x - this.x;
    const dy = y - this.y;
    if (Math.abs(dx) < 2 && Math.abs(dy) < 2) return;
    const dir: Dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
    this.glance = { dir, until: now + ms };
  }

  /** Reports handed over to the boss (leads) or the lead (hires): they pile up on the desk. */
  reportsHandedIn = 0;
  private pauseUntil = 0;
  private queuedFor: SlotStation | null = null;

  /** End of a presentation: leave the paper on the desk and give a small bow before going back. */
  private handIn(now: number): void {
    this.reportsHandedIn += 1;
    this.reaction = { arms: 'hold', until: now + 700, bounce: false, bow: true };
    this.pauseUntil = now + 700;
  }

  /** Only leads, only at real lunchtime, only after a real idle spell, and once a day. */
  private goesToLunch(now: number): boolean {
    if (this.parent || now - this.idleSince < LUNCH_AFTER_IDLE_MS) return false;
    const d = new Date();
    return isLunchtime(d) && this.lastLunchDay !== d.toDateString();
  }

  /** Back through the door from lunch. */
  private comeBack(): void {
    this.away = false;
    this.tile = DOOR;
    this.placed = false;
    ({ x: this.x, y: this.y } = feet(DOOR));
    this.path = [];
    this.dest = null;
    this.seated = false;
  }

  /** Jolted awake by a new task: a start, a "!" and straight to work. */
  private wakeUp(now: number): void {
    this.reaction = { arms: 'raise', until: now + 650, bounce: true, face: 'surprised' };
    this.effects.push({ kind: 'startle', x: this.x, y: this.y - 26, born: now });
  }

  /** Not on screen yet: hires walk in one after another, not all at once. */
  hiddenUntil = 0;

  /** Monitor state for this worker's desk: off until they first sit, then a short boot. */
  monitorBoot(now: number): number {
    if (this.bootedAt === 0) return 0;
    if (this.bootedAt < 0) return 1;
    return Math.min(1, (now - this.bootedAt) / 1600);
  }

  failStreak(): number {
    return this.director.failStreak();
  }

  isHidden(now: number): boolean {
    return now < this.hiddenUntil || this.away;
  }

  /** Out of the office (lunch): not drawn, but still listening for work. */
  private away = false;
  private awaySince = 0;
  private lastLunchDay = '';

  isAway(): boolean {
    return this.away;
  }

  /** Small talk between idle colleagues: expressions only, the transcript has no words for it. */
  private chat: { text: string; until: number } | null = null;
  lastChatAt = -Infinity;

  sayIdly(text: string, ms: number, now: number): void {
    this.chat = { text, until: now + ms };
    this.lastChatAt = now;
  }

  isFree(now: number): boolean {
    return !this.intent && !this.isHidden(now) && !this.isAsleep() && this.arrived() && !this.isWaitingInLine();
  }

  /** Set by the office so nobody shares a name with someone already in. */
  givenName: string | null = null;

  /** A human first name for this worker, the same every time for the same session. */
  firstName(): string {
    return this.givenName ?? preferredName(this.sid);
  }

  /** Celebrate a colleague's win with a short cheer. */
  cheer(now: number): void {
    if (!this.reaction || now > this.reaction.until) this.reaction = { arms: 'cheer', until: now + 700, bounce: true, face: 'happy' };
  }

  /** Speaker and listener face each other for as long as a message or report is being delivered. */
  private faceConversation(now: number): void {
    const act = this.act();
    const other = this.faceTarget;
    if (!other || other.gone || !this.arrived() || (act !== 'message' && act !== 'report')) return;
    this.lookAt(other.x, other.y, 400, now);
    other.lookAt(this.x, this.y, 400, now);
  }

  /** Visible frustration after repeated failures (real ones: the streak comes from tool results). */
  private fret(now: number): void {
    if (this.director.failStreak() < 3 || now - this.lastSweatAt < 3500) return;
    this.lastSweatAt = now;
    this.effects.push({ kind: 'sweat', x: this.x + 5, y: this.y - 24, born: now });
  }

  private retarget(intent: Intent | null, now: number, sim: SimContext): void {
    const presented = this.intent?.act === 'report' && this.intent.arrivedAt !== null;
    if (presented) this.handIn(now);
    this.intent = intent;
    this.faceTarget = null;
    this.queuedFor = null;
    sim.res.release(this.sid);
    if (!intent) {
      this.idleSince = now;
      this.idlePhase = 'return';
      return;
    }
    this.worked = true;
    if (this.away) this.comeBack();
    if (!this.parent) this.coatHung = true;
    if (intent.station === 'here') return;
    if (intent.station === 'desk') return this.goTo(this.seat(), this.homeSeated, now);
    if (intent.station === 'peer') return this.goNear(sim.locate(intent.target), now, sim);
    if (intent.act === 'report' && this.parent) return this.goNear(sim.locate(this.parent), now, sim);
    this.claimAndGo(intent.station, false, now, sim);
  }

  /** Head for a free slot at a station, or join the line there and wait for one. */
  /** Where this person is on a break, if they are. */
  breakAt: BreakSpot | null = null;
  private lastBreakAt = 0;
  private breaksTaken = 0;

  /** Leads only, after a real idle spell at their desk, now and then. */
  private wantsBreak(now: number): boolean {
    if (this.parent) return false;
    return now - this.phaseAt > BREAK_AFTER_MS + this.traits.coffeeAfterMs && now - Math.max(this.lastBreakAt, this.bornAt) > BREAK_EVERY_MS;
  }

  /** Ping-pong, the arcade, a snack in the canteen or some air on the terrace: each person has their own taste. */
  private takeBreak(now: number, sim: SimContext): void {
    const spot = BREAK_SPOTS[hashString(`${this.sid}:break:${this.breaksTaken}`) % BREAK_SPOTS.length]!;
    this.breaksTaken += 1;
    this.breakAt = spot;
    this.idlePhase = 'break';
    this.phaseAt = now;
    this.claimAndGo(spot, spot === 'snack' || spot === 'terrace', now, sim);
  }

  /** What the person is doing beyond the pose, for the body animation (ping-pong, hanging a coat, small talk...). */
  activity(now: number): Activity | null {
    const r = this.reaction && now < this.reaction.until ? this.reaction : null;
    if (r?.arms === 'cheer' && !r.bounce && !r.face) return 'stretch';
    if (this.isOnBreak() && this.breakAt) return this.breakAt;
    if (!this.intent && this.idlePhase === 'hang' && this.hangAt > 0) return 'coat';
    if (this.chat && now < this.chat.until) return 'chat';
    return null;
  }

  /** Mouth moves: small talk, or speaking a reply where it is delivered. */
  isTalking(now: number): boolean {
    if (this.chat && now < this.chat.until) return true;
    const i = this.intent;
    return !!i && (i.act === 'speak' || i.act === 'message') && i.arrivedAt !== null;
  }

  isOnBreak(): boolean {
    return !this.intent && this.idlePhase === 'break' && this.arrived();
  }

  private claimAndGo(station: SlotStation, seated: boolean, now: number, sim: SimContext): void {
    const claim = sim.res.claim(station, this.sid);
    this.queuedFor = claim.waiting ? station : null;
    this.goTo(claim.slot, seated, now);
  }

  /** Waiting in line: step up as soon as it is our turn. */
  private advanceInLine(now: number, sim: SimContext): void {
    if (!this.queuedFor || !this.arrived()) return;
    const slot = sim.res.upgrade(this.queuedFor, this.sid);
    if (!slot) return;
    this.queuedFor = null;
    this.goTo(slot, false, now);
  }

  /** Mid-stride when someone stepped into our way: we are not "walking", just waiting. */
  isBlocked(): boolean {
    return this.blockedSince !== null;
  }

  isWaitingInLine(): boolean {
    return this.queuedFor !== null;
  }

  /** Walk up to another coworker and face them; stay put if they are not in the office. */
  private goNear(other: Character | undefined, now: number, sim?: SimContext): void {
    if (!other || other === this) return;
    this.faceTarget = other;
    const t = other.currentTile();
    const spots = NEIGHBOURS.map(([dx, dy, face]) => ({ x: t.x + dx, y: t.y + dy, face })).filter(
      (s) => !GRID.blocked(s.x, s.y) && !(sim?.occupied(s, this.sid) ?? false),
    );
    const dist = (s: Tile): number => Math.abs(s.x - this.tile.x) + Math.abs(s.y - this.tile.y);
    const best = spots.sort((a, b) => dist(a) - dist(b))[0];
    if (best) this.goTo(best, false, now);
  }

  private goTo(slot: Slot, seatedOnArrival: boolean, now: number): void {
    if (this.tile.x === slot.x && this.tile.y === slot.y && this.path.length === 0) {
      this.dir = slot.face;
      this.seated = seatedOnArrival;
      return;
    }
    this.seated = false;
    const path = findPath(GRID, this.tile, slot);
    this.dest = { face: slot.face, seated: seatedOnArrival };
    const hopelesslyBehind = this.director.backlog() > 24 && path !== null && path.length > 8;
    if (!path || hopelesslyBehind) {
      this.effects.push({ kind: 'puff', x: this.x, y: this.y - 8, born: now });
      this.tile = slot;
      this.placed = false;
      ({ x: this.x, y: this.y } = feet(slot));
      this.path = [];
      this.effects.push({ kind: 'puff', x: this.x, y: this.y - 8, born: now });
      return;
    }
    this.path = path;
  }

  private walk(dt: number, now: number, sim: SimContext): void {
    if (this.away) {
      sim.crowd.release(this.sid);
      this.placed = false;
      return;
    }
    if (!this.placed) {
      sim.crowd.place(this.sid, this.tile);
      this.placed = true;
    }
    let budget = WALK_TILES_PER_SEC * this.traits.pace * TILE * this.director.speed() * dt;
    while (budget > 0 && this.path.length > 0) {
      const target = this.path[0]!;
      if (!this.stepping && !this.claimNext(target, now, sim)) return;
      this.stepping = true;
      const next = feet(target);
      const dx = next.x - this.x;
      const dy = next.y - this.y;
      const dist = Math.hypot(dx, dy);
      if (Math.abs(dx) > Math.abs(dy)) this.dir = dx > 0 ? 'right' : 'left';
      else if (dy !== 0) this.dir = dy > 0 ? 'down' : 'up';
      if (dist <= budget) {
        this.x = next.x;
        this.y = next.y;
        this.tile = this.path.shift()!;
        sim.crowd.arrive(this.sid, this.tile);
        this.stepping = false;
        budget -= dist;
        this.walked += dist;
      } else {
        this.x += (dx / dist) * budget;
        this.y += (dy / dist) * budget;
        this.walked += budget;
        budget = 0;
      }
    }
  }

  private placed = false;
  private stepping = false;
  private blockedSince: number | null = null;
  private rerouted = 0;

  /**
   * Ask for the next tile. If someone is in the way: wait a beat and look at
   * them, then find another way round, and only as a last resort squeeze past.
   */
  private claimNext(target: Tile, now: number, sim: SimContext): boolean {
    if (sim.crowd.tryStep(this.sid, target)) {
      this.blockedSince = null;
      this.rerouted = 0;
      return true;
    }
    this.blockedSince ??= now;
    const waited = now - this.blockedSince;
    const other = sim.locate(sim.crowd.blockerAt(target, this.sid) ?? '');
    if (other) this.lookAt(other.x, other.y, 300, now);
    if (waited > 1200 && this.rerouted < 3) {
      this.rerouted += 1;
      this.blockedSince = now;
      const goal = this.path.at(-1)!;
      const detour = findPath(
        { ...GRID, blocked: (x, y) => GRID.blocked(x, y) || (x === target.x && y === target.y) },
        this.tile,
        goal,
      );
      if (detour && detour.length > 0 && detour.length <= this.path.length + 8) this.path = detour;
      return false;
    }
    if (waited > 4000) {
      sim.crowd.force(this.sid, this.tile);
      this.blockedSince = null;
      return true;
    }
    return false;
  }

  private settle(now: number): void {
    if (this.blockedSince !== null) return;
    if (this.dest) {
      this.dir = this.dest.face;
      this.seated = this.dest.seated;
      this.dest = null;
      if (this.seated && this.desk !== null && this.bootedAt === 0) this.bootedAt = now;
    }
    if (this.intent && this.intent.arrivedAt === null && !this.queuedFor) this.director.arrive(now);
  }

  private idle(now: number, sim: SimContext): void {
    if (!this.arrived()) return;
    const res = sim.res;
    if (this.idlePhase === 'leave') {
      this.gone = true;
      return;
    }
    if (this.parent && this.subagentFinished(now)) {
      this.idlePhase = 'leave';
      return this.goTo({ ...DOOR, face: 'down' }, false, now);
    }
    if (sim.live && now - this.lastEventAt > LEAVE_AFTER_MS) {
      this.idlePhase = 'leave';
      return this.goTo({ ...DOOR, face: 'down' }, false, now);
    }
    switch (this.idlePhase) {
      case 'return':
        this.idlePhase = 'sit';
        this.phaseAt = now;
        return this.goTo(this.seat(), this.homeSeated, now);
      case 'arrive':
        this.idlePhase = 'hang';
        this.hangAt = 0;
        return this.claimAndGo('coatrack', false, now, sim);
      case 'hang':
        if (this.queuedFor) return;
        if (!this.hangAt) {
          this.hangAt = now;
          this.reaction = { arms: 'reach', until: now + 700, bounce: false };
          return;
        }
        if (now - this.hangAt > 800) {
          this.coatHung = true;
          res.release(this.sid);
          this.idlePhase = 'return';
        }
        return;
      case 'lunch':
        if (!this.away) {
          this.away = true;
          this.awaySince = now;
        } else if (now - this.awaySince > LUNCH_LENGTH_MS) {
          this.comeBack();
          this.idlePhase = 'return';
        }
        return;
      case 'sit':
        if (this.goesToLunch(now)) {
          this.idlePhase = 'lunch';
          this.lastLunchDay = new Date().toDateString();
          return this.goTo({ ...DOOR, face: 'down' }, false, now);
        }
        if (now - this.bornAt > STRETCH_EVERY_MS && now - this.lastStretchAt > STRETCH_EVERY_MS) {
          this.lastStretchAt = now;
          this.reaction = { arms: 'cheer', until: now + 1400, bounce: false };
        }
        if (now - this.lastCoffeeAt > this.traits.coffeeCooldownMs && now - this.phaseAt > this.traits.coffeeAfterMs) {
          this.idlePhase = 'coffee';
          this.phaseAt = now;
          return this.claimAndGo('coffee', false, now, sim);
        }
        if (this.wantsBreak(now)) return this.takeBreak(now, sim);
        if (now - this.idleSince > this.traits.sleepAfterMs) this.idlePhase = 'sleep';
        return;
      case 'break':
        if (this.queuedFor) return;
        if (now - this.phaseAt > BREAK_MS[this.breakAt ?? 'snack']) {
          res.release(this.sid);
          this.lastBreakAt = now;
          this.breakAt = null;
          this.idlePhase = 'return';
        }
        return;
      case 'coffee':
        if (now - this.phaseAt > COFFEE_STAY_MS) {
          res.release(this.sid);
          this.lastCoffeeAt = now;
          this.idlePhase = 'return';
        }
        return;
      default:
        return;
    }
  }

  private subagentFinished(now: number): boolean {
    if (this.worked) return now - this.idleSince > SUBAGENT_LINGER_MS;
    return now - this.bornAt > SUBAGENT_GIVE_UP_MS;
  }

  isSubagent(): boolean {
    return this.parent !== null;
  }

  private takeFlashes(now: number): void {
    for (const f of this.director.takeFlashes()) {
      this.effects.push({ kind: f.kind, x: this.x, y: this.y - 26, born: now });
      if (f.kind === 'pass') this.reaction = { arms: 'cheer', until: now + 900, bounce: true, face: 'happy' };
      if (f.kind === 'recover') this.reaction = { arms: 'cheer', until: now + 1800, bounce: true, face: 'happy' };
      if (f.kind === 'fail' || f.kind === 'error') this.reaction = { arms: 'facepalm', until: now + 1100, bounce: false, face: 'frustrated' };
    }
  }

  act(): Act | null {
    return this.intent?.act ?? null;
  }

  /** The face shows real state: see core/mood.ts. */
  private face(now: number, reacting: Reaction | null): Face {
    const d = new Date();
    return faceFor({
      act: this.act(),
      waiting: this.isWaiting(now),
      failStreak: this.director.failStreak(),
      reaction: reacting?.face ?? null,
      asleep: this.isAsleep(),
      sessionMs: now - this.bornAt,
      hour: d.getHours() + d.getMinutes() / 60,
    });
  }

  private faceDir(walking: boolean, thinkingSeated: boolean, swivel: readonly Dir[], now: number): Dir {
    if (walking) return this.dir;
    if (this.glance && now < this.glance.until) return this.glance.dir;
    return thinkingSeated ? swivel[Math.floor(now / 1300) % 4]! : this.dir;
  }

  /**
   * What an idle person does with their hands and eyes, on their own rhythm:
   * glance around, sip coffee, check the phone, lean back. Only while free.
   */
  private fidget(now: number): { arms?: Arms; dir?: Dir } {
    if (!this.isFree(now) || this.isAtCoffee() || this.chat) return {};
    const h = hashString(`${this.sid}:fidget`);
    const period = 7000 + (h % 6000);
    const slot = Math.floor((now + (h % period)) / period);
    const into = (now + (h % period)) % period;
    if (into > 1800) return {};
    const pick = hashString(`${this.sid}:${slot}`) % 6;
    const glance: Dir[] = ['left', 'right'];
    switch (pick) {
      case 0:
        return { dir: glance[slot % 2] };
      case 1:
        return { arms: 'cup' };
      case 2:
        return this.seated ? { arms: 'phone' } : {};
      case 3:
        return { arms: 'chin' };
      default:
        return {};
    }
  }

  pose(now: number): Pose {
    const walking = this.path.length > 0 && this.blockedSince === null;
    const frame = Math.floor(now / 200) % 2;
    const reacting = this.reaction && now < this.reaction.until ? this.reaction : null;
    const idle = walking || reacting ? {} : this.fidget(now);
    const breathe = !walking && !this.seated && !reacting && Math.floor((now + (hashString(this.sid) % 2400)) / 1200) % 2 === 0 ? 1 : 0;
    const thinkingSeated = this.act() === 'think' && this.seated;
    const swivel: Dir[] = ['up', 'left', 'up', 'right'];
    return {
      dir: idle.dir && !(this.glance && now < this.glance.until) ? idle.dir : this.faceDir(walking, thinkingSeated, swivel, now),
      step: walking ? Math.floor(this.walked / 4) % 4 : 0,
      moving: walking,
      seated: this.seated && !walking,
      arms: reacting?.arms ?? idle.arms ?? this.arms(walking, now),
      frame,
      headDown: this.isAsleep() || (reacting?.bow ?? false),
      lift: reacting?.bounce && frame === 0 ? 2 : breathe,
      blink: blinking(this.sid, now),
      face: this.face(now, reacting),
    };
  }

  private arms(walking: boolean, now: number): Arms {
    const act = this.act();
    if (walking) {
      if (act === 'archive') return 'box';
      if (act === 'report') return 'hold';
      if (!act && this.idlePhase === 'sit' && now - this.lastCoffeeAt < 20_000) return 'cup';
      return 'swing';
    }
    if (this.isWaiting(now)) return 'raise';
    if (!act) {
      if (this.isAtCoffee()) return 'cup';
      if (this.isOnBreak()) return BREAK_ARMS[this.breakAt ?? 'snack'](now);
      return 'down';
    }
    const byAct: Readonly<Record<Act, Arms>> = {
      read: 'folder',
      type: 'type',
      bash: 'type',
      browse: 'reach',
      surf: 'type',
      publish: 'hold',
      design: 'write',
      skill: 'hold',
      plan: 'write',
      delegate: 'hold',
      message: 'down',
      mail: 'phone',
      ask: 'raise',
      think: this.seated ? 'down' : 'chin',
      note: 'hold',
      speak: 'down',
      report: 'hold',
      archive: 'box',
      other: 'down',
    };
    return byAct[act];
  }

  bubble(now: number): Bubble | null {
    const i = this.intent;
    if (this.isWaiting(now)) return { kind: 'ask', text: i?.act === 'ask' ? i.label : `Needs you: ${i?.label ?? ''}` };
    if (this.queuedFor && this.arrived()) {
      return { kind: 'tag', text: this.queuedFor === 'boss' ? 'waiting to see the boss' : `in line for the ${this.queuedFor}` };
    }
    if (!i) {
      if (this.isAsleep()) return { kind: 'zzz', text: 'z z z' };
      return this.chat && now < this.chat.until ? { kind: 'speak', text: this.chat.text } : null;
    }
    if (i.arrivedAt === null && i.station !== 'here') return null;
    const counted = i.count > 1 ? `${i.label}  ×${i.count}` : i.label;
    switch (i.act) {
      case 'speak':
        return { kind: 'speak', text: i.text, since: i.arrivedAt ?? now, typeMs: typingMs(i.text, i.minHold) };
      case 'note':
        return this.parent
          ? { kind: 'note', text: i.text, title: 'BRIEF FROM LEAD' }
          : { kind: 'tag', text: 'reading your note' };
      case 'message':
        return { kind: 'speak', text: i.text, since: i.arrivedAt ?? now, typeMs: typingMs(i.text, i.minHold) };
      case 'mail':
        if (i.text) return { kind: 'note', text: i.text, title: '✉ MESSAGE FROM A TEAMMATE', since: i.arrivedAt ?? now, typeMs: typingMs(i.text, i.minHold) };
        return i.label ? { kind: 'tag', text: i.label } : null;
      case 'think': {
        if (i.text) {
          const title = i.label ? i.label.toUpperCase() : 'THINKING';
          return { kind: 'thought', text: i.text, title, since: i.arrivedAt ?? now, typeMs: typingMs(i.text, i.minHold) };
        }
        if (i.label) return { kind: 'tag', text: `💭 ${i.label}` };
        const elapsed = now - (i.arrivedAt ?? now);
        if (elapsed < THINK_VISIBLE_AFTER_MS) return null;
        return { kind: 'think', text: elapsed > THINK_TIMER_AFTER_MS ? `${Math.round(elapsed / 1000)}s` : '' };
      }
      case 'report': {
        const text = i.text || (this.parent ? 'Report is ready.' : 'Done.');
        const title = this.parent ? `REPORT FROM ${this.displayName().toUpperCase().slice(0, 24)}` : 'REPLY';
        return { kind: 'reply', text, title, since: i.arrivedAt ?? now, typeMs: typingMs(text, i.minHold) };
      }
      case 'archive':
        return { kind: 'tag', text: 'Packing old context…' };
      case 'type':
      case 'bash':
        return null;
      default:
        return i.label ? { kind: 'tag', text: counted } : null;
    }
  }

  card(): Card | null {
    const i = this.intent;
    if (!i || i.arrivedAt === null) return null;
    if (i.act === 'type') return { kind: 'code', title: i.label, lines: i.lines, output: [], failed: i.failed };
    if (i.act === 'bash') return { kind: 'term', title: i.label, lines: [], output: i.output, failed: i.failed };
    return null;
  }
}

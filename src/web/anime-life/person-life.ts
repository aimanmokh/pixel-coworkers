import type { Act, Intent } from '../../core/director';
import type { LookChoice } from '../../core/cast';
import type { Dir } from '../../core/office';
import type { AnimeMouth, AnimePose, AnimeState } from '../anime/types';
import { ANIME_STILL } from '../anime/types';
import type { Bubble } from '../character-types';
import { hash, type Look } from '../people/look';
import type { Activity } from '../people/poses';
import type { Pose } from '../person';
import { NO_MOTION, PersonMotion } from './engine';
import { idleGlance, pickGaze } from './gaze';
import { talkSway, type HeadOffset } from './gestures';
import { HEAD_MAX, HeadMotion } from './head-motion';
import { DIR_ANGLE, Heading, worldAngle } from './heading';
import { Reactions, steadyMood, type AnimeEvent } from './moods';
import { mouthAt } from './mouth';
import { animePose } from './poses';
import { Watcher } from './watcher';

/** One person's living state: where the body and head are, what they react to, and how that looks now. */

export interface Point {
  readonly x: number;
  readonly y: number;
}

/** Anyone drawn as an anime person; a coworker (Character) fills in everything, a clerk or passer-by only the first lines. */
export interface AnimePerson extends Point {
  readonly sid: string;
  readonly look: Look;
  /** Where they belong facing, without the glances the pose mixes in. */
  readonly dir?: Dir;
  readonly parent?: string | null;
  readonly choice?: LookChoice | undefined;
  readonly lastEventAt?: number;
  readonly intent?: Pick<Intent, 'arrivedAt' | 'text'> | null;
  /** Whoever they were turned toward (Character.lookAt). */
  readonly glance?: (Point & { readonly until: number }) | null;
  firstName?(): string;
  activity?(now: number): Activity | null;
  act?(): Act | null;
  isWaiting?(now: number): boolean;
  isAsleep?(): boolean;
  isTalking?(now: number): boolean;
  failStreak?(): number;
  bubble?(now: number): Bubble | null;
}

/** What the rest of the office means to this person this frame. */
export interface Surroundings {
  /** The boss on foot in the same room, else null. */
  readonly boss: Point | null;
  readonly talkedTo: boolean;
  /** Someone this person has company from (the boss: whoever they talk to). */
  readonly company: Point | null;
  /** Whoever caught their eye (watch.ts). */
  readonly watched: Point | null;
  readonly petting: boolean;
  readonly reduced: boolean;
  /** The wind where they stand; 0 indoors. */
  readonly wind: number;
}

export const ALONE: Surroundings = { boss: null, talkedTo: false, company: null, watched: null, petting: false, reduced: false, wind: 0 };

type Writable<T> = { -readonly [K in keyof T]: T[K] };
const REST: HeadOffset = { turn: 0, nod: 0, tilt: 0 };
/** Gone from view this long: they are put down again, not turned. */
const GAP_MS = 500;
const MAX_DT = 0.1;
const TICK_MS = 220;
/** Small talk has no typing speed of its own. */
const CHAT_TYPE_MS = 1100;
const HEARD_MS = 1800;
/** Someone waiting looks at you at first, then again now and then. */
const ASK_FIRST_MS = 4000;
const ASK_AGAIN = { every: 12_000, ms: 3000 } as const;
const SPEAKS: ReadonlySet<Act> = new Set<Act>(['speak', 'message', 'report']);
const WAVING: ReadonlySet<AnimePose> = new Set<AnimePose>(['hand', 'sit-hand', 'cheer']);

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

/** A runner's upper body is ahead of the feet, as far as it shows from this side. */
function runLean(body: number): number {
  const aside = Math.sin((body * Math.PI) / 180);
  return Math.abs(aside) < 0.35 ? 0 : Math.sign(aside);
}

export class PersonLife {
  readonly heading = new Heading();
  readonly reactions = new Reactions();
  /** The frame this person was last worked out for. */
  at = -Infinity;
  walking = false;
  stoppedAt = -Infinity;
  private readonly head = new HeadMotion();
  private readonly watcher = new Watcher();
  /** Hair, clothes and body trailing behind what they do. */
  private readonly swing = new PersonMotion();
  private readonly state: Writable<AnimeState> = { ...ANIME_STILL };
  private waitingSince: number | null = null;
  private heardAt = -Infinity;
  private line: { readonly text: string; readonly since: number } | null = null;

  private readonly offset: number;

  /** `stepMs`: how long each state is held, every person on a beat of their own; 0 for a new one every frame. */
  constructor(private readonly sid: string, private readonly stepMs = 0) {
    this.offset = stepMs > 0 ? hash(`${sid}:beat`) % stepMs : 0;
  }

  /** The state as it was last worked out. */
  get current(): AnimeState {
    return this.state;
  }

  /** Whether it is time for a new state. */
  due(now: number): boolean {
    if (now === this.at) return false;
    return this.stepMs === 0 || now < this.at || Math.floor((now + this.offset) / this.stepMs) !== Math.floor((this.at + this.offset) / this.stepMs);
  }

  /** How they look now; call when `due`. */
  step(c: AnimePerson, p: Pose, now: number, around: Surroundings, told: (e: AnimeEvent) => void): AnimeState {
    const gap = now - this.at;
    this.at = now;
    if (gap > GAP_MS) this.heading.lift();
    const dt = Math.min(MAX_DT, gap / 1000);
    const bubble = this.speech(c, now);
    this.follow(c, now, bubble, told);
    const asleep = p.headDown && p.seated && c.isAsleep !== undefined;
    this.turn(c, p, now, dt, around, asleep);
    this.express(c, p, now, around, asleep, bubble);
    this.trail(c, p, gap / 1000, around);
    return this.state;
  }

  private trail(c: AnimePerson, p: Pose, dt: number, around: Surroundings): void {
    const s = this.state;
    if (around.reduced) this.swing.rest();
    const values = around.reduced ? NO_MOTION : this.swing.step(dt, { x: c.x, y: c.y, body: s.body, turn: s.turn, phase: s.phase, seated: p.seated, wind: around.wind });
    Object.assign(s, values);
    if (p.running) s.lean = runLean(s.body);
  }

  react(event: AnimeEvent, now: number): void {
    if (event === 'told') this.heardAt = now;
    this.reactions.play(event, now);
  }

  /** Their own spoken words on show right now, if any. */
  private speech(c: AnimePerson, now: number): Bubble | null {
    const act = c.act?.() ?? null;
    if (!(act !== null && SPEAKS.has(act)) && !c.isTalking?.(now)) return (this.line = null);
    const b = c.bubble?.(now) ?? null;
    if (!b || (b.kind !== 'speak' && b.kind !== 'reply')) return (this.line = null);
    if (this.line?.text !== b.text) this.line = { text: b.text, since: b.since ?? now };
    return b;
  }

  private follow(c: AnimePerson, now: number, bubble: Bubble | null, told: (e: AnimeEvent) => void): void {
    if (!c.act) return;
    const waiting = c.isWaiting?.(now) ?? false;
    this.waitingSince = waiting ? (this.waitingSince ?? now) : null;
    const act = c.act();
    const events = this.watcher.see({
      act,
      arrived: c.intent?.arrivedAt != null,
      hire: c.parent != null,
      waiting,
      activity: c.activity?.(now) ?? null,
      line: act === null ? (bubble?.text ?? null) : null,
      question: c.intent?.text.endsWith('?') ?? false,
    });
    for (const e of events) {
      this.react(e, now);
      told(e);
    }
  }

  private turn(c: AnimePerson, p: Pose, now: number, dt: number, around: Surroundings, asleep: boolean): void {
    const base = DIR_ANGLE[c.dir ?? p.dir];
    const walking = p.moving === true;
    const asking = this.asks(now);
    const heard = around.talkedTo || asking || now - this.heardAt < HEARD_MS;
    const gaze = pickGaze({
      body: this.heading.angle,
      base,
      rooted: p.seated,
      walking,
      asleep,
      talkedTo: heard ? this.toward(around.boss) : null,
      viewer: asking,
      partner: this.toward(this.partner(c, now, around)),
      watched: this.toward(around.watched),
      idle: around.reduced || walking ? 0 : idleGlance(this.sid, now, (c.act?.() ?? null) !== null),
    });
    if (this.walking && !walking) this.stoppedAt = now;
    this.walking = walking;
    this.heading.step(c.x, c.y, walking, gaze.body ?? base, dt, p.running);
    this.head.step(gaze.turn, now, dt);
  }

  private asks(now: number): boolean {
    if (this.waitingSince === null) return false;
    const t = now - this.waitingSince;
    return t < ASK_FIRST_MS || t % ASK_AGAIN.every < ASK_AGAIN.ms;
  }

  /** Whoever they are turned to; a glance at the boss passing by is left to watch.ts. */
  private partner(c: AnimePerson, now: number, around: Surroundings): Point | null {
    if (around.company) return around.company;
    const g = c.glance;
    if (!g || now >= g.until) return null;
    const boss = around.boss;
    return boss && Math.abs(g.x - boss.x) < 3 && Math.abs(g.y - boss.y) < 3 ? null : g;
  }

  private toward(p: Point | null): number | null {
    if (!p) return null;
    const dx = p.x - this.heading.x;
    const dy = p.y - this.heading.y;
    return Math.abs(dx) < 2 && Math.abs(dy) < 2 ? null : worldAngle(dx, dy);
  }

  private express(c: AnimePerson, p: Pose, now: number, around: Surroundings, asleep: boolean, bubble: Bubble | null): void {
    const s = this.state;
    const since = this.line?.since ?? now;
    s.mouth = asleep ? 'closed' : this.mouth(bubble, since, now);
    const typing = bubble !== null && now - since < (bubble.typeMs ?? CHAT_TYPE_MS);
    const extra = this.reactions.gesture(now, around.reduced) ?? (typing && !around.reduced ? talkSway(now - since) : REST);
    const lowered = p.headDown && p.seated && !asleep ? 2 : 0;
    s.body = this.heading.angle;
    s.phase = this.heading.phase;
    s.turn = clamp(this.head.turn + extra.turn, -HEAD_MAX, HEAD_MAX);
    s.nod = clamp(extra.nod + lowered, -1, 2);
    s.tilt = clamp(extra.tilt, -1, 1);
    s.glance = this.head.glance;
    s.blink = p.blink || this.head.blink;
    s.pose = around.petting && !p.moving ? 'pet' : animePose(p, c.activity?.(now) ?? null);
    s.tick = around.reduced && WAVING.has(s.pose) ? 0 : Math.floor((now + (hash(this.sid) % 700)) / TICK_MS);
    s.mood = asleep ? 'sleep' : (this.reactions.mood(now) ?? this.mood(c, p, now, around));
  }

  private mouth(bubble: Bubble | null, since: number, now: number): AnimeMouth {
    return bubble ? mouthAt(since, bubble.typeMs ?? CHAT_TYPE_MS, now) : 'closed';
  }

  private mood(c: AnimePerson, p: Pose, now: number, around: Surroundings): AnimeState['mood'] {
    return steadyMood(
      {
        sid: this.sid,
        asleep: false,
        waiting: this.waitingSince !== null,
        failStreak: c.failStreak?.() ?? 0,
        act: c.act?.() ?? null,
        petting: around.petting,
        idleMs: c.lastEventAt === undefined ? 0 : now - c.lastEventAt,
        face: p.face ?? 'neutral',
      },
      now,
    );
  }
}

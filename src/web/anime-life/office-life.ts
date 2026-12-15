import { TILE } from '../../core/office';
import type { AnimeLook, AnimeState } from '../anime/types';
import type { Effect } from '../character-types';
import { hash, type Look } from '../people/look';
import type { Pose } from '../person';
import { CastAllocator, type CastMember, type CastMemory, type Resolve } from './cast-allocator';
import { effectEvent, type AnimeEvent } from './moods';
import { sexOf } from './names';
import { PersonLife, type AnimePerson, type Point, type Surroundings } from './person-life';
import { BOSS_EYES, BUSY_EYES, FREE_EYES, Watch, type Reason, type Rules, type Seen } from './watch';

/**
 * Everyone's anime life together: who has which look, who notices whom, and each person's state
 * for drawing. `frame` runs once per picture; `stateOf` is asked by whoever draws a person.
 */

export interface BossFigure extends Point {
  readonly moving: boolean;
}

export interface LifeFrame {
  readonly now: number;
  readonly people: readonly { readonly c: AnimePerson; readonly pose: Pose }[];
  /** The boss on foot, else null. */
  readonly boss: BossFigure | null;
  /** When the boss last petted the dog. */
  readonly petAt: number;
  roomOf(x: number, y: number): string | null;
  /** The wind at a point of the site; none indoors. */
  windOf?(x: number, y: number): number;
}

export const BOSS_SID = 'boss';
const PET_MS = 1600;
/** Company at the boss's desk, and people sharing a joke, stand this close. */
const VISIT_PX = 4 * TILE;
const FORGET_MS = 5000;

const MAX_GONE = 30;

/** Enough of a person to dress them. */
export type LookOwner = Pick<AnimePerson, 'sid' | 'look' | 'choice' | 'firstName'>;

interface Known {
  readonly look: Look;
  readonly name: string | null;
  readonly choice: CastMember['choice'];
}

/** Everyone takes a moment of their own to look up: at least this long, and up to this much more. */
const LOOK_UP_MS = [80, 420] as const;

const reasonToLook = (c: AnimePerson, now: number): Reason => (speaks(c, now) ? 'speaking' : c.isWaiting?.(now) ? 'waiting' : 'near');

/** Talking out loud right now: to a teammate, in a meeting, or handing in a report. */
function speaks(c: AnimePerson, now: number): boolean {
  if (c.isTalking?.(now)) return true;
  const act = c.act?.() ?? null;
  return (act === 'speak' || act === 'message' || act === 'report') && c.intent?.arrivedAt != null;
}

export class AnimeLife {
  private readonly lives = new Map<string, PersonLife>();
  private readonly known = new Map<string, Known>();
  private readonly passersBy = new Set<string>();
  /** Looks of people who left, for a record still open on them. */
  private readonly gone = new Map<string, AnimeLook>();
  private readonly cast: CastAllocator;
  private readonly watches = new Map<string, Watch>();
  private readonly watched = new Map<string, Point>();
  private readonly rooms = new Map<string, string | null>();
  private boss: (BossFigure & { readonly id: string; readonly room: string | null }) | null = null;
  private visitor: Point | null = null;
  private petAt = -Infinity;
  private windOf: NonNullable<LifeFrame['windOf']> = () => 0;
  private talk: { readonly sid: string; readonly until: number } | null = null;
  private now = 0;

  constructor(
    resolve: Resolve,
    memory: CastMemory | undefined,
    private readonly reduced: () => boolean,
    /** How long a person's state is held; the boss, whom you steer, gets a new one twice as often. */
    private readonly stepMs = 0,
  ) {
    this.cast = new CastAllocator(resolve, memory);
  }

  frame(f: LifeFrame): void {
    this.now = f.now;
    this.petAt = f.petAt;
    this.windOf = f.windOf ?? (() => 0);
    this.boss = f.boss ? { id: BOSS_SID, x: f.boss.x, y: f.boss.y, moving: f.boss.moving, room: f.roomOf(f.boss.x, f.boss.y) } : null;
    this.dress(f.people.map((p) => p.c));
    for (const { c } of f.people) this.rooms.set(c.sid, f.roomOf(c.x, c.y));
    this.visitor = this.atBossDesk(f);
    this.lookAround(f);
    this.tidy(f.now);
  }

  /** The boss has the talk box open on this person (called while it is open). */
  bossTalksTo(sid: string, now: number): void {
    this.talk = { sid, until: now + 300 };
  }

  stateOf(c: AnimePerson, p: Pose, now: number): AnimeState {
    const life = this.lifeOf(c.sid);
    if (!life.due(now)) return life.current;
    return life.step(c, p, now, this.around(c, now), (e) => (e === 'joke' ? this.shareJoke(c, now) : undefined));
  }

  /** When their state was last worked out. */
  stampOf(sid: string): number {
    return this.lives.get(sid)?.at ?? NaN;
  }

  /** Their look, given out on first sight. */
  lookOf(c: LookOwner, outside = false): AnimeLook {
    this.dress([c], outside);
    return this.cast.lookOf(c.sid)!;
  }

  /** The look for a picture of them in the panels, also after they left. */
  portraitLook(c: LookOwner): AnimeLook {
    return this.cast.lookOf(c.sid) ?? this.gone.get(c.sid) ?? this.lookOf(c);
  }

  /** The look the Look panel starts from: what they wear now, before any hand-picked change. */
  wornBy(sid: string): Look | null {
    return this.cast.wornBy(sid);
  }

  /** What settles the open details of their look, for drawing them in other clothes. */
  seedOf(sid: string): string {
    return this.cast.seedOf(sid);
  }

  note(sid: string, event: AnimeEvent, now: number): void {
    this.lives.get(sid)?.react(event, now);
  }

  effect(c: AnimePerson, e: Effect, now: number): void {
    const event = effectEvent(e.kind, c.failStreak?.() ?? 0);
    if (event) this.note(c.sid, event, now);
  }

  forget(sid: string): void {
    const look = this.passersBy.has(sid) ? undefined : this.cast.lookOf(sid);
    if (look) this.gone.set(sid, look);
    if (this.gone.size > MAX_GONE) this.gone.delete(this.gone.keys().next().value!);
    this.lives.delete(sid);
    this.known.delete(sid);
    this.rooms.delete(sid);
    this.passersBy.delete(sid);
    this.cast.release(sid);
    this.watches.delete(sid);
    this.watched.delete(sid);
    for (const w of this.watches.values()) w.forget(sid);
  }

  size(): number {
    return new Set([...this.lives.keys(), ...this.known.keys()]).size;
  }

  private lifeOf(sid: string): PersonLife {
    const life = this.lives.get(sid) ?? new PersonLife(sid, sid === BOSS_SID ? this.stepMs / 2 : this.stepMs);
    if (!this.lives.has(sid)) this.lives.set(sid, life);
    return life;
  }

  private around(c: AnimePerson, now: number): Surroundings {
    const isBoss = c.sid === BOSS_SID;
    const near = !isBoss && this.boss !== null && this.rooms.get(c.sid) === this.boss.room;
    const talking = this.talk !== null && now < this.talk.until ? this.talk.sid : null;
    const spokenTo = talking !== null ? (this.lives.get(talking)?.heading ?? null) : null;
    return {
      boss: near || talking === c.sid ? this.boss : null,
      talkedTo: talking === c.sid,
      company: isBoss ? (spokenTo ?? this.visitor) : null,
      watched: this.watched.get(c.sid) ?? null,
      petting: isBoss && now - this.petAt < PET_MS,
      reduced: this.reduced(),
      wind: this.windOf(c.x, c.y),
    };
  }

  /** Give looks to whoever is new or changed; nothing to do on most frames. */
  private dress(people: readonly LookOwner[], outside = false): void {
    const changed = people.filter((c) => {
      const k = this.known.get(c.sid);
      return !k || k.look !== c.look || k.choice !== c.choice || k.name !== (c.firstName?.() ?? null);
    });
    if (changed.length === 0) return;
    this.cast.admit(changed.map((c) => this.member(c, outside)));
  }

  private member(c: LookOwner, outside: boolean): CastMember {
    const name = c.firstName?.() ?? null;
    this.known.set(c.sid, { look: c.look, name, choice: c.choice });
    this.gone.delete(c.sid);
    if (outside) this.passersBy.add(c.sid);
    const choice = c.choice;
    const own = { id: c.sid, look: c.look, ...(choice ? { choice } : {}) };
    return { ...own, sex: sexOf({ ...own, name }), outside };
  }

  /** Whoever stands at the boss with a report or a question. */
  private atBossDesk(f: LifeFrame): Point | null {
    const at = this.lives.get(BOSS_SID)?.heading;
    if (!at) return null;
    const visit = f.people.find(({ c }) => (c.act?.() === 'report' || c.act?.() === 'ask') && c.intent?.arrivedAt != null && Math.hypot(c.x - at.x, c.y - at.y) < VISIT_PX);
    return visit ? this.lives.get(visit.c.sid)?.heading ?? null : null;
  }

  /** Whom each head turns to this frame: the coworkers', and the boss's own, on foot or at the desk. */
  private lookAround(f: LifeFrame): void {
    this.watched.clear();
    const people = f.people.filter(({ c }) => !c.isAsleep?.());
    const seen: Seen[] = people.map(({ c }) => ({ id: c.sid, x: c.x, y: c.y, room: this.rooms.get(c.sid) ?? null, reason: reasonToLook(c, f.now) }));
    const at = this.lives.get(BOSS_SID)?.heading;
    const boss = this.boss ?? (at ? { id: BOSS_SID, x: at.x, y: at.y, room: f.roomOf(at.x, at.y) } : null);
    if (boss) {
      this.watch(f.now, boss, BOSS_EYES, seen);
      seen.push({ id: BOSS_SID, x: boss.x, y: boss.y, room: boss.room, reason: 'boss' });
    }
    for (const { c, pose } of people) {
      const busy = pose.seated && (c.act?.() ?? null) !== null;
      this.watch(f.now, { id: c.sid, x: c.x, y: c.y, room: this.rooms.get(c.sid) ?? null }, busy ? BUSY_EYES : FREE_EYES, seen);
    }
  }

  private watch(now: number, me: Omit<Seen, 'reason'>, rules: Rules, seen: readonly Seen[]): void {
    const facing = this.lives.get(me.id)?.heading.angle;
    if (facing === undefined) return;
    const w = this.watches.get(me.id) ?? new Watch(LOOK_UP_MS[0] + (hash(`${me.id}:look-up`) % LOOK_UP_MS[1]));
    if (!this.watches.has(me.id)) this.watches.set(me.id, w);
    const target = w.look(now, { ...me, facing }, rules, seen);
    if (target) this.watched.set(me.id, target);
  }

  /** Whoever is listening to a joke smiles too. */
  private shareJoke(teller: AnimePerson, now: number): void {
    const g = teller.glance;
    if (!g) return;
    for (const [sid, life] of this.lives) {
      if (sid !== teller.sid && Math.hypot(life.heading.x - g.x, life.heading.y - g.y) < 3) life.react('heard-joke', now);
    }
  }

  /** Lives not drawn for a while go; a coworker's look stays until they leave the office (`forget`). */
  private tidy(now: number): void {
    for (const [sid, life] of this.lives) {
      if (now - life.at < FORGET_MS) continue;
      if (this.passersBy.has(sid)) this.forget(sid);
      else this.lives.delete(sid);
    }
  }
}

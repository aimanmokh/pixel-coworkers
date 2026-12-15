import { TILE } from '../../core/office';
import type { AnimeLook, AnimeState } from '../anime/types';
import type { Effect } from '../character-types';
import { BOSS_LOOK, type Look } from '../people/look';
import type { Pose } from '../person';
import { CastAllocator, type CastMember, type CastMemory, type Resolve } from './cast-allocator';
import { effectEvent, type AnimeEvent } from './moods';
import { sexOf } from './names';
import { Noticer, type NoticeRules, type Onlooker, type Place } from './noticer';
import { PersonLife, type AnimePerson, type Point, type Surroundings } from './person-life';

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
const BOSS_RULES: NoticeRules = { reach: 3.2 * TILE, most: 2, coolMs: 12_000, delayMs: [150, 700], holdMs: [1100, 2100], busyShare: 0.4 };
const ARRIVAL_RULES: NoticeRules = { reach: 2.6 * TILE, most: 2, coolMs: 15_000, delayMs: [200, 800], holdMs: [900, 1500], busyShare: 0.35 };
/** Someone who stopped walking this recently has just arrived. */
const ARRIVED_MS = 900;
const PET_MS = 1600;
/** Company at the boss's desk, and people sharing a joke, stand this close. */
const VISIT_PX = 4 * TILE;
const FORGET_MS = 5000;
/** The boss's own hair is never given to anyone to change. */
const BOSS_CHOICE = { hair: 'short' } as const;

const MAX_GONE = 30;

/** Enough of a person to dress them. */
export type LookOwner = Pick<AnimePerson, 'sid' | 'look' | 'choice' | 'firstName'>;

interface Known {
  readonly look: Look;
  readonly name: string | null;
  readonly choice: CastMember['choice'];
}

export class AnimeLife {
  private readonly lives = new Map<string, PersonLife>();
  private readonly known = new Map<string, Known>();
  private readonly passersBy = new Set<string>();
  /** Looks of people who left, for a record still open on them. */
  private readonly gone = new Map<string, AnimeLook>();
  private readonly cast: CastAllocator;
  private readonly bossNotice = new Noticer(BOSS_RULES);
  private readonly arrivalNotice = new Noticer(ARRIVAL_RULES);
  private readonly rooms = new Map<string, string | null>();
  private boss: (BossFigure & Place) | null = null;
  private visitor: Point | null = null;
  private petAt = -Infinity;
  private windOf: NonNullable<LifeFrame['windOf']> = () => 0;
  private talk: { readonly sid: string; readonly until: number } | null = null;
  private now = 0;

  constructor(
    resolve: Resolve,
    memory: CastMemory | undefined,
    private readonly reduced: () => boolean,
  ) {
    this.cast = new CastAllocator(resolve, memory);
  }

  frame(f: LifeFrame): void {
    this.now = f.now;
    this.petAt = f.petAt;
    this.windOf = f.windOf ?? (() => 0);
    this.boss = f.boss ? { id: BOSS_SID, x: f.boss.x, y: f.boss.y, moving: f.boss.moving, room: f.roomOf(f.boss.x, f.boss.y) } : null;
    this.dress(f.people.map((p) => p.c));
    const onlookers = f.people.filter(({ c }) => !c.isAsleep?.()).map(({ c }): Onlooker => this.onlooker(c, f.roomOf(c.x, c.y)));
    this.bossNotice.update(f.now, this.boss?.moving ? [this.boss] : [], onlookers);
    this.arrivalNotice.update(f.now, onlookers.filter((o) => f.now - (this.lives.get(o.id)?.stoppedAt ?? -Infinity) < ARRIVED_MS), onlookers);
    this.visitor = this.atBossDesk(f);
    this.tidy(f.now);
  }

  /** The boss has the talk box open on this person (called while it is open). */
  bossTalksTo(sid: string, now: number): void {
    this.talk = { sid, until: now + 300 };
  }

  stateOf(c: AnimePerson, p: Pose, now: number): AnimeState {
    const life = this.lifeOf(c.sid);
    return life.step(c, p, now, this.around(c, now), (e) => (e === 'joke' ? this.shareJoke(c, now) : undefined));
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

  noticed(sid: string): boolean {
    return this.bossNotice.targetOf(sid) !== null;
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
    this.bossNotice.forget(sid);
    this.arrivalNotice.forget(sid);
  }

  size(): number {
    return new Set([...this.lives.keys(), ...this.known.keys()]).size;
  }

  private lifeOf(sid: string): PersonLife {
    const life = this.lives.get(sid) ?? new PersonLife(sid);
    if (!this.lives.has(sid)) this.lives.set(sid, life);
    return life;
  }

  private onlooker(c: AnimePerson, room: string | null): Onlooker {
    this.rooms.set(c.sid, room);
    return { id: c.sid, x: c.x, y: c.y, room, busy: (c.act?.() ?? null) !== null };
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
      sawBoss: this.bossNotice.targetOf(c.sid),
      sawArrival: this.arrivalNotice.targetOf(c.sid),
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
    const choice = c.look === BOSS_LOOK ? BOSS_CHOICE : c.choice;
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

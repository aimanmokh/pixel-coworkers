import { sceneDayKey } from './scene-clock';
import { Director, type Act, type Intent, type StationId } from '../core/director';
import { DOOR, GRID, SLOTS } from '../core/building';
import { TILE, type Dir, type Slot, type SlotStation } from '../core/office';
import { perchOf } from '../core/affordances';
import { atCrowdCap, coffeeCooldownMs, pickBreak, routeFor, terraceOpen, type Step } from '../core/routes';
import { bodyArms, fidgetFor } from './character-hands';
import { ARRIVAL, breakDue, Errand, flashReaction, lunchPlan, perches, seatedAt, type UsePose } from './character-use';
import { findPath, type Tile } from '../core/path';
import type { Reservations } from '../core/reservations';
import type { Crowd } from '../core/crowd';
import { blinking, faceFor, type Face, type ReactionFace } from '../core/mood';
import type { AgentEvent } from '../core/types';
import { hashString, type Arms, type Palette, type Pose } from './person';
import { lookFor, paletteOf, withChoice, type Look } from './people/look';
import type { LookChoice } from '../core/cast';
import { preferredName, traitsFor, type Traits } from './crew';
import { endedAfter, pairAt, timeToLeave, typingMs, type Bubble, type Card, type Effect, type PairKind, type PairMoment, type SimContext } from './character-types';
export { typingMs, type Bubble, type Card, type Effect, type SimContext } from './character-types';
import { personBubble, personCard } from './character-bubble';
import { feet, key, type Reaction } from './character-geometry';
import { besideBoss, spotAside, spotAtDesk, spotBeside, spotByBoss } from './character-spots';
import { GiveWay, type BossPush } from './give-way';
import { faceToward, nextVisit, waitsAtDoor, type BossAt } from './boss-visit';
import { gridRound, pointFeet, stepAlong } from './character-walk';
import { Footing } from './character-footing';
import type { Rider, StreetWalk } from './commute';
export { preferredName, uniqueName } from './crew';
import type { Activity } from './people/poses';
import {
  COFFEE_STAY_MS, LEAVE_AFTER_MS, LUNCH_AFTER_IDLE_MS, LUNCH_LENGTH_MS,
  STRETCH_EVERY_MS, WALK_EASE_S, WALK_FRAMES, WALK_PX_PER_FRAME, WALK_TILES_PER_SEC, type IdlePhase,
} from './character-pace';

const SUBAGENT_LINGER_MS = 1_500;
const SUBAGENT_GIVE_UP_MS = 90_000;
/** Context this full (90%) and they are worn out: a beanbag nap beckons. */
const TIRED_SHARE = 0.9;

/** One coworker: a Director deciding what to do, plus a body that walks there and does it. */
export class Character implements Rider {
  palette: Palette;
  /** Who this person looks like (docs/CHARACTERS.md): from the id, role and team, or the project's chosen look. */
  look: Look;
  /** The generated look, kept so a chosen look can be taken back. */
  private readonly ownLook: Look;
  choice: LookChoice | undefined;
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
  /** Where they stand on the floor and how they walk it. */
  private readonly foot: Footing;
  lastEventAt: number;

  private idleSince: number;
  private idlePhase: IdlePhase = 'return';
  private phaseAt: number;
  private lastCoffeeAt = -Infinity;
  private readonly traits: Traits;
  /** Whoever they turned toward for a moment, and until when. */
  glance: { dir: Dir; until: number; x: number; y: number } | null = null;
  private faceTarget: Character | null = null;
  private lastSweatAt = 0;
  private reaction: Reaction | null = null;
  private worked = false;
  private readonly bornAt: number;

  constructor(
    readonly sid: string,
    public project: string,
    home: Slot,
    desk: number | null,
    now: number,
    asleep: boolean,
    readonly parent: string | null = null,
    readonly role = '',
    public badge: string | null = null,
  ) {
    this.homeSlot = home;
    this.deskIndex = desk;
    this.bornAt = now;
    this.traits = traitsFor(sid);
    this.look = lookFor(sid, parent ? { kind: 'hire', type: role, team: badge ?? '' } : { kind: 'lead' });
    this.ownLook = this.look;
    this.palette = paletteOf(this.look, parent ? badge : null);
    this.lastEventAt = now;
    this.idleSince = asleep ? now - traitsFor(sid).sleepAfterMs : now;
    this.phaseAt = now;
    const seat = this.seat();
    this.foot = new Footing(asleep ? seat : DOOR);
    ({ x: this.x, y: this.y } = feet(this.foot.tile));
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
  private lastStretchAt = 0;

  private homeSlot: Slot;
  private deskIndex: number | null;

  /** Where this person sits (a desk seat for leads, a hire seat or standing spot for hires). */
  get home(): Slot { return this.homeSlot; }

  /** The lead's desk number, null for hires. */
  get desk(): number | null { return this.deskIndex; }

  seat(): Slot { return this.homeSlot; }

  /**
   * The office was rearranged: drop the current errand, appear at the new home and start over
   * from there. Whatever they were working on is picked up again on the next update.
   */
  relocate(home: Slot, desk: number | null, seated: boolean, sim: SimContext): void {
    sim.res.release(this.sid);
    sim.crowd.release(this.sid);
    this.homeSlot = home;
    this.deskIndex = desk;
    this.homeSeated = seated;
    this.foot.stop();
    this.foot.jumpTo(home, this);
    this.queuedFor = null;
    this.intent = null;
    this.job.clear();
    this.aside.drop();
    this.dir = home.face;
    this.seated = seated;
    if (this.idlePhase !== 'sleep' && this.idlePhase !== 'lunch' && this.idlePhase !== 'leave') this.idlePhase = 'return';
    if (!this.parent) this.coatHung = true;
  }

  displayName(): string { return this.title ?? this.project; }

  generatedLook(): Look { return this.ownLook; }

  /** A lead takes their project's look from the cast file; undefined puts back the generated one. Hires keep theirs. */
  applyChoice(choice: LookChoice | undefined): void {
    if (this.parent) return;
    const look = withChoice(this.ownLook, (this.choice = choice));
    if (look.key === this.look.key) return;
    this.look = look;
    this.palette = paletteOf(look, null);
  }

  currentTile(): Tile { return this.foot.tile; }

  /** Stands on this tile, or is walking there to stand. */
  takes(t: Tile): boolean {
    const end = this.foot.path.at(-1) ?? this.foot.tile;
    return (end.x === t.x && end.y === t.y) || (this.foot.tile.x === t.x && this.foot.tile.y === t.y);
  }

  /** The tile they step onto next, if walking. */
  nextStep(): Tile | null { return this.foot.path[0] ?? null; }

  /** The session was closed (SessionEnd hook): head home once the current work is done. */
  private ended = false;

  push(ev: AgentEvent, now: number): void {
    this.ended = endedAfter(this.ended, ev);
    if (ev.t === 'session_end') return;
    if (ev.t === 'prompt' && this.isAsleep()) this.wakeUp(now);
    this.lastEventAt = now;
    if (ev.t === 'say') this.lastReply = ev.text;
    if (ev.t === 'compact') this.compacted = true;
    if (ev.t === 'context') this.contextShare = ev.limit > 0 ? ev.used / ev.limit : 0;
    this.director.push(ev, now);
  }

  isWaiting(now: number): boolean { return this.director.isWaiting(now); }
  arrived(): boolean { return this.foot.path.length === 0 && this.foot.dest === null; }

  isAsleep(): boolean { return !this.intent && this.idlePhase === 'sleep'; }
  isUsing(station: string): boolean { return this.job.using === station && this.arrived(); }

  isAtCoffee(): boolean { return !this.intent && this.idlePhase === 'coffee' && this.arrived(); }

  /** Walking the forecourt to or from the bus (commute.ts drives it); off the office grid meanwhile. */
  street: StreetWalk | null = null;
  private streetAt = 0;
  /** The office clock (honours ?hour=), for the face and the daily rhythm. */
  private hour = 12;

  update(dt: number, now: number, sim: SimContext): void {
    if (now < this.hiddenUntil) return;
    if (this.street) return this.walkStreet(dt);
    this.hour = sim.hour;
    this.takeFlashes(now);
    const intent = this.director.update(now);
    if (intent !== this.intent) this.retarget(intent, now, sim);
    if (!this.makeWay(now, sim)) this.followBoss(now, sim);
    if (now >= this.pauseUntil) this.walk(dt, now, sim);
    else if (this.foot.placed) sim.crowd.place(this.sid, this.foot.tile);
    this.advanceInLine(now, sim);
    if (this.foot.path.length === 0 && !this.aside.active) this.settle(now, sim);
    if (!this.intent) this.idle(now, sim);
    this.faceConversation(now);
    this.fret(now);
  }

  private walkStreet(dt: number): void {
    const w = this.street!;
    if (w.done) return;
    if (w.from) ({ x: this.x, y: this.y } = pointFeet(w.from));
    w.from = undefined;
    const r = stepAlong(w, this, this.streetAt, WALK_TILES_PER_SEC * this.traits.pace * TILE * dt);
    ({ x: this.x, y: this.y } = r);
    this.streetAt = w.done ? 0 : r.next;
    this.foot.walked += r.moved;
    if (r.dir) this.dir = r.dir;
  }

  /** In through the street door from the forecourt. */
  enterBuilding(now: number): void {
    this.street = null;
    this.streetAt = 0;
    this.comeBack();
    this.lastEventAt = Math.max(this.lastEventAt, now);
  }

  /** Turn toward a point for a moment (a glance, or facing whoever is talking). */
  lookAt(x: number, y: number, ms: number, now: number): void {
    if (Math.abs(x - this.x) < 2 && Math.abs(y - this.y) < 2) return;
    this.glance = { dir: faceToward(this, { x, y }), until: now + ms, x, y };
  }

  /** Reports handed over to the boss (leads) or the lead (hires): they pile up on the desk. */
  reportsHandedIn = 0;
  private pauseUntil = 0;
  private queuedFor: SlotStation | null = null;

  /** End of a presentation: leave the paper on the desk and give a small bow before going back. */
  private handIn(now: number): void {
    this.reportsHandedIn += 1;
    this.reaction = { arms: 'hold', until: now + 700, bounce: false, bow: true };
    this.pauseUntil = now + 900;
    this.startPair('give', now);
    this.handedOver = now;
  }

  /** When this person last handed a report over (the office pairs it with the receiver). */
  handedOver = 0;

  private pair: PairMoment | null = null;

  /** Play one side of a two-person moment: handing over, receiving, or a high-five. */
  startPair(kind: PairKind, from: number, ms = 1100): void {
    this.pair = { kind, from, until: from + ms };
  }

  /** Back through the door from lunch. */
  private comeBack(): void {
    this.away = false;
    this.foot.stop();
    this.foot.jumpTo(DOOR, this);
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

  failStreak(): number { return this.director.failStreak(); }

  isHidden(now: number): boolean { return now < this.hiddenUntil || this.away || this.foot.atDoor; }

  /** Out of the office (lunch): not drawn, but still listening for work. */
  private away = false;
  private awaySince = 0;
  private lastLunchDay = '';

  isAway(): boolean { return this.away; }

  /** Small talk between idle colleagues: expressions only, the transcript has no words for it. */
  private chat: { text: string; until: number } | null = null;
  lastChatAt = -Infinity;

  sayIdly(text: string, ms: number, now: number): void {
    this.chat = { text, until: now + ms };
    this.lastChatAt = now;
  }

  isFree(now: number): boolean { return !this.intent && !this.isHidden(now) && !this.isAsleep() && this.arrived() && this.queuedFor === null; }

  /** Set by the office so nobody shares a name with someone already in. */
  givenName: string | null = null;

  /** A human first name for this worker, the same every time for the same session. */
  firstName(): string { return this.givenName ?? preferredName(this.sid); }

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
    const routed = intent ? routeFor(intent, this.turns++, (s) => (SLOTS[s]?.length ?? 0) > 0, (s) => sim.res.ahead(s), (s) => atCrowdCap(s, sim.res.inUse(s, this.sid))) : null;
    // Work that needs no place of its own (a short thought, a word) carries on where the last task
    // was done; anywhere else (a corridor, the lobby, a break) it is done back at the desk.
    const staying = routed === 'here' && this.atWorkStation();
    this.intent = intent;
    this.faceTarget = null;
    if (staying) return;
    this.queuedFor = this.bossVisit = null;
    this.job.clear();
    sim.res.release(this.sid);
    if (!intent || !routed) {
      this.idleSince = now;
      this.idlePhase = 'return';
      return;
    }
    this.worked = true;
    if (this.away) this.comeBack();
    if (!this.parent) this.coatHung = true;
    this.headFor(routed === 'here' ? 'desk' : routed, intent, now, sim);
  }

  /** Standing (not queueing) at the work station the last task sent them to. */
  private atWorkStation(): boolean { return this.workAt !== null && this.workAt !== 'desk' && this.workAt !== 'peer' && this.arrived() && !this.queuedFor && this.job.using === this.workAt; }

  private headFor(station: Exclude<StationId | SlotStation, 'here'>, intent: Intent, now: number, sim: SimContext): void {
    this.workAt = station;
    if (station === 'desk') return this.goTo(this.seat(), this.homeSeated, now);
    if (station === 'peer') return this.goNear(sim.locate(intent.target), now, sim);
    if (intent.act === 'report' && this.parent) return this.reportAtDesk(sim.locate(this.parent), now, sim);
    if (station === 'boss' && this.goToBoss(sim.bossAway?.() ?? null, now, sim)) return;
    this.claimAndGo(station, perches(station), now, sim);
  }

  /** The station in use and the idle errand under way (core/routes.ts, character-use.ts). */
  private readonly job = new Errand();
  private lastBreakAt = -Infinity;
  private breaksTaken = 0;
  private turns = 0;
  /** The place the current work was sent to (core/routes.ts). */
  private workAt: StationId | SlotStation | null = null;
  private compacted = false;
  private contextShare = 0;

  /** Leads only, after a real idle spell at their desk, now and then. */
  private wantsBreak(now: number): boolean {
    return breakDue({ lead: !this.parent, asleep: this.idlePhase === 'sleep', now, phaseAt: this.phaseAt, lastBreakAt: this.lastBreakAt, settleMs: this.traits.coffeeAfterMs });
  }

  /** A break chosen by the hour, the weather, the session and their own taste (core/routes.ts). */
  private takeBreak(now: number, sim: SimContext): void {
    const partner = sim.partnerFor?.(this, now);
    const option = pickBreak(
      { hour: sim.hour, weather: sim.weather, afterCompact: this.compacted, tired: this.contextShare >= TIRED_SHARE, partner: !!partner, free: (st) => sim.res.hasFree(st), favourite: this.traits.favourite },
      (hashString(`${this.sid}:break:${this.breaksTaken++}`) % 1000) / 1000,
    );
    this.lastBreakAt = now;
    if (!option) return;
    if (option.name === 'snack run') this.compacted = false;
    this.startErrand(option.steps, now, sim);
    if (option.pair) partner?.joinErrand(option.steps, now, sim);
  }

  /** Asked along by a colleague (the other ping-pong player). */
  joinErrand(steps: readonly Step[], now: number, sim: SimContext): void {
    if (!this.canJoin(now)) return;
    this.lastBreakAt = now;
    this.startErrand(steps, now, sim);
  }

  /** Free for a two-person break: an idle lead at their desk, awake or dozing (a game wakes them up). */
  canJoin(now: number): boolean {
    return !this.parent && !this.intent && !this.isHidden(now) && this.arrived() && !this.queuedFor && (this.idlePhase === 'sit' || this.idlePhase === 'sleep');
  }

  private startErrand(steps: readonly Step[], now: number, sim: SimContext, leaving = false): void {
    const first = this.job.start(steps, leaving);
    if (!first) return;
    this.idlePhase = 'break';
    this.phaseAt = now;
    this.claimAndGo(first.station, seatedAt(first.station, steps), now, sim);
  }

  /** At a stop of the errand: stay its time (the terrace empties when it rains), then on to the next. */
  private runErrand(now: number, sim: SimContext): void {
    if (this.queuedFor) return;
    const next = this.job.tick(now, (st) => st === 'terrace' && !terraceOpen(sim));
    if (this.job.coat !== null) this.coatHung = this.job.coat;
    if (next.kind === 'next') return this.claimAndGo(next.station, next.seated, now, sim);
    if (next.kind === 'stay') return;
    sim.res.release(this.sid);
    this.job.clear();
    this.idlePhase = next.leaving ? 'leave' : 'return';
    if (next.leaving) this.goTo({ ...DOOR, face: 'down' }, false, now);
  }

  /** How they look at the station they are using, once there (null for tool stations and while walking). */
  private usePoseNow(now: number): UsePose | null {
    return this.queuedFor || !this.arrived() ? null : this.job.pose(now, this.contextShare >= TIRED_SHARE);
  }

  /** Arrived where they are going to use something: settle onto a sofa or beanbag if it is one. */
  private arriveAt(station: SlotStation, now: number): void {
    this.job.arrive(now);
    if (!perches(station)) return;
    const p = perchOf({ ...this.foot.tile, face: this.dir });
    const at = feet(this.foot.tile);
    this.x = at.x + p.dx * TILE;
    this.y = at.y + p.dy * TILE;
    this.dir = p.face;
    this.seated = true;
  }

  /** What the person is doing beyond the pose, for the body animation (ping-pong, hanging a coat, small talk...). */
  activity(now: number): Activity | null {
    const pair = this.seated ? null : pairAt(this.pair, now);
    if (pair) return pair;
    const r = this.reaction && now < this.reaction.until ? this.reaction : null;
    if (r?.arms === 'cheer' && !r.bounce && !r.face) return 'stretch';
    const use = this.usePoseNow(now);
    if (use?.activity) return use.activity;
    if (this.chat && now < this.chat.until) return 'chat';
    return null;
  }

  /** Mouth moves: small talk, or speaking a reply where it is delivered. */
  isTalking(now: number): boolean {
    if (this.chat && now < this.chat.until) return true;
    const i = this.intent;
    return !!i && (i.act === 'speak' || i.act === 'message') && i.arrivedAt !== null;
  }

  private claimAndGo(station: SlotStation, seated: boolean, now: number, sim: SimContext): void {
    const claim = sim.res.claim(station, this.sid);
    if (!claim) return this.skipMissing(now);
    this.queuedFor = claim.waiting ? station : null;
    this.job.head(station);
    this.goTo(claim.slot, seated, now);
  }

  /** The station has no slots (its furniture is gone): skip it, and on the way out go straight to the door. */
  private skipMissing(now: number): void {
    const leaving = this.job.leaving;
    this.queuedFor = null;
    this.job.clear();
    if (leaving) this.walkOut(now);
  }

  private walkOut(now: number): void { this.idlePhase = 'leave'; this.goTo({ ...DOOR, face: 'down' }, false, now); }

  /** Waiting in line: step up as soon as it is our turn. */
  private advanceInLine(now: number, sim: SimContext): void {
    if (!this.queuedFor || !this.arrived()) return;
    const slot = sim.res.upgrade(this.queuedFor, this.sid);
    if (!slot) return;
    this.queuedFor = null;
    this.goTo(slot, this.job.using ? seatedAt(this.job.using, this.job.steps) : false, now);
  }

  /** Walk up to another coworker and face them; stay put if they are not in the office. */
  private goNear(other: Character | undefined, now: number, sim?: SimContext): void {
    if (!other || other === this) return;
    this.faceTarget = other;
    const best = spotBeside(other.currentTile(), this.foot.tile, (n) => sim?.occupied(n, this.sid) ?? false);
    if (best) this.goTo(best, false, now);
  }

  /** The boss tile an errand to the boss on foot set out for (boss-visit.ts); null at the desk. */
  private bossVisit: BossAt | null = null;
  /** At the street door with a hand up, waiting for the boss to come back in. */
  private handUp = false;

  private readonly aside = new GiveWay();

  /** Someone stepping out of the boss's way cannot get past: step aside as well. */
  askToo(push: BossPush): void { this.aside.askToo(push); }

  /** In the way of a boss who is held up: step aside, and go back to it once they are past (give-way.ts). True while aside. */
  private makeWay(now: number, sim: SimContext): boolean {
    const back = this.aside.step(this, this.foot, now, sim);
    if (this.aside.active) this.pauseUntil = 0;
    if (back && (!this.bossVisit || !this.goToBoss(sim.bossAway?.() ?? null, now, sim))) this.goTo(back.slot, back.seated, now);
    return this.aside.active;
  }

  /** On an errand to the boss: follow the boss on foot, or go back to the desk once they sit. */
  private followBoss(now: number, sim: SimContext): void {
    if (this.workAt !== 'boss' || !this.intent || (this.parent && this.intent.act === 'report')) return;
    const heading = this.foot.path.at(-1) ?? this.foot.tile;
    const step = nextVisit({ boss: sim.bossAway?.() ?? null, visiting: this.bossVisit, heading, presented: this.intent.arrivedAt !== null, heldByBoss: this.foot.heldByBoss(this.sid, now, sim) });
    if (step.kind === 'boss') this.goToBoss(step.at, now, sim);
    if (step.kind !== 'desk') return;
    this.bossVisit = null;
    this.claimAndGo('boss', false, now, sim);
  }

  /** Walk to a free tile beside the boss on foot, facing them; false (nowhere to stand) leaves the errand as it is. */
  private goToBoss(boss: BossAt | null, now: number, sim: SimContext): boolean {
    const here = boss && this.foot.heldByBoss(this.sid, now, sim) ? besideBoss(boss, this.foot.tile) : null;
    const spot = here ?? (boss && spotByBoss(boss, this.foot.tile, (t) => sim.occupied(t, this.sid)));
    if (!boss || !spot) return false;
    sim.res.release(this.sid);
    this.queuedFor = null;
    this.job.clear();
    this.bossVisit = boss;
    this.foot.yielding.blockedSince = null;
    this.goTo(spot, false, now, boss);
    return true;
  }

  /** A helper hands the report in at their lead's desk (not chasing the lead round the office). */
  private reportAtDesk(lead: Character | undefined, now: number, sim: SimContext): void {
    if (!lead) return;
    this.faceTarget = lead;
    const spot = spotAtDesk(lead.home, (t) => sim.occupied(t, this.sid));
    if (spot) this.goTo(spot, false, now);
  }

  /** Walk to a slot; round the boss at `boss`, when there is a way round, rather than through them. */
  private goTo(slot: Slot, seatedOnArrival: boolean, now: number, boss: Tile | null = null): void {
    this.aside.drop();
    if (this.foot.tile.x === slot.x && this.foot.tile.y === slot.y && this.foot.path.length === 0) {
      ({ x: this.x, y: this.y } = feet(this.foot.tile));
      this.dir = slot.face;
      this.seated = seatedOnArrival;
      if (this.job.using && !this.queuedFor) this.arriveAt(this.job.using, now);
      return;
    }
    this.seated = false;
    const round = boss && findPath(gridRound(boss), this.foot.tile, slot);
    const path = round ?? findPath(GRID, this.foot.tile, slot);
    this.foot.dest = { face: slot.face, seated: seatedOnArrival };
    const hopelesslyBehind = this.director.backlog() > 24 && path !== null && path.length > 8;
    if (!path || hopelesslyBehind) {
      this.effects.push({ kind: 'puff', x: this.x, y: this.y - 8, born: now });
      this.foot.path = [];
      this.foot.jumpTo(slot, this);
      this.effects.push({ kind: 'puff', x: this.x, y: this.y - 8, born: now });
      return;
    }
    if (boss && round) this.foot.goRound(round, boss);
    else this.foot.path = path;
  }

  private walk(dt: number, now: number, sim: SimContext): void {
    if (this.away) return this.foot.lift(this.sid, sim);
    const was = this.foot.tile;
    if (!this.foot.placed && !this.foot.stepOnto(this, sim)) return;
    if (this.foot.tile !== was) this.seated = false;
    const pxPerSec = WALK_TILES_PER_SEC * this.traits.pace * TILE;
    this.foot.walk(this, pxPerSec * this.director.speed() * dt, now, sim, pxPerSec * WALK_EASE_S);
  }

  /** Not going anywhere right now: standing at a spot, or waiting for someone to move. */
  isStillOrStuck(): boolean { return this.foot.stillOrStuck(); }

  /** Squeezed onto a tile someone already stands on: finish on the nearest free one instead. */
  private stepAside(now: number, sim: SimContext): void {
    const free = spotAside(this.foot.tile, (t) => sim.crowd.isOccupied(t, this.sid), this.bossVisit?.outside);
    if (free) this.goTo({ ...free, face: this.foot.dest!.face }, false, now);
  }

  private settle(now: number, sim: SimContext): void {
    if (this.foot.yielding.blockedSince !== null) return;
    if (this.foot.dest && this.foot.placed && sim.crowd.isOccupied(this.foot.tile, this.sid)) return this.stepAside(now, sim);
    if (this.foot.dest) {
      this.dir = this.foot.dest.face;
      this.seated = this.foot.dest.seated;
      this.foot.dest = null;
      if (this.seated && this.desk !== null && this.bootedAt === 0) this.bootedAt = now;
      if (this.job.using && !this.queuedFor) this.arriveAt(this.job.using, now);
    }
    this.handUp = waitsAtDoor({ boss: sim.bossAway?.() ?? null, visiting: this.bossVisit, act: this.act(), pending: this.intent?.pending.size ?? 0, backlog: this.director.backlog() });
    if (this.intent && this.intent.arrivedAt === null && !this.queuedFor && !this.handUp) this.director.arrive(now);
  }

  private idle(now: number, sim: SimContext): void {
    if (!this.arrived()) return;
    if (this.idlePhase === 'leave') {
      this.gone = true;
      return;
    }
    if (this.parent && this.subagentFinished(now)) return this.walkOut(now);
    if (!this.job.leaving && timeToLeave({ live: sim.live, ended: this.ended, quietMs: now - this.lastEventAt, leaveAfterMs: LEAVE_AFTER_MS })) {
      return this.headHome(now, sim);
    }
    switch (this.idlePhase) {
      case 'return':
        // A helper with nothing new to do may be done: give it a moment before walking back to the seat.
        if (this.parent && this.worked && now - this.idleSince < SUBAGENT_LINGER_MS * 2) return;
        this.idlePhase = 'sit';
        this.phaseAt = now;
        return this.goTo(this.seat(), this.homeSeated, now);
      case 'arrive': {
        const steps = ARRIVAL.filter((st) => sim.res.hasFree(st.station));
        if (steps.length === 0) this.coatHung = true;
        this.idlePhase = 'return';
        return this.startErrand(steps, now, sim);
      }
      case 'lunch':
        return this.awayForLunch(now);
      case 'sit':
        return this.atDesk(now, sim);
      case 'break':
        return this.runErrand(now, sim);
      case 'coffee':
        if (now - this.phaseAt > COFFEE_STAY_MS) {
          sim.res.release(this.sid);
          this.job.clear();
          this.lastCoffeeAt = now;
          this.idlePhase = 'return';
        }
        return;
      case 'sleep':
        // A long idle spell is not one long nap: now and then they get up for a break, then doze off again.
        if (this.wantsBreak(now)) this.takeBreak(now, sim);
        return;
      default:
        return;
    }
  }

  /** End of the day: fetch the coat from the rack on the way out (leads who hung one). */
  private headHome(now: number, sim: SimContext): void {
    sim.res.release(this.sid);
    if (!this.parent && this.coatHung && (SLOTS.coatrack?.length ?? 0) > 0) {
      return this.startErrand([{ station: 'coatrack', ms: 900 }], now, sim, true);
    }
    this.walkOut(now);
  }

  private awayForLunch(now: number): void {
    if (!this.away) {
      this.away = true;
      this.awaySince = now;
    } else if (now - this.awaySince > LUNCH_LENGTH_MS) {
      this.comeBack();
      this.idlePhase = 'return';
    }
  }

  /** Idle at the desk: lunch at lunchtime, coffee now and then, a break after a long idle spell, then a nap. */
  private atDesk(now: number, sim: SimContext): void {
    const lunch = this.parent || now - this.idleSince < LUNCH_AFTER_IDLE_MS ? null : lunchPlan(this.sid, sim.hour, this.lastLunchDay, (st) => sim.res.hasFree(st));
    if (lunch) {
      this.lastLunchDay = sceneDayKey();
      if (lunch !== 'out') return this.startErrand(lunch, now, sim);
      this.idlePhase = 'lunch';
      return this.goTo({ ...DOOR, face: 'down' }, false, now);
    }
    if (now - this.bornAt > STRETCH_EVERY_MS && now - this.lastStretchAt > STRETCH_EVERY_MS) {
      this.lastStretchAt = now;
      this.reaction = { arms: 'cheer', until: now + 1400, bounce: false };
    }
    if (now - this.lastCoffeeAt > coffeeCooldownMs(this.traits.coffeeCooldownMs, sim.hour) && now - this.phaseAt > this.traits.coffeeAfterMs) {
      this.idlePhase = 'coffee';
      this.phaseAt = now;
      return this.claimAndGo('coffee', false, now, sim);
    }
    if (this.wantsBreak(now)) return this.takeBreak(now, sim);
    if (now - this.idleSince > this.traits.sleepAfterMs) this.idlePhase = 'sleep';
  }

  private subagentFinished(now: number): boolean {
    return this.worked ? now - this.idleSince > SUBAGENT_LINGER_MS : now - this.bornAt > SUBAGENT_GIVE_UP_MS;
  }

  isSubagent(): boolean { return this.parent !== null; }

  private takeFlashes(now: number): void {
    for (const f of this.director.takeFlashes()) {
      this.effects.push({ kind: f.kind, x: this.x, y: this.y - 26, born: now });
      this.reaction = flashReaction(f.kind, now) ?? this.reaction;
    }
  }

  act(): Act | null { return this.intent?.act ?? null; }

  /** Where their current work takes them, while they are not there yet. */
  headingTo(): StationId | SlotStation | null { return this.intent && this.intent.arrivedAt === null ? this.workAt : null; }

  /** On foot right now: along a path or on the forecourt. */
  isWalking(): boolean { return (this.street !== null && !this.street.done) || this.foot.path.length > 0; }

  /** The station they queue for, once standing in its line. */
  inLineFor(): SlotStation | null { return this.queuedFor && this.arrived() ? this.queuedFor : null; }

  /** The face shows real state: see core/mood.ts. */
  private face(now: number, reacting: Reaction | null): Face {
    return faceFor({
      act: this.act(),
      waiting: this.isWaiting(now),
      failStreak: this.director.failStreak(),
      reaction: reacting?.face ?? null,
      asleep: this.isAsleep(),
      sessionMs: now - this.bornAt,
      hour: this.hour,
    });
  }

  private faceDir(walking: boolean, thinkingSeated: boolean, swivel: readonly Dir[], now: number): Dir {
    if (walking) return this.dir;
    if (this.glance && now < this.glance.until) return this.glance.dir;
    return thinkingSeated ? swivel[Math.floor(now / 1300) % 4]! : this.dir;
  }

  private fidget(now: number): { arms?: Arms; dir?: Dir } {
    if (!this.isFree(now) || this.isAtCoffee() || this.chat || this.job.using) return {};
    return fidgetFor(this.sid, now, this.seated);
  }

  pose(now: number): Pose {
    const walking = (this.street !== null && !this.street.done) || (this.foot.path.length > 0 && this.foot.yielding.blockedSince === null);
    const frame = Math.floor(now / 200) % 2;
    const reacting = this.reaction && now < this.reaction.until ? this.reaction : null;
    const idle = walking || reacting ? {} : this.fidget(now);
    const breathe = !walking && !this.seated && !reacting && Math.floor((now + (hashString(this.sid) % 2400)) / 1200) % 2 === 0 ? 1 : 0;
    const thinkingSeated = this.act() === 'think' && this.seated;
    const swivel: Dir[] = ['up', 'left', 'up', 'right'];
    return {
      dir: idle.dir && !(this.glance && now < this.glance.until) ? idle.dir : this.faceDir(walking, thinkingSeated, swivel, now),
      step: walking ? Math.floor(this.foot.walked / WALK_PX_PER_FRAME) % WALK_FRAMES : 0,
      moving: walking,
      seated: this.seated && !walking,
      arms: reacting?.arms ?? idle.arms ?? this.arms(walking, now),
      frame,
      headDown: this.isAsleep() || (reacting?.bow ?? false) || (this.usePoseNow(now)?.nap ?? false),
      lift: reacting?.bounce && frame === 0 ? 2 : breathe,
      blink: blinking(this.sid, now),
      face: this.face(now, reacting),
    };
  }

  private arms(walking: boolean, now: number): Arms {
    const sipping = this.idlePhase === 'sit' && now - this.lastCoffeeAt < 20_000;
    const use = walking ? null : this.usePoseNow(now);
    return bodyArms({ walking, act: this.act(), carry: this.job.carry, sipping, waiting: this.handUp || this.isWaiting(now), use: use?.arms ?? null, atCoffee: this.isAtCoffee(), seated: this.seated });
  }

  bubble(now: number): Bubble | null {
    return personBubble({
      intent: this.intent,
      waiting: this.isWaiting(now),
      queuedFor: this.queuedFor && this.arrived() ? this.queuedFor : null,
      asleep: this.isAsleep(),
      chat: this.chat && now < this.chat.until ? this.chat.text : null,
      hire: this.parent !== null,
      name: this.displayName(),
      now,
    });
  }

  card(): Card | null { return personCard(this.intent); }
}

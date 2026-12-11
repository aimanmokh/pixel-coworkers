import { Director, type Act, type FlashKind, type Intent } from '../core/director';
import { DESKS, DOOR, GRID, SLOTS, TILE, type Dir, type Slot, type SlotStation } from '../core/office';
import { findPath, type Tile } from '../core/path';
import type { AgentEvent } from '../core/types';
import { hashString, paletteFor, type Arms, type Palette, type Pose } from './person';

/** One coworker: a Director deciding what to do, plus a body that walks there and does it. */

const WALK_TILES_PER_SEC = 4.4;
const COFFEE_AFTER_MS = 20_000;
const COFFEE_STAY_MS = 9_000;
const SLEEP_AFTER_MS = 120_000;
const LEAVE_AFTER_MS = 30 * 60_000;

export interface Effect {
  readonly kind: FlashKind | 'puff';
  readonly x: number;
  readonly y: number;
  readonly born: number;
}

export interface Bubble {
  readonly kind: 'speak' | 'note' | 'think' | 'ask' | 'zzz' | 'tag';
  readonly text: string;
}

export interface Card {
  readonly kind: 'code' | 'term';
  readonly title: string;
  readonly lines: Intent['lines'];
  readonly output: readonly string[];
  readonly failed: boolean;
}

type IdlePhase = 'return' | 'sit' | 'coffee' | 'sleep' | 'leave';

interface Reaction {
  readonly arms: Arms;
  readonly until: number;
  readonly bounce: boolean;
}

/** Who stands where, so two coworkers don't share one spot when another is free. */
export class Reservations {
  private held = new Map<string, string>();

  claim(station: SlotStation, who: string): Slot {
    this.release(who);
    const slots = SLOTS[station];
    const free = slots.find((s) => !this.held.has(key(s))) ?? slots[hashString(who) % slots.length]!;
    this.held.set(key(free), who);
    return free;
  }

  release(who: string): void {
    for (const [k, v] of this.held) if (v === who) this.held.delete(k);
  }
}

const key = (t: Tile): string => `${t.x},${t.y}`;
const feet = (t: Tile): { x: number; y: number } => ({ x: t.x * TILE + 8, y: t.y * TILE + 14 });

export class Character {
  readonly palette: Palette;
  readonly director = new Director();
  readonly effects: Effect[] = [];
  x: number;
  y: number;
  dir: Dir = 'up';
  seated = false;
  gone = false;
  intent: Intent | null = null;
  lastEventAt: number;

  private tile: Tile;
  private path: Tile[] = [];
  private dest: { face: Dir; seated: boolean } | null = null;
  private walked = 0;
  private idleSince: number;
  private idlePhase: IdlePhase = 'return';
  private phaseAt: number;
  private hadCoffee = false;
  private reaction: Reaction | null = null;

  constructor(
    readonly sid: string,
    public project: string,
    readonly desk: number,
    now: number,
    asleep: boolean,
  ) {
    this.palette = paletteFor(sid);
    this.lastEventAt = now;
    this.idleSince = asleep ? now - SLEEP_AFTER_MS : now;
    this.phaseAt = now;
    const seat = this.seat();
    this.tile = asleep ? seat : DOOR;
    ({ x: this.x, y: this.y } = feet(this.tile));
    if (asleep) {
      this.seated = true;
      this.idlePhase = 'sleep';
    }
  }

  seat(): Slot {
    return DESKS[this.desk]!.seat;
  }

  push(ev: AgentEvent, now: number): void {
    this.lastEventAt = now;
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

  update(dt: number, now: number, res: Reservations, live: boolean): void {
    this.takeFlashes(now);
    const intent = this.director.update(now);
    if (intent !== this.intent) this.retarget(intent, now, res);
    this.walk(dt);
    if (this.path.length === 0) this.settle(now);
    if (!this.intent) this.idle(now, res, live);
  }

  private retarget(intent: Intent | null, now: number, res: Reservations): void {
    this.intent = intent;
    res.release(this.sid);
    if (!intent) {
      this.idleSince = now;
      this.idlePhase = 'return';
      this.hadCoffee = false;
      return;
    }
    if (intent.station === 'here') return;
    if (intent.station === 'desk') return this.goTo(this.seat(), true, now);
    this.goTo(res.claim(intent.station, this.sid), false, now);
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
    if (!path || (this.director.speed() >= 3 && path.length > 5)) {
      this.effects.push({ kind: 'puff', x: this.x, y: this.y - 8, born: now });
      this.tile = slot;
      ({ x: this.x, y: this.y } = feet(slot));
      this.path = [];
      this.effects.push({ kind: 'puff', x: this.x, y: this.y - 8, born: now });
      return;
    }
    this.path = path;
  }

  private walk(dt: number): void {
    let budget = WALK_TILES_PER_SEC * TILE * this.director.speed() * dt;
    while (budget > 0 && this.path.length > 0) {
      const next = feet(this.path[0]!);
      const dx = next.x - this.x;
      const dy = next.y - this.y;
      const dist = Math.hypot(dx, dy);
      if (Math.abs(dx) > Math.abs(dy)) this.dir = dx > 0 ? 'right' : 'left';
      else if (dy !== 0) this.dir = dy > 0 ? 'down' : 'up';
      if (dist <= budget) {
        this.x = next.x;
        this.y = next.y;
        this.tile = this.path.shift()!;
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

  private settle(now: number): void {
    if (this.dest) {
      this.dir = this.dest.face;
      this.seated = this.dest.seated;
      this.dest = null;
    }
    if (this.intent && this.intent.arrivedAt === null) this.director.arrive(now);
  }

  private idle(now: number, res: Reservations, live: boolean): void {
    if (!this.arrived()) return;
    if (this.idlePhase === 'leave') {
      this.gone = true;
      return;
    }
    if (live && now - this.lastEventAt > LEAVE_AFTER_MS) {
      this.idlePhase = 'leave';
      return this.goTo({ ...DOOR, face: 'down' }, false, now);
    }
    switch (this.idlePhase) {
      case 'return':
        this.idlePhase = 'sit';
        this.phaseAt = now;
        return this.goTo(this.seat(), true, now);
      case 'sit':
        if (!this.hadCoffee && now - this.phaseAt > COFFEE_AFTER_MS) {
          this.idlePhase = 'coffee';
          this.phaseAt = now;
          return this.goTo(res.claim('coffee', this.sid), false, now);
        }
        if (now - this.idleSince > SLEEP_AFTER_MS) this.idlePhase = 'sleep';
        return;
      case 'coffee':
        if (now - this.phaseAt > COFFEE_STAY_MS) {
          res.release(this.sid);
          this.hadCoffee = true;
          this.idlePhase = 'return';
        }
        return;
      default:
        return;
    }
  }

  private takeFlashes(now: number): void {
    for (const f of this.director.takeFlashes()) {
      this.effects.push({ kind: f.kind, x: this.x, y: this.y - 26, born: now });
      if (f.kind === 'pass') this.reaction = { arms: 'cheer', until: now + 900, bounce: true };
      if (f.kind === 'fail' || f.kind === 'error') this.reaction = { arms: 'facepalm', until: now + 1100, bounce: false };
    }
  }

  act(): Act | null {
    return this.intent?.act ?? null;
  }

  pose(now: number): Pose {
    const walking = this.path.length > 0;
    const frame = Math.floor(now / 200) % 2;
    const reacting = this.reaction && now < this.reaction.until ? this.reaction : null;
    const thinkingSeated = this.act() === 'think' && this.seated;
    const swivel: Dir[] = ['up', 'left', 'up', 'right'];
    return {
      dir: thinkingSeated && !walking ? swivel[Math.floor(now / 1300) % 4]! : this.dir,
      step: walking ? Math.floor(this.walked / 4) % 4 : 0,
      seated: this.seated && !walking,
      arms: reacting?.arms ?? this.arms(walking, now),
      frame,
      headDown: this.isAsleep(),
      lift: reacting?.bounce && frame === 0 ? 2 : 0,
      blink: (now + (hashString(this.sid) % 3000)) % 3600 < 130,
    };
  }

  private arms(walking: boolean, now: number): Arms {
    const act = this.act();
    if (walking) {
      if (act === 'archive') return 'box';
      if (act === 'report') return 'hold';
      if (!act && this.idlePhase === 'sit' && this.hadCoffee) return 'cup';
      return 'swing';
    }
    if (this.isWaiting(now)) return 'raise';
    if (!act) return this.isAtCoffee() ? 'cup' : 'down';
    const byAct: Readonly<Record<Act, Arms>> = {
      read: 'folder',
      type: 'type',
      bash: 'type',
      browse: 'reach',
      skill: 'hold',
      plan: 'write',
      delegate: 'write',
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
    if (!i) return this.isAsleep() ? { kind: 'zzz', text: 'z z z' } : null;
    if (i.arrivedAt === null && i.station !== 'here') return null;
    const counted = i.count > 1 ? `${i.label}  ×${i.count}` : i.label;
    switch (i.act) {
      case 'speak':
        return { kind: 'speak', text: i.text };
      case 'note':
        return { kind: 'note', text: i.text };
      case 'think':
        return { kind: 'think', text: '' };
      case 'report':
        return { kind: 'speak', text: 'Done, boss.' };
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

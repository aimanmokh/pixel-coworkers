import { perchOf } from '../core/affordances';
import { blinking } from '../core/mood';
import type { Crowd } from '../core/crowd';
import { TILE, type Dir } from '../core/office';
import type { Tile } from '../core/path';
import { dogInReach, nearTiles, pickAction, promptText, type BossAction, type BossStation, type Surroundings } from './boss-interact';
import { BODY_R } from './boss-motion';
import { facingFor, heldVector, isSteerKey } from './boss-steer';
import { BossWalker, type BossFloor } from './boss-walk';
import { WALK_FRAMES, WALK_PX_PER_FRAME } from './character-pace';
import { BOSS_ID } from './character-walk';
import type { BossPush } from './give-way';
import type { Arms, Pose } from './person';

/**
 * Walk as Boss, without the page: the mode, the keys held, clicks to walk, E to act, and what the
 * scene draws of the boss on foot. Purely local: nothing here reaches Claude Code or the server,
 * and the boss sits back at the desk on reload.
 */

/** What the boss needs of a coworker (a Character). */
export interface Coworker {
  readonly sid: string;
  readonly x: number;
  readonly y: number;
  currentTile(): Tile;
  isWaiting(now: number): boolean;
  isHidden(now: number): boolean;
  lookAt(x: number, y: number, ms: number, now: number): void;
}

/** The boss on foot as the scene draws it (iso-boss.ts). */
export interface BossView {
  readonly x: number;
  readonly y: number;
  readonly pose: Pose;
  /** Where a click sent the boss: a marker on the floor. */
  readonly goal: Tile | null;
  /** "E: …" over the boss's head, when E would do something. */
  readonly prompt: string | null;
}

/** Coworkers within this of the boss walking past glance up. */
const GLANCE_PX = 1.6 * TILE;
const GLANCE_MS = 900;
/** Each coworker glances at most this often. */
const GLANCE_EVERY_MS = 8000;

const USE_ARMS: Readonly<Record<BossStation, Arms>> = { coffee: 'cup', board: 'write', lounge: 'folder', tv: 'cup' };
const norm = (key: string): string => (key.length === 1 ? key.toLowerCase() : key);

export class BossSession {
  active = false;
  readonly walker: BossWalker;
  private readonly held = new Set<string>();
  private shift = false;
  /** The click walk under way was asked for at a run. */
  private runThere = false;
  private readonly glancedAt = new Map<string, number>();

  constructor(
    private readonly floor: BossFloor,
    private readonly crowd: Crowd,
    private readonly slots: () => Surroundings['slots'],
    /** Where the office dog is (tiles, fractional), for E: pet dog. */
    private readonly dog: () => { readonly x: number; readonly y: number } | null = () => null,
  ) {
    this.walker = new BossWalker(floor, crowd);
  }

  toggle(): boolean {
    this.setActive(!this.active);
    return this.active;
  }

  /** On: the boss gets up from the desk. Off: back to the desk to sit. */
  setActive(on: boolean): void {
    if (on === this.active) return;
    this.active = on;
    this.held.clear();
    if (on) this.walker.standUp();
    else this.walker.goSit();
  }

  /** A key went down: true if it steers the boss (only in the mode). */
  press(key: string): boolean {
    if (!this.active || !isSteerKey(key)) return false;
    this.held.add(norm(key));
    return true;
  }

  release(key: string): void {
    this.held.delete(norm(key));
  }

  releaseAll(): void {
    this.held.clear();
    this.shift = false;
  }

  /** Shift held: run instead of walk. */
  setShift(down: boolean): void {
    this.shift = down;
  }

  /** A click on the floor: walk there, or run. */
  click(tile: Tile, run = false): boolean {
    this.runThere = run;
    return this.active && this.walker.walkTo(tile);
  }

  /** What E would do now (in the mode, not on a click walk), or null. */
  action(now: number, people: readonly Coworker[]): BossAction | null {
    return this.found(now, people)?.action ?? null;
  }

  prompt(now: number, people: readonly Coworker[]): string | null {
    const a = this.action(now, people);
    return a ? promptText(a) : null;
  }

  /** E: do the boss's part of the action (sit, use, turn to the agent or the dog); the page opens the drawer or pets the dog. */
  act(now: number, people: readonly Coworker[]): BossAction | null {
    const a = this.action(now, people);
    if (!a) return null;
    if (a.kind === 'sit') this.walker.sit();
    else if (a.kind === 'use') this.use(a.station, a.face, now, this.found(now, people)!.tile);
    else if (a.kind === 'pet') this.turnToPoint(this.dog());
    else this.turnTo(people.find((p) => p.sid === a.sid));
    return a;
  }

  tick(dt: number, now: number, people: readonly Coworker[]): void {
    const w = this.walker;
    const v = this.active ? heldVector(this.held) : null;
    w.running = this.active && (this.shift || (v === null && this.runThere));
    if (v && w.standUp()) w.drive(v, dt);
    else w.update(dt, now);
    w.rescue();
    if (!v) w.settle();
    if (this.walker.isMoving()) this.glances(now, people);
  }

  /** The scene point the camera follows in the mode (the boss's feet), else null. */
  followPoint(): { x: number; y: number } | null {
    return this.active ? { x: this.walker.x, y: this.walker.y } : null;
  }

  /** Where agents coming to see the boss go: the boss's tile while on foot in the mode, null while seated or heading back to the desk. */
  away(): Tile | null {
    return this.active && !this.walker.seated ? { ...this.walker.tile } : null;
  }

  /** The way ahead that people are asked to clear, while someone holds the boss up (give-way.ts), else null. */
  push(): BossPush | null {
    return this.walker.push();
  }

  /** Where the boss stands (tiles, fractional) while on foot in the mode, else null: the petted dog follows this. */
  onFoot(): { x: number; y: number } | null {
    return this.active && !this.walker.seated ? this.walker.pos() : null;
  }

  /** Does the boss hold this tile (for agents choosing where to stand)? */
  holds(t: Tile): boolean {
    return this.walker.holds(t);
  }

  /** The boss on foot for the scene, or null while seated at the desk (drawn the classic way). */
  view(now: number, people: readonly Coworker[]): BossView | null {
    const w = this.walker;
    if (w.seated) return null;
    return { x: w.x, y: w.y, pose: this.pose(now), goal: w.goal, prompt: this.prompt(now, people) };
  }

  /**
   * The action E would take and the tile it is taken from: the tile under the boss's feet, else
   * one the body reaches into (free, or the boss's own), nearest first. An agent reached from any
   * of those tiles comes before the dog, the chair or the furniture.
   */
  private found(now: number, people: readonly Coworker[]): { action: BossAction; tile: Tile } | null {
    const w = this.walker;
    if (!this.active || w.seated || w.isBusy()) return null;
    const near = people.filter((p) => !p.isHidden(now)).map((p) => ({ sid: p.sid, tile: p.currentTile(), waiting: p.isWaiting(now) }));
    const dog = this.dog();
    const wall = (x: number, y: number): boolean => this.floor.wall?.(x, y) ?? false;
    const base = { people: near, seat: this.floor.seat(), slots: this.slots(), dogInReach: dog !== null && dogInReach(w.pos(), dog, wall) };
    const free = (t: Tile): boolean => w.holds(t) || (this.floor.passable(t) && !this.crowd.isOccupied(t, BOSS_ID));
    const found = nearTiles(w.pos(), BODY_R)
      .filter(free)
      .flatMap((tile) => {
        const action = pickAction({ ...base, tile });
        return action ? [{ action, tile }] : [];
      });
    return found.find((f) => f.action.kind === 'talk' || f.action.kind === 'answer') ?? found[0] ?? null;
  }

  private use(station: BossStation, face: Dir, now: number, at: Tile): void {
    if (!this.walker.placeOn(at)) return;
    if (station !== 'lounge' && station !== 'tv') return this.walker.startUse(station, face, now);
    const p = perchOf({ ...this.walker.tile, face });
    this.walker.startUse(station, p.face, now, { dx: p.dx, dy: p.dy });
  }

  private turnTo(p: Coworker | undefined): void {
    if (!p) return;
    const dx = p.x - this.walker.x;
    const dy = p.y - this.walker.y;
    this.walker.face(facingFor({ x: dx, y: dy }, this.walker.dir));
  }

  private turnToPoint(p: { readonly x: number; readonly y: number } | null): void {
    if (!p) return;
    const at = this.walker.pos();
    this.walker.face(facingFor({ x: p.x - at.x, y: p.y - at.y }, this.walker.dir));
  }

  /** Coworkers the boss walks past look up for a moment, without leaving what they do. */
  private glances(now: number, people: readonly Coworker[]): void {
    const { x, y } = this.walker;
    for (const p of people) {
      if (p.isHidden(now) || Math.hypot(p.x - x, p.y - y) > GLANCE_PX) continue;
      if (now - (this.glancedAt.get(p.sid) ?? -Infinity) < GLANCE_EVERY_MS) continue;
      this.glancedAt.set(p.sid, now);
      p.lookAt(x, y, GLANCE_MS, now);
    }
  }

  private pose(now: number): Pose {
    const w = this.walker;
    const moving = w.isMoving();
    const use = w.use ? USE_ARMS[w.use.station] : null;
    return {
      dir: w.dir,
      step: moving ? Math.floor(w.walked / WALK_PX_PER_FRAME) % WALK_FRAMES : 0,
      moving,
      running: moving && w.running,
      seated: !moving && w.use?.perch != null,
      arms: moving ? 'swing' : (use ?? 'down'),
      frame: Math.floor(now / 200) % 2,
      headDown: false,
      lift: 0,
      blink: blinking('boss', now),
      face: 'neutral',
    };
  }
}

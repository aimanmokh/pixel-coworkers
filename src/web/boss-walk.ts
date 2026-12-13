import type { Crowd } from '../core/crowd';
import { nearestFree } from '../core/occupancy';
import { TILE, type Dir } from '../core/office';
import { findPath, type Grid, type Tile } from '../core/path';
import type { BossStation } from './boss-interact';
import { feet } from './character-geometry';
import { WALK_TILES_PER_SEC } from './character-pace';
import { BOSS_ID } from './character-walk';

/**
 * The boss on foot (Walk as Boss): one tile in the crowd like everyone else, walking a found path
 * (a click) or one tile at a time (the keys), claiming each tile before stepping in, so the boss
 * never walks through anyone and nobody walks through the boss. Seated at the boss desk, the boss
 * holds no tile and is drawn the classic way (iso.ts).
 */

export interface BossFloor {
  readonly grid: Grid;
  /** May walk onto: open floor that is not a chair. */
  passable(t: Tile): boolean;
  /** May stop on: passable, and not a doorway or another tile nobody waits on. */
  standable(t: Tile): boolean;
  /** The boss chair. */
  seat(): Tile;
}

/** What the boss is using after an E: the station, the way they face, and a perch offset (a sofa). */
export interface BossUse {
  readonly station: BossStation;
  readonly since: number;
  readonly perch: { readonly dx: number; readonly dy: number } | null;
}

const SPEED_PX = WALK_TILES_PER_SEC * TILE;
/** Held up this long on a click walk: look for another way round the one in the way. */
const REROUTE_MS = 900;
/** A detour may be this many tiles longer than the way that is blocked. */
const DETOUR_SLACK = 8;
/** How far from a clicked tile to look for somewhere to stand. */
const CLICK_REACH = 3;

const same = (a: Tile, b: Tile): boolean => a.x === b.x && a.y === b.y;

export class BossWalker {
  tile: Tile;
  x: number;
  y: number;
  dir: Dir = 'down';
  /** World px walked, for the walk cycle. */
  walked = 0;
  seated = true;
  /** Where a click sent the boss (the marker), null for key steps. */
  goal: Tile | null = null;
  use: BossUse | null = null;
  blockedSince: number | null = null;
  private path: Tile[] = [];
  private stepping = false;
  private sitAtEnd = false;

  constructor(
    private readonly floor: BossFloor,
    private readonly crowd: Crowd,
  ) {
    this.tile = floor.seat();
    ({ x: this.x, y: this.y } = feet(this.tile));
  }

  /** Walking or about to step. */
  isBusy(): boolean {
    return this.stepping || this.path.length > 0;
  }

  /** On the way and not held up: the walk cycle plays. */
  isMoving(): boolean {
    return this.isBusy() && this.blockedSince === null;
  }

  /** The tiles the boss holds: where they stand, and the one they are stepping into. */
  holds(t: Tile): boolean {
    if (this.seated) return false;
    return same(this.tile, t) || (this.stepping && this.path[0] !== undefined && same(this.path[0], t));
  }

  /** Get up from the desk onto the nearest free tile beside the chair. False if there is none. */
  standUp(): boolean {
    if (!this.seated) return true;
    const spot = this.freeNear(this.floor.seat(), 2);
    if (!spot) return false;
    this.crowd.place(BOSS_ID, spot);
    this.placeAt(spot);
    this.seated = false;
    this.dir = 'down';
    return true;
  }

  /** Sit down at the boss desk (from wherever the boss is: E next to the chair, or the end of the walk back). */
  sit(): void {
    this.crowd.release(BOSS_ID);
    this.halt();
    this.path = [];
    this.stepping = false;
    this.seated = true;
    this.placeAt(this.floor.seat());
  }

  /** Walk to (near) a tile along the path grid. False if there is nowhere to stand there or no way. */
  walkTo(target: Tile, sitAtEnd = false): boolean {
    if (!this.standUp()) return false;
    const spot = this.freeNear(target, CLICK_REACH);
    const from = this.stepping ? this.path[0]! : this.tile;
    const way = spot ? findPath(this.paths(), from, spot) : null;
    if (!spot || !way) return false;
    this.stopUsing();
    this.path = this.stepping ? [from, ...way] : way;
    this.goal = this.path.length > 0 ? spot : null;
    this.sitAtEnd = sitAtEnd;
    return true;
  }

  /** Walk back to the desk and sit down; straight into the chair if there is no way. */
  goSit(): void {
    if (this.seated) return;
    const beside = this.freeNear(this.floor.seat(), 2);
    if (!beside || (!same(beside, this.tile) && !this.walkTo(beside, true))) return this.sit();
    if (same(beside, this.tile) && !this.stepping) this.sit();
  }

  /** One key step to a neighbouring tile (only between steps). */
  stepTo(next: Tile): void {
    if (this.isBusy() || this.seated) return;
    this.stopUsing();
    this.goal = null;
    this.sitAtEnd = false;
    this.path = [next];
  }

  /** Use a station from where the boss stands: face it, and settle onto it if it is a seat. */
  startUse(station: BossStation, face: Dir, now: number, perch: BossUse['perch'] = null): void {
    this.halt();
    this.dir = face;
    this.use = { station, since: now, perch };
    if (perch) {
      this.x += perch.dx * TILE;
      this.y += perch.dy * TILE;
    }
  }

  face(dir: Dir): void {
    this.dir = dir;
  }

  update(dt: number, now: number): void {
    let left = SPEED_PX * dt;
    while (left > 0 && this.path.length > 0) {
      const target = this.path[0]!;
      if (!this.stepping && !this.claim(target, now)) return;
      this.stepping = true;
      left = this.moveToward(target, left);
      if (left < 0) return;
      this.arrive(target);
    }
  }

  /** On a doorway or another no-wait tile with nowhere to go: step off it. */
  settle(): void {
    if (this.seated || this.isBusy() || this.floor.standable(this.tile)) return;
    const spot = this.freeNear(this.tile, 4);
    if (spot) this.walkTo(spot);
  }

  /** Put back on open floor after the layout changed under the boss. */
  rescue(): void {
    if (this.seated || this.floor.passable(this.tile)) return;
    const spot = this.freeNear(this.tile, 8);
    if (!spot) return this.sit();
    this.halt();
    this.crowd.place(BOSS_ID, spot);
    this.placeAt(spot);
  }

  /** Move toward a tile's feet point; returns the budget left, or -1 if it ran out on the way. */
  private moveToward(target: Tile, budget: number): number {
    const next = feet(target);
    const dx = next.x - this.x;
    const dy = next.y - this.y;
    const dist = Math.hypot(dx, dy);
    if (Math.abs(dx) > Math.abs(dy)) this.dir = dx > 0 ? 'right' : 'left';
    else if (dy !== 0) this.dir = dy > 0 ? 'down' : 'up';
    const step = Math.min(dist, budget);
    if (dist > 0) {
      this.x += (dx / dist) * step;
      this.y += (dy / dist) * step;
    }
    this.walked += step;
    return step < dist ? -1 : budget - step;
  }

  private arrive(target: Tile): void {
    this.placeAt(target);
    this.path.shift();
    this.crowd.arrive(BOSS_ID, target);
    this.stepping = false;
    if (this.path.length > 0) return;
    this.goal = null;
    if (this.sitAtEnd) this.sit();
  }

  /** Claim the next tile; held up, a click walk looks for a way round everyone in the way after a moment. */
  private claim(target: Tile, now: number): boolean {
    if (this.crowd.tryStep(BOSS_ID, target)) {
      this.blockedSince = null;
      return true;
    }
    this.blockedSince ??= now;
    if (!this.goal || now - this.blockedSince < REROUTE_MS) return false;
    const base = this.paths();
    const taken = (x: number, y: number): boolean => (x === target.x && y === target.y) || this.crowd.isOccupied({ x, y }, BOSS_ID);
    const detour = findPath({ ...base, blocked: (x, y) => base.blocked(x, y) || taken(x, y) }, this.tile, this.goal);
    if (detour && detour.length > 0 && detour.length <= this.path.length + DETOUR_SLACK) this.path = detour;
    this.blockedSince = now;
    return false;
  }

  /** The path grid for the boss: walls and furniture, and the chairs too. */
  private paths(): Grid {
    return { ...this.floor.grid, blocked: (x, y) => !this.floor.passable({ x, y }) };
  }

  /** The nearest free tile to stand on near `t` (the boss's own tile counts as free). */
  private freeNear(t: Tile, reach: number): Tile | null {
    return nearestFree(t, (n) => !this.floor.standable(n), (n) => this.crowd.isOccupied(n, BOSS_ID), reach);
  }

  private placeAt(t: Tile): void {
    this.tile = t;
    ({ x: this.x, y: this.y } = feet(t));
  }

  private stopUsing(): void {
    if (!this.use) return;
    this.use = null;
    ({ x: this.x, y: this.y } = feet(this.tile));
  }

  private halt(): void {
    this.stopUsing();
    this.path = this.stepping ? [this.path[0]!] : [];
    this.goal = null;
    this.sitAtEnd = false;
    this.blockedSince = null;
  }
}

import type { Crowd } from '../core/crowd';
import { nearestFree } from '../core/occupancy';
import { TILE, type Dir } from '../core/office';
import { findPath, type Grid, type Tile } from '../core/path';
import { nearTiles, type BossStation } from './boss-interact';
import { BODY_R, slide, stringPull, type Point, type Solid } from './boss-motion';
import { facingFor } from './boss-steer';
import { RUN_TILES_PER_SEC, WALK_TILES_PER_SEC } from './character-pace';
import { BOSS_ID } from './character-walk';
import type { BossPush } from './give-way';

/**
 * The boss on foot (Walk as Boss): a body that moves smoothly anywhere on the floor (boss-motion.ts),
 * steered by the keys or walking a click along a string-pulled path, while still holding the tile
 * under its feet in the crowd like everyone else, so nobody walks through the boss and the boss
 * walks through nobody. Seated at the boss desk, the boss holds no tile and is drawn the classic
 * way (iso.ts). Positions: `x`, `y` are world px as characters store them (feet), tile centre =
 * feet(tile).
 */

export interface BossFloor {
  readonly grid: Grid;
  /** May walk onto: open floor that is not a chair. */
  passable(t: Tile): boolean;
  /** May stop on: passable, and not a doorway or another tile nobody waits on. */
  standable(t: Tile): boolean;
  /** The boss chair. */
  seat(): Tile;
  /** A wall stands on this tile (the boss cannot reach the dog through it); none when absent. */
  wall?(x: number, y: number): boolean;
  /** Shut just now (a vehicle is on this bit of the zebra): the boss waits, or slides along it. */
  shut?(x: number, y: number): boolean;
  /** People who hold no tile (passers-by outside, tiles, fractional): the boss goes round them. */
  others?(): readonly Point[];
}

/** What the boss is using after an E: the station, the way they face, and a perch offset (a sofa). */
export interface BossUse {
  readonly station: BossStation;
  readonly since: number;
  readonly perch: { readonly dx: number; readonly dy: number } | null;
}

/** Held up this long on a click walk: look for another way round the one in the way. */
const REROUTE_MS = 900;
/** Held up this long on the walk back to the desk: slip into the chair anyway (never leave it empty). */
const SIT_GIVE_UP_MS = 3000;
/** Someone still on the clicked tile after this long: stop next to them. */
const STOP_SHORT_MS = 1500;
/** A detour may be this many tiles longer than the way that is blocked. */
const DETOUR_SLACK = 8;
/** Held up by someone this long (keys down or on a click walk): they are asked to make way. */
const ASK_MS = 300;
/** How far ahead the way asked for reaches, in tiles: along a click walk, and the way the keys point. */
const ASK_AHEAD = 8;
const KEYS_AHEAD = 3;
/** Brushing a tile's edge by less than this is not being over it, in tiles. */
const TOUCH = 0.01;
/** The way ahead is sampled this finely, in tiles. */
const AHEAD_STEP = 0.25;
/** How far from a clicked tile to look for somewhere to stand. */
const CLICK_REACH = 3;
/** Moving less than this (tiles) in a frame is standing still: no walk cycle. */
const STILL = 1e-4;
/** Passers-by within this are steered round, in tiles (either axis). */
const NEARBY = 1.5;
/** World y of a tile-space point (feet sit 6 px below the floor point, as in feet()). */
const FEET_DY = 6;

const same = (a: Tile, b: Tile): boolean => a.x === b.x && a.y === b.y;
const centre = (t: Tile): Point => ({ x: t.x + 0.5, y: t.y + 0.5 });
const tileOf = (p: Point): Tile => ({ x: Math.floor(p.x), y: Math.floor(p.y) });

/** A Solid that asks each tile once (line-of-sight checks ask the same few tiles many times). */
export function memo(solid: Solid, { w, origin = { x: 0, y: 0 } }: Grid): Solid {
  const seen = new Map<number, boolean>();
  return (x, y) => {
    const k = (y - origin.y + 2) * (w + 4) + (x - origin.x + 2);
    const hit = seen.get(k);
    if (hit !== undefined) return hit;
    const v = solid(x, y);
    seen.set(k, v);
    return v;
  };
}

export class BossWalker {
  tile: Tile;
  x = 0;
  y = 0;
  dir: Dir = 'down';
  /** World px walked, for the walk cycle. */
  walked = 0;
  seated = true;
  /** At a run (Shift) instead of everyone's walking pace. */
  running = false;
  /** Where a click sent the boss (the marker), null for key walking. */
  goal: Tile | null = null;
  use: BossUse | null = null;
  blockedSince: number | null = null;
  /** Moved on the last frame: the walk cycle plays. */
  private moved = false;
  /** The click walk still to go: points in tiles, string-pulled. */
  private route: Point[] = [];
  private sitAtEnd = false;
  /** Held up since (not reset by a reroute), for giving up on the walk back to the chair. */
  private stuckSince: number | null = null;
  /** How long the boss has been trying to walk and getting nowhere, in ms, and the keys' heading then (null: a click walk). */
  private heldMs = 0;
  private heading: Point | null = null;
  /** Where the boss stood before perching on a seat. */
  private rest: { x: number; y: number } | null = null;

  constructor(
    private readonly floor: BossFloor,
    private readonly crowd: Crowd,
  ) {
    this.tile = floor.seat();
    this.setPos(centre(this.tile));
  }

  /** On a click walk. */
  isBusy(): boolean {
    return this.route.length > 0;
  }

  /** Tiles a second. */
  private pace(): number {
    return this.running ? RUN_TILES_PER_SEC : WALK_TILES_PER_SEC;
  }

  isMoving(): boolean {
    return this.moved;
  }

  /** Where the boss stands, in tiles (fractional). */
  pos(): Point {
    return { x: this.x / TILE, y: (this.y - FEET_DY) / TILE };
  }

  /** The tile the boss holds: the one under their feet. */
  holds(t: Tile): boolean {
    return !this.seated && same(this.tile, t);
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
    this.seated = true;
    this.placeAt(this.floor.seat());
  }

  /** Walk to (near) a tile, straight where nothing is in the way. False if there is nowhere to stand there or no way. */
  walkTo(target: Tile, sitAtEnd = false): boolean {
    if (!this.standUp()) return false;
    const spot = this.freeNear(target, CLICK_REACH);
    const route = spot ? this.plan(spot, false) : null;
    if (!spot || !route) return false;
    this.halt();
    this.route = route;
    this.goal = route.length > 0 ? spot : null;
    this.sitAtEnd = sitAtEnd;
    return true;
  }

  /** Walk back to the desk and sit down; straight into the chair if there is no way. */
  goSit(): void {
    if (this.seated) return;
    const beside = this.freeNear(this.floor.seat(), 2);
    if (!beside || same(beside, this.tile) || !this.walkTo(beside, true)) this.sit();
  }

  /** Key walking: one frame along a floor-grid unit vector (null: stand still). Ends a click walk. */
  drive(v: Point | null, dt: number): void {
    if (this.seated || !v) {
      this.moved = false;
      this.heldMs = 0;
      return;
    }
    const held = this.heldMs;
    const far = this.pace() * dt;
    this.halt();
    const from = this.pos();
    this.moveBy({ x: v.x * far, y: v.y * far }, v);
    const to = this.pos();
    this.heading = v;
    this.heldMs = Math.hypot(to.x - from.x, to.y - from.y) < far * 0.5 ? held + dt * 1000 : 0;
  }

  /** Held up by someone for a moment: the way ahead they are asked to clear (give-way.ts), else null. */
  push(): BossPush | null {
    if (this.seated || this.heldMs < ASK_MS) return null;
    const way = this.heading ? this.keysAhead(this.heading) : this.routeAhead();
    return way.some((t) => this.crowd.isOccupied(t, BOSS_ID)) ? { boss: this.tile, way } : null;
  }

  /** Put the boss on a tile next to them (to use a station there). False if someone holds it. */
  placeOn(t: Tile): boolean {
    if (this.seated) return false;
    if (!same(t, this.tile)) {
      if (!this.crowd.tryStep(BOSS_ID, t)) return false;
      this.crowd.arrive(BOSS_ID, t);
    }
    this.stopUsing();
    this.placeAt(t);
    return true;
  }

  /** Use a station from where the boss stands: face it, and settle onto it if it is a seat. */
  startUse(station: BossStation, face: Dir, now: number, perch: BossUse['perch'] = null): void {
    this.halt();
    this.dir = face;
    this.use = { station, since: now, perch };
    if (!perch) return;
    this.rest = { x: this.x, y: this.y };
    this.x += perch.dx * TILE;
    this.y += perch.dy * TILE;
  }

  face(dir: Dir): void {
    this.dir = dir;
  }

  /** Follow the click walk for one frame. */
  update(dt: number, now: number): void {
    this.moved = false;
    let budget = this.pace() * dt;
    while (budget > 1e-9 && this.route.length > 0) {
      const used = this.toward(this.route[0]!, budget);
      if (used < 0) {
        this.heldMs += dt * 1000;
        return this.heldUp(now);
      }
      budget -= used;
    }
    this.heldMs = 0;
    this.blockedSince = null;
    this.stuckSince = null;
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

  /** Walk toward a route point with up to `budget` tiles; the budget used, or -1 when held up. */
  private toward(target: Point, budget: number): number {
    const p = this.pos();
    const dist = Math.hypot(target.x - p.x, target.y - p.y);
    const step = Math.min(dist, budget);
    if (dist > 1e-9) this.moveBy({ x: ((target.x - p.x) / dist) * step, y: ((target.y - p.y) / dist) * step }, { x: target.x - p.x, y: target.y - p.y });
    const now = this.pos();
    const left = Math.hypot(target.x - now.x, target.y - now.y);
    const goingRound = this.nearby().length > 0 && Math.hypot(now.x - p.x, now.y - p.y) >= step * 0.5;
    if (left < 1e-6) {
      this.reach(target);
      return step;
    }
    return dist - left < step * 0.5 && !goingRound ? -1 : step;
  }

  /** A route point reached: on to the next, or the walk is done (and the boss sits if sent to). */
  private reach(target: Point): void {
    this.setPos(target);
    this.route = this.route.slice(1);
    if (this.route.length > 0) return;
    this.goal = null;
    if (this.sitAtEnd) this.sit();
  }

  /** Held up on a click walk: wait, and after a moment look for a way round whoever is in the way. */
  private heldUp(now: number): void {
    this.moved = false;
    this.blockedSince ??= now;
    this.stuckSince ??= now;
    if (this.sitAtEnd && now - this.stuckSince >= SIT_GIVE_UP_MS) return this.sit();
    if (this.goal && !this.sitAtEnd && now - this.stuckSince >= STOP_SHORT_MS && this.crowd.isOccupied(this.goal, BOSS_ID)) return this.stopShort(this.goal);
    if (!this.goal || now - this.blockedSince < REROUTE_MS) return;
    const usual = findPath(this.paths(false), this.tile, this.goal);
    const detour = findPath(this.paths(true), this.tile, this.goal);
    if (detour && detour.length > 0 && detour.length <= (usual?.length ?? 0) + DETOUR_SLACK) this.route = this.pull(detour, true);
    this.blockedSince = now;
  }

  /** Someone stands where the click sent the boss and is not moving off: the nearest free tile to it will do. */
  private stopShort(goal: Tile): void {
    const spot = this.freeNear(goal, CLICK_REACH);
    const route = spot && !same(spot, this.tile) ? this.plan(spot, true) : null;
    this.halt();
    if (!spot || !route || route.length === 0) return;
    this.route = route;
    this.goal = spot;
  }

  /** Slide the body by `delta` tiles, claiming each tile it steps into; face the way it went. */
  private moveBy(delta: Point, heading: Point): void {
    const from = this.pos();
    const to = slide(from, delta, BODY_R, this.solid(true), this.nearby());
    if (!this.enter(tileOf(to))) {
      this.moved = false;
      return;
    }
    const moved = Math.hypot(to.x - from.x, to.y - from.y);
    this.setPos(to);
    this.walked += moved * TILE;
    this.moved = moved > STILL;
    this.dir = facingFor(this.moved ? { x: to.x - from.x, y: to.y - from.y } : heading, this.dir);
  }

  /** Claim the tile under the feet when it changes. False if someone else holds it. */
  private enter(t: Tile): boolean {
    if (same(t, this.tile)) return true;
    if (!this.crowd.tryStep(BOSS_ID, t)) return false;
    this.crowd.arrive(BOSS_ID, t);
    this.tile = t;
    return true;
  }

  /** The grid path to `spot`, string-pulled from where the boss stands; null if there is no way. */
  private plan(spot: Tile, avoidPeople: boolean): Point[] | null {
    const tiles = findPath(this.paths(avoidPeople), this.tile, spot);
    if (!tiles) return null;
    return this.pull(tiles, avoidPeople);
  }

  /** Grid steps as route points: string-pulled from where the boss stands, against the same solids. */
  private pull(tiles: readonly Tile[], avoidPeople: boolean): Point[] {
    if (tiles.length === 0) return [];
    return stringPull([this.pos(), ...tiles.map(centre)], BODY_R, memo(this.solid(avoidPeople), this.floor.grid)).slice(1);
  }

  /** The tiles the body crosses where the keys would take it with nobody in the way. */
  private keysAhead(v: Point): Tile[] {
    const solid = memo(this.solid(false), this.floor.grid);
    const points = [this.pos()];
    for (let d = 0; d < KEYS_AHEAD; d += AHEAD_STEP) points.push(slide(points.at(-1)!, { x: v.x * AHEAD_STEP, y: v.y * AHEAD_STEP }, BODY_R, solid));
    return this.crossed(points);
  }

  /** The tiles the body crosses on the next stretch of the click walk. */
  private routeAhead(): Tile[] {
    const points = [this.pos()];
    for (const to of this.route) {
      const from = points.at(-1)!;
      const n = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / AHEAD_STEP));
      for (let i = 1; i <= n && points.length <= ASK_AHEAD / AHEAD_STEP; i++) points.push({ x: from.x + ((to.x - from.x) * i) / n, y: from.y + ((to.y - from.y) * i) / n });
    }
    return this.crossed(points);
  }

  /** Every open tile the body is over at these points, in order, less the one the boss holds. */
  private crossed(points: readonly Point[]): Tile[] {
    const out: Tile[] = [];
    for (const t of points.flatMap((p) => nearTiles(p, BODY_R - TOUCH))) {
      if (!same(t, this.tile) && this.floor.passable(t) && !out.some((o) => same(o, t))) out.push(t);
    }
    return out;
  }

  /** Passers-by close enough to go round. */
  private nearby(): Point[] {
    const p = this.pos();
    return (this.floor.others?.() ?? []).filter((o) => Math.abs(o.x - p.x) < NEARBY && Math.abs(o.y - p.y) < NEARBY);
  }

  /** What the body may not overlap: walls, furniture and chairs, off the floor, and (with `people`) anyone else. */
  private solid(people: boolean): Solid {
    const { w, h, origin = { x: 0, y: 0 } } = this.floor.grid;
    const off = (x: number, y: number): boolean => x < origin.x || y < origin.y || x >= origin.x + w || y >= origin.y + h;
    const held = (x: number, y: number): boolean => this.crowd.isOccupied({ x, y }, BOSS_ID) || (this.floor.shut?.(x, y) ?? false);
    return (x, y) => off(x, y) || !this.floor.passable({ x, y }) || (people && held(x, y));
  }

  /** The path grid for the boss: walls, furniture and chairs, and (with `people`) anyone else. */
  private paths(people: boolean): Grid {
    const solid = this.solid(people);
    return { ...this.floor.grid, blocked: (x, y) => solid(x, y) && !same({ x, y }, this.tile) };
  }

  /** The nearest free tile to stand on near `t` (the boss's own tile counts as free). */
  private freeNear(t: Tile, reach: number): Tile | null {
    return nearestFree(t, (n) => !this.floor.standable(n), (n) => this.crowd.isOccupied(n, BOSS_ID), reach);
  }

  private setPos(p: Point): void {
    this.x = p.x * TILE;
    this.y = p.y * TILE + FEET_DY;
  }

  private placeAt(t: Tile): void {
    this.tile = t;
    this.setPos(centre(t));
  }

  private stopUsing(): void {
    if (!this.use) return;
    this.use = null;
    if (this.rest) ({ x: this.x, y: this.y } = this.rest);
    this.rest = null;
  }

  private halt(): void {
    this.stopUsing();
    this.route = [];
    this.goal = null;
    this.sitAtEnd = false;
    this.heldMs = 0;
    this.heading = null;
    this.blockedSince = null;
    this.stuckSince = null;
    this.moved = false;
  }
}

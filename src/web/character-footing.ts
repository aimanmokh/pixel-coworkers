import { DOOR, GRID } from '../core/building';
import { TILE, type Dir } from '../core/office';
import { entrySpot } from '../core/occupancy';
import type { Tile } from '../core/path';
import type { SimContext } from './character-types';
import { feet } from './character-geometry';
import { BOSS_ID, claimNext, gridRound, type Yielding } from './character-walk';
import { Pacer, planRoute, sampleAt, walkFacing, type Route, type RoutePoint } from './smooth-walk';

/**
 * Where a person stands on the office floor and how they walk it, one person to a tile: the tile
 * they hold, the path ahead, where they will turn and sit on arrival, and the give-and-take with
 * others in the way (character-walk). The person (Character) owns its drawn position and facing.
 */

/** What walking moves: the person's drawn feet and facing. */
export interface Mover {
  readonly sid: string;
  x: number;
  y: number;
  dir: Dir;
  lookAt(x: number, y: number, ms: number, now: number): void;
}

export interface Destination {
  readonly face: Dir;
  readonly seated: boolean;
}

/** Claim the next tile this far (tiles) before the feet cross into it: a walker held up waits outside it. */
const CLAIM_AHEAD = 0.5;
/** World y of a tile-space point (feet stand 6 px below the floor point, as in feet()). */
const FEET_DY = 6;
const EPS = 1e-9;
/** Held up by the boss for longer than this: on an errand to them, see them from this side instead. */
const BOSS_PATIENCE_MS = 600;
/** A held-up walker shuffles back to the middle of their tile at this share of their pace. */
const HELD_DRIFT = 0.5;

export class Footing {
  dest: Destination | null = null;
  /** Holding a tile in the crowd (false until put down, and while out of the office). */
  placed = false;
  /** Outside the street door, waiting for whoever holds it to step clear. */
  atDoor = false;
  /** Distance walked (world px), for the walk cycle. */
  walked = 0;
  readonly yielding: Yielding = { blockedSince: null, rerouted: 0 };
  /** The tiles still to cross; setting a new path plans a new route on the next step. */
  private tiles: Tile[] = [];
  private route: Route | null = null;
  private avoid: Tile | null = null;
  /** Distance along the route (tiles), the next tile to enter, and whether it is claimed. */
  private s = 0;
  private k = 0;
  private claimed = false;
  /** Waiting for the next tile to come free. */
  private held = false;
  /** The tile let through to after a wait (claimed, or squeezed onto), for the route planned from there. */
  private granted: Tile | null = null;
  private readonly cursor = { i: 0 };
  private readonly at: RoutePoint = { x: 0, y: 0, hx: 0, hy: 0 };
  private readonly heading = { x: 0, y: 0 };
  private readonly pacer = new Pacer();
  /** The walker, floor and time of the step in progress (set at the start of each walk). */
  private who: Mover | null = null;
  private sim: SimContext | null = null;
  private now = 0;

  constructor(public tile: Tile) {}

  get path(): Tile[] {
    return this.tiles;
  }

  set path(p: Tile[]) {
    this.tiles = p;
    this.route = null;
    this.avoid = null;
  }

  /** Take this path without cutting a corner back over `avoid` (the tile of whoever is being walked round). */
  goRound(p: Tile[], avoid: Tile): void {
    this.path = p;
    this.avoid = avoid;
  }

  arrived(): boolean {
    return this.path.length === 0 && this.dest === null;
  }

  /** Not going anywhere right now: standing at a spot, or waiting for someone to move. */
  stillOrStuck(): boolean {
    return this.path.length === 0 || this.yielding.blockedSince !== null;
  }

  /** Waited this long now behind the boss, who may well stay where they are. */
  heldByBoss(sid: string, now: number, sim: SimContext): boolean {
    const since = this.yielding.blockedSince;
    return since !== null && now - since > BOSS_PATIENCE_MS && this.tiles.length > 0 && sim.crowd.blockerAt(this.tiles[0]!, sid) === BOSS_ID;
  }

  /** Leave the floor (lunch, the street): the tile is free for others. */
  lift(sid: string, sim: SimContext): void {
    sim.crowd.release(sid);
    this.placed = false;
  }

  /** Stand at `tile` without walking there (no claim on the crowd until put down). */
  jumpTo(tile: Tile, who: Mover): void {
    this.tile = tile;
    this.placed = false;
    ({ x: who.x, y: who.y } = feet(tile));
  }

  /**
   * Put down on the floor, one person to a tile: here if free, else the nearest free tile; at a held
   * street door, wait outside (false). Returns whether they are on the floor.
   */
  stepOnto(who: Mover, sim: SimContext): boolean {
    const spot = entrySpot(this.tile, DOOR, (t) => GRID.blocked(t.x, t.y), (t) => sim.crowd.isOccupied(t, who.sid));
    this.atDoor = spot === null;
    if (!spot) return false;
    if (spot !== this.tile) {
      this.tile = spot;
      ({ x: who.x, y: who.y } = feet(spot));
    }
    sim.crowd.place(who.sid, this.tile);
    this.placed = true;
    return true;
  }

  /**
   * Walk `budget` world px (at full pace) along the path: straight runs at any angle (smooth-walk.ts),
   * easing in and out over `ramp` px, claiming each tile the feet cross before entering it.
   */
  walk(who: Mover, budget: number, now: number, sim: SimContext, ramp: number): void {
    if (this.tiles.length === 0) return this.letGo(who, sim);
    this.who = who;
    this.sim = sim;
    this.now = now;
    const r = this.route ?? this.begin(who, ramp);
    if (this.held) return this.waitHeld(who, r, budget);
    let move = this.pacer.step(budget / TILE, r.length - this.s);
    for (;;) {
      const next = this.event(r);
      if (next === 'held') return this.holdUp(who, r);
      if (next === 'rerouted' || next === 'done') return;
      if (next === 'stepped') continue;
      const step = Math.min(move, next - this.s);
      this.s += step;
      move -= step;
      this.walked += step * TILE;
      if (move <= 0 || step <= 0) break;
    }
    this.place(who, r);
  }

  /** The walk was dropped with the next tile already claimed: leave it to others. */
  private letGo(who: Mover, sim: SimContext): void {
    if (this.claimed) sim.crowd.unclaim(who.sid);
    this.claimed = false;
  }

  /** Handle whatever is due where the feet are now; or the distance of the next thing due. */
  private event(r: Route): number | 'held' | 'rerouted' | 'stepped' | 'done' {
    const k = this.k;
    if (k >= r.tiles.length) return this.s >= r.length - EPS ? this.finish(r) : r.length;
    const claimAt = Math.max(k > 0 ? r.enter[k - 1]! : 0, r.enter[k]! - CLAIM_AHEAD);
    if (!this.claimed) {
      if (this.s < claimAt - EPS) return claimAt;
      return this.claimTile(r) ? 'stepped' : this.route === r ? 'held' : 'rerouted';
    }
    if (this.s < r.enter[k]! - EPS) return r.enter[k]!;
    this.enterTile(r);
    return 'stepped';
  }

  /** Plan the route from where the feet are (once per path). */
  private begin(who: Mover, ramp: number): Route {
    const floor = this.avoid ? gridRound(this.avoid) : GRID;
    const r = planRoute({ x: who.x / TILE, y: (who.y - FEET_DY) / TILE }, this.tile, this.tiles, floor);
    this.route = r;
    this.tiles = [...r.tiles];
    this.s = 0;
    this.k = 0;
    const first = r.tiles[0];
    this.claimed = this.granted !== null && first !== undefined && first.x === this.granted.x && first.y === this.granted.y;
    if (!this.claimed) this.sim!.crowd.unclaim(who.sid);
    this.granted = null;
    this.held = false;
    this.cursor.i = 0;
    this.pacer.plan(r.length, ramp / TILE);
    return r;
  }

  private claimTile(r: Route): boolean {
    if (!this.claim(r.tiles[this.k]!)) return false;
    this.claimed = true;
    return true;
  }

  /** The feet cross into the next tile: hold it (the last one stays on the path until the walk ends). */
  private enterTile(r: Route): void {
    this.tile = r.tiles[this.k]!;
    this.sim!.crowd.arrive(this.who!.sid, this.tile);
    if (this.k < r.tiles.length - 1) this.tiles.shift();
    this.k += 1;
    this.claimed = false;
  }

  private finish(r: Route): 'done' {
    const end = feet(r.tiles.at(-1) ?? this.tile);
    this.walked += Math.max(0, r.length - this.s) * TILE;
    ({ x: this.who!.x, y: this.who!.y } = end);
    this.tiles = [];
    this.route = null;
    return 'done';
  }

  private holdUp(who: Mover, r: Route): void {
    this.pacer.halt();
    this.place(who, r);
    this.held = true;
  }

  /**
   * Held up: ask for the tile again; meanwhile step back to the middle of the tile held, as people
   * waited before, so nobody stands at a tile's edge. Once it is free, walk on from here.
   */
  private waitHeld(who: Mover, r: Route, budget: number): void {
    if (this.claimTile(r)) {
      this.granted = r.tiles[this.k]!;
      this.route = null;
      return;
    }
    if (this.route !== r) return;
    const mid = feet(this.tile);
    const dx = mid.x - who.x;
    const dy = mid.y - who.y;
    const d = Math.hypot(dx, dy);
    const step = Math.min(d, budget * HELD_DRIFT);
    if (d < EPS) return;
    who.x += (dx / d) * step;
    who.y += (dy / d) * step;
    this.walked += step;
  }

  /** Put the feet where the route has them, facing the way it heads. */
  private place(who: Mover, r: Route): void {
    sampleAt(r, this.s, this.cursor, this.at);
    who.x = this.at.x * TILE;
    who.y = this.at.y * TILE + FEET_DY;
    this.heading.x = this.at.hx;
    this.heading.y = this.at.hy;
    who.dir = walkFacing(this.heading, who.dir);
  }

  /** Start over without a walk in progress. */
  stop(): void {
    this.path = [];
    this.dest = null;
    this.pacer.halt();
    this.yielding.blockedSince = null;
  }

  private claim(target: Tile): boolean {
    const who = this.who!;
    const me = { sid: who.sid, tile: this.tile, path: this.tiles, lookAt: (x: number, y: number, ms: number, t: number) => who.lookAt(x, y, ms, t) };
    const r = claimNext(this.yielding, me, target, this.now, this.sim!);
    if (r.path) this.goRound(r.path, target);
    return r.ok;
  }
}

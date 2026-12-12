import { DOOR, GRID } from '../core/building';
import type { Dir } from '../core/office';
import { entrySpot } from '../core/occupancy';
import type { Tile } from '../core/path';
import type { SimContext } from './character-types';
import { feet } from './character-geometry';
import { claimNext, type Yielding } from './character-walk';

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

export class Footing {
  path: Tile[] = [];
  dest: Destination | null = null;
  /** Holding a tile in the crowd (false until put down, and while out of the office). */
  placed = false;
  /** Outside the street door, waiting for whoever holds it to step clear. */
  atDoor = false;
  /** Distance walked (world px), for the walk cycle. */
  walked = 0;
  readonly yielding: Yielding = { blockedSince: null, rerouted: 0 };
  private stepping = false;

  constructor(public tile: Tile) {}

  arrived(): boolean {
    return this.path.length === 0 && this.dest === null;
  }

  /** Not going anywhere right now: standing at a spot, or waiting for someone to move. */
  stillOrStuck(): boolean {
    return this.path.length === 0 || this.yielding.blockedSince !== null;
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

  /** Walk `budget` world px along the path, a tile at a time, claiming each tile before stepping in. */
  walk(who: Mover, budget: number, now: number, sim: SimContext): void {
    let left = budget;
    while (left > 0 && this.path.length > 0) {
      const target = this.path[0]!;
      if (!this.stepping && !this.claim(who, target, now, sim)) return;
      this.stepping = true;
      const next = feet(target);
      const dx = next.x - who.x;
      const dy = next.y - who.y;
      const dist = Math.hypot(dx, dy);
      if (Math.abs(dx) > Math.abs(dy)) who.dir = dx > 0 ? 'right' : 'left';
      else if (dy !== 0) who.dir = dy > 0 ? 'down' : 'up';
      const step = Math.min(dist, left);
      if (dist > 0) {
        who.x += (dx / dist) * step;
        who.y += (dy / dist) * step;
      }
      this.walked += step;
      left -= step;
      if (step < dist) return;
      ({ x: who.x, y: who.y } = next);
      this.tile = this.path.shift()!;
      sim.crowd.arrive(who.sid, this.tile);
      this.stepping = false;
    }
  }

  /** Start over without a walk in progress. */
  stop(): void {
    this.path = [];
    this.dest = null;
    this.stepping = false;
    this.yielding.blockedSince = null;
  }

  private claim(who: Mover, target: Tile, now: number, sim: SimContext): boolean {
    const me = { sid: who.sid, tile: this.tile, path: this.path, lookAt: (x: number, y: number, ms: number, t: number) => who.lookAt(x, y, ms, t) };
    const r = claimNext(this.yielding, me, target, now, sim);
    if (r.path) this.path = r.path;
    return r.ok;
  }
}

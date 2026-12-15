import { GRID, noWaiting } from '../core/building';
import type { Dir, Slot } from '../core/office';
import type { Tile } from '../core/path';
import { faceToward } from './boss-visit';
import type { Footing } from './character-footing';
import type { SimContext } from './character-types';
import { isChair, keepsWayOpen } from './near-spot';

/**
 * Making way for the boss (Walk as Boss): you are the boss, so nobody keeps you boxed in. Held up
 * by someone for a moment, with the keys down or on a click walk, the boss asks for the way ahead
 * (boss-walk.ts); whoever stands or walks there steps out of it, to open floor where they close no
 * way through, stays clear until the boss is past, and then goes back to what they were doing. One
 * person to a tile throughout: they walk off like on any other walk. People sitting stay put.
 */

/** What the boss is trying to walk through. */
export interface BossPush {
  readonly boss: Tile;
  /** The tiles the boss's body crosses next, nearest first. */
  readonly way: readonly Tile[];
}

type TileTest = (t: Tile) => boolean;

const STEPS: readonly (readonly [number, number])[] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
/** Furthest anyone goes to clear the way, in steps. */
const REACH = 16;
/** They stay clear this long after the boss stops asking. */
const CLEAR_MS = 900;
/** Held up this long on the way out: whoever is in the way is asked to make way as well. */
const PASS_ON_MS = 200;
/** Looking for somewhere to step aside to, at most this often. */
const LOOK_EVERY_MS = 250;

const same = (a: Tile, b: Tile): boolean => a.x === b.x && a.y === b.y;
const has = (tiles: readonly Tile[], t: Tile): boolean => tiles.some((o) => same(o, t));

/** Every step out from `from` (never through the boss), nearest first, with the way there. */
function* outward(from: Tile, boss: Tile, blocked: TileTest): Generator<Tile[]> {
  const seen: Tile[] = [from, boss];
  let ring: Tile[][] = [[]];
  for (let d = 0; d < REACH && ring.length > 0; d++) {
    const next: Tile[][] = [];
    for (const path of ring) {
      const at = path.at(-1) ?? from;
      for (const [dx, dy] of STEPS) {
        const t = { x: at.x + dx, y: at.y + dy };
        if (blocked(t) || has(seen, t)) continue;
        seen.push(t);
        next.push([...path, t]);
      }
    }
    yield* next;
    ring = next;
  }
}

/**
 * The walk from `from` out of the boss's way: to the nearest free floor off it where standing
 * closes no way through, else to any free floor off it; null when there is none. Round anyone
 * standing off the way where there is room, else past them (they are asked to move too).
 */
export function asideRoute(from: Tile, push: BossPush, blocked: TileTest, unfit: TileTest, taken: TileTest): Tile[] | null {
  const standing = (t: Tile): boolean => blocked(t) || (taken(t) && !has(push.way, t));
  return routeOut(from, push, standing, unfit, taken) ?? routeOut(from, push, blocked, unfit, taken);
}

function routeOut(from: Tile, push: BossPush, blocked: TileTest, unfit: TileTest, taken: TileTest): Tile[] | null {
  const open = (t: Tile): boolean => !blocked(t) && (same(t, push.boss) || !taken(t));
  let fallback: Tile[] | null = null;
  for (const path of outward(from, push.boss, blocked)) {
    const t = path.at(-1)!;
    if (has(push.way, t) || unfit(t) || taken(t)) continue;
    if (keepsWayOpen(t, open)) return path;
    fallback ??= path;
  }
  return fallback;
}

/** Who is asked: where they stand and walk, and how. */
interface Asked {
  readonly sid: string;
  readonly dir: Dir;
  readonly seated: boolean;
}

const wall: TileTest = (t) => GRID.blocked(t.x, t.y) || isChair(t);
const unfit: TileTest = (t) => noWaiting(t.x, t.y);

/** One person's stepping aside: from being asked until the boss is past. */
export class GiveWay {
  /** Where they were, or were going, before they stepped aside. */
  private was: { readonly slot: Slot; readonly seated: boolean } | null = null;
  private until = 0;
  private lookedAt = -Infinity;
  /** Asked by someone stepping aside who cannot get past. */
  private passedOn: BossPush | null = null;

  /** Out of the boss's way, or on the way out of it. */
  get active(): boolean {
    return this.was !== null;
  }

  /** Something new to do: forget where they were. */
  drop(): void {
    this.was = null;
  }

  /** Someone stepping out of the boss's way needs to get past too. */
  askToo(push: BossPush): void {
    this.passedOn = push;
  }

  /** One frame. Where to go back to once the boss is past, else null. */
  step(who: Asked, foot: Footing, now: number, sim: SimContext): { readonly slot: Slot; readonly seated: boolean } | null {
    const push = this.passedOn ?? sim.bossPush?.() ?? null;
    this.passedOn = null;
    if (push && !who.seated && foot.placed && this.inTheWay(push, foot)) this.ask(who, foot, push, now, sim);
    if (push && this.active) this.passOn(who, foot, push, now, sim);
    if (!this.was || now < this.until || foot.path.length > 0) return null;
    const back = this.was;
    this.was = null;
    return back;
  }

  private inTheWay(push: BossPush, foot: Footing): boolean {
    if (this.active && foot.path.length > 0 && !foot.stillOrStuck()) return false;
    return has(push.way, foot.tile) || (foot.path.length > 0 && has(push.way, foot.path[0]!));
  }

  private passOn(who: Asked, foot: Footing, push: BossPush, now: number, sim: SimContext): void {
    const since = foot.yielding.blockedSince;
    if (since === null || now - since < PASS_ON_MS || foot.path.length === 0) return;
    const other = sim.locate(sim.crowd.blockerAt(foot.path[0]!, who.sid) ?? '');
    other?.askToo({ boss: push.boss, way: [...push.way, foot.tile, ...foot.path] });
  }

  private ask(who: Asked, foot: Footing, push: BossPush, now: number, sim: SimContext): void {
    this.until = now + CLEAR_MS;
    if (now - this.lookedAt < LOOK_EVERY_MS) return;
    this.lookedAt = now;
    const path = asideRoute(foot.tile, push, wall, unfit, (t) => sim.occupied(t, who.sid));
    if (!path) return;
    const end = foot.path.at(-1) ?? foot.tile;
    this.was ??= { slot: { ...end, face: foot.dest?.face ?? who.dir }, seated: foot.dest?.seated ?? false };
    foot.goRound(path, push.boss);
    foot.dest = { face: faceToward(path.at(-1)!, push.boss), seated: false };
  }
}

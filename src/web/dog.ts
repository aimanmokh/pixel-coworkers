import { GRID, FLOORS, insideFloor } from '../core/building';
import { TILE } from '../core/office';
import { findPath, type Grid, type Tile } from '../core/path';
import { bossGround, isOutside } from './boss-ground';
import { hashString } from './person';

/**
 * The office dog. It naps in its bed, then wanders off to visit someone,
 * sits by them wagging its tail for a while, maybe visits another, and goes
 * back to bed. It never blocks anyone: it steps around people visually only.
 * In Walk as Boss, the boss can pet it: it sits and wags, then trots at the boss's heel for a while,
 * out of the street door too; when the follow runs out there, it walks home to bed.
 */

type DogState = 'sleep' | 'walk' | 'sit';

const WALK_TILES_PER_SEC = 2.6;
const SLEEP_MS: readonly [number, number] = [35_000, 80_000];
const SIT_MS: readonly [number, number] = [7_000, 15_000];
const VISITS_PER_OUTING: readonly [number, number] = [1, 3];
/** Petted: sit and wag this long, then follow the boss this long. */
const PET_SIT_MS = 4_000;
const HEEL_MS = 20_000;
/** Following, it trots to keep up with the boss (who walks faster than its amble). */
const HEEL_TILES_PER_SEC = 4.6;
/** It sets off again once the boss is this far (tiles, either axis) from where it settled. */
const HEEL_SLACK = 1.5;

/** A point in tiles (fractional), like the dog's own position. */
export interface TilePoint {
  readonly x: number;
  readonly y: number;
}

/** The dog's bed tile, or a quiet corner if the office has no bed (read live: the bed can be moved). */
const bedCache: { plan: unknown; tile: Tile } = { plan: null, tile: { x: 2, y: 3 } };
function bed(): Tile {
  const plan = FLOORS[0]!;
  if (bedCache.plan !== plan) {
    const r = plan.furniture.find((f) => f.kind === 'dogbed')?.rect;
    bedCache.plan = plan;
    bedCache.tile = r ? { x: r.x, y: r.y } : { x: 2, y: 3 };
  }
  return bedCache.tile;
}

/** The dog may also walk onto its own bed. */
const DOG_GRID = { ...GRID, blocked: (x: number, y: number) => !(x === bed().x && y === bed().y) && GRID.blocked(x, y) };

const siteBlocked = (x: number, y: number): boolean => (insideFloor(x, y) ? DOG_GRID.blocked(x, y) : !bossGround().passable(x, y));

/** The floor for a walk indoors; the whole site when either end of it is outside. */
function gridFor(from: Tile, to: Tile): Grid {
  return isOutside(from) || isOutside(to) ? { ...bossGround().grid, blocked: siteBlocked } : DOG_GRID;
}

const between = (range: readonly [number, number], seed: number): number => range[0] + (seed % 1000) / 1000 * (range[1] - range[0]);

export class OfficeDog {
  x = bed().x + 0.5;
  y = bed().y + 0.5;
  state: DogState = 'sleep';
  dir: 'up' | 'down' | 'left' | 'right' = 'down';
  step = 0;
  private until = 0;
  private path: Tile[] = [];
  private visitsLeft = 0;
  private outing = 0;

  /** Whoever the dog is keeping company because they need you. */
  private comforting: string | null = null;

  /** Times petted, and when last (the hearts and the happy boof key off these). */
  pets = 0;
  petAt = -Infinity;
  private heelFrom = 0;
  private heelUntil = 0;
  private heelGoal: Tile | null = null;

  /** `laneShut`: a vehicle is driving over this zebra tile, so the dog waits at the kerb. */
  constructor(private readonly laneShut: (x: number, y: number) => boolean = () => false) {}

  /** The office was rearranged: back to bed for a nap, wherever the bed is now. */
  reset(now: number): void {
    this.x = bed().x + 0.5;
    this.y = bed().y + 0.5;
    this.state = 'sleep';
    this.path = [];
    this.visitsLeft = 0;
    this.comforting = null;
    this.heelUntil = 0;
    this.until = now + SLEEP_MS[0];
  }

  /** The boss pets it: awake, facing them, sitting and wagging, then at their heel for a while. */
  pet(now: number, boss: TilePoint): void {
    this.path = [];
    this.state = 'sit';
    this.comforting = null;
    this.faceToward(boss);
    this.until = now + PET_SIT_MS;
    this.pets += 1;
    this.petAt = now;
    this.heelFrom = now + PET_SIT_MS;
    this.heelUntil = this.heelFrom + HEEL_MS;
    this.heelGoal = null;
  }

  /** Still following the boss (or about to, after the wag). */
  following(now: number): boolean {
    return now < this.heelUntil;
  }

  /**
   * `people` are tiles of people who could get a visit. `needsYou` is someone waiting on you: the dog
   * wakes up, trots over and sits with them until they are no longer waiting (after a pet's wag).
   * `boss` is where the boss stands while walking the office (Walk as Boss), else undefined: a
   * petted dog follows them, but someone waiting on you comes first.
   */
  update(dt: number, now: number, people: readonly Tile[], needsYou?: { readonly id: string; readonly tile: Tile }, boss?: TilePoint): void {
    if (needsYou && this.comforting !== needsYou.id && now >= this.heelFrom) {
      this.comforting = needsYou.id;
      this.visitsLeft = 0;
      this.heelGoal = null;
      return this.goTo(this.besideOf(needsYou.tile), now);
    }
    if (!needsYou && this.comforting) {
      this.comforting = null;
      this.until = Math.min(this.until, now + 2000);
    }
    if (!boss) this.heelUntil = Math.min(this.heelUntil, now);
    if (boss && this.following(now) && !this.comforting) this.heel(now, boss);
    if (this.state === 'walk') return this.walk(dt, now);
    if (this.comforting || this.following(now)) return;
    if (this.heelUntil > 0) this.endHeel(now);
    if (now < this.until) return;
    if (this.state === 'sleep') {
      this.outing += 1;
      this.visitsLeft = Math.round(between(VISITS_PER_OUTING, hashString(`dog:${this.outing}`)));
    }
    if (this.visitsLeft > 0 && people.length > 0) {
      this.visitsLeft -= 1;
      const who = people[hashString(`dog:${this.outing}:${this.visitsLeft}`) % people.length]!;
      return this.goTo(this.besideOf(who), now);
    }
    this.goTo(bed(), now);
  }

  /** At heel: sit facing the boss while they are near where it settled, else set off to just behind them. */
  private heel(now: number, boss: TilePoint): void {
    if (now < this.heelFrom) return;
    const g = this.heelGoal;
    if (g && Math.max(Math.abs(boss.x - g.x - 0.5), Math.abs(boss.y - g.y - 0.5)) <= HEEL_SLACK) {
      if (this.state === 'sit') this.faceToward(boss);
      return;
    }
    this.heelGoal = this.behind(boss);
    this.goTo(this.heelGoal, now);
  }

  /** The follow is over: back to the usual naps and visits soon, or straight home if it ended outside. */
  private endHeel(now: number): void {
    this.heelUntil = 0;
    this.heelGoal = null;
    const out = isOutside(this);
    if (out) this.visitsLeft = 0;
    this.until = Math.min(this.until, out ? now : now + 2000);
  }

  /** A free tile next to the boss on the dog's side of them, so it trails a tile behind. */
  private behind(boss: TilePoint): Tile {
    const b = { x: Math.floor(boss.x), y: Math.floor(boss.y) };
    const sx = Math.sign(Math.floor(this.x) - b.x);
    const sy = Math.sign(Math.floor(this.y) - b.y);
    const around = [-1, 0, 1].flatMap((dy) => [-1, 0, 1].map((dx) => ({ x: b.x + dx, y: b.y + dy })));
    const score = (t: Tile): number => Math.abs(t.x - b.x - sx) + Math.abs(t.y - b.y - sy) + (t.x !== b.x && t.y !== b.y ? 0.5 : 0);
    const free = around.filter((t) => !(t.x === b.x && t.y === b.y) && !siteBlocked(t.x, t.y));
    return free.sort((p, q) => score(p) - score(q))[0] ?? b;
  }

  private faceToward(p: TilePoint): void {
    const dx = p.x - this.x;
    const dy = p.y - this.y;
    if (dx === 0 && dy === 0) return;
    if (Math.abs(dx) >= Math.abs(dy)) this.dir = dx > 0 ? 'right' : 'left';
    else this.dir = dy > 0 ? 'down' : 'up';
  }

  /** A free tile next to someone, so the dog sits at their feet, not on them. */
  private besideOf(t: Tile): Tile {
    const around = [
      { x: t.x + 1, y: t.y },
      { x: t.x, y: t.y + 1 },
      { x: t.x - 1, y: t.y },
      { x: t.x, y: t.y - 1 },
    ];
    return around.find((n) => !GRID.blocked(n.x, n.y)) ?? t;
  }

  private goTo(target: Tile, now: number): void {
    const from = { x: Math.floor(this.x), y: Math.floor(this.y) };
    const path = findPath(gridFor(from, target), from, target);
    if (!path || path.length === 0) return this.arrive(now);
    this.path = path;
    this.state = 'walk';
  }

  private walk(dt: number, now: number): void {
    let budget = (this.following(now) && !this.comforting ? HEEL_TILES_PER_SEC : WALK_TILES_PER_SEC) * dt;
    while (budget > 0 && this.path.length > 0) {
      const next = this.path[0]!;
      if (this.laneShut(next.x, next.y) && !this.laneShut(Math.floor(this.x), Math.floor(this.y))) return void (this.step = 0);
      const dx = next.x + 0.5 - this.x;
      const dy = next.y + 0.5 - this.y;
      const dist = Math.hypot(dx, dy);
      if (Math.abs(dx) > Math.abs(dy)) this.dir = dx > 0 ? 'right' : 'left';
      else if (dy !== 0) this.dir = dy > 0 ? 'down' : 'up';
      if (dist <= budget) {
        this.x = next.x + 0.5;
        this.y = next.y + 0.5;
        this.path.shift();
        budget -= dist;
      } else {
        this.x += (dx / dist) * budget;
        this.y += (dy / dist) * budget;
        budget = 0;
      }
    }
    this.step = Math.floor(now / 140) % 4;
    if (this.path.length === 0) this.arrive(now);
  }

  private arrive(now: number): void {
    const home = Math.floor(this.x) === bed().x && Math.floor(this.y) === bed().y;
    this.state = home ? 'sleep' : 'sit';
    this.dir = 'down';
    this.until = now + between(home ? SLEEP_MS : SIT_MS, hashString(`dog:${this.outing}:${this.visitsLeft}:${home}`));
  }

  /** World pixels of the dog's feet, in the same frame as people's. */
  feet(): { x: number; y: number } {
    return { x: this.x * TILE, y: this.y * TILE + 6 };
  }
}

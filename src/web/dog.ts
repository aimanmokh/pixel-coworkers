import { GRID, FLOORS } from '../core/building';
import { TILE } from '../core/office';
import { findPath, type Tile } from '../core/path';
import { hashString } from './person';

/**
 * The office dog. It naps in its bed, then wanders off to visit someone,
 * sits by them wagging its tail for a while, maybe visits another, and goes
 * back to bed. It never blocks anyone: it steps around people visually only.
 */

type DogState = 'sleep' | 'walk' | 'sit';

const WALK_TILES_PER_SEC = 2.6;
const SLEEP_MS: readonly [number, number] = [35_000, 80_000];
const SIT_MS: readonly [number, number] = [7_000, 15_000];
const VISITS_PER_OUTING: readonly [number, number] = [1, 3];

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

  /** The office was rearranged: back to bed for a nap, wherever the bed is now. */
  reset(now: number): void {
    this.x = bed().x + 0.5;
    this.y = bed().y + 0.5;
    this.state = 'sleep';
    this.path = [];
    this.visitsLeft = 0;
    this.comforting = null;
    this.until = now + SLEEP_MS[0];
  }

  /**
   * `people` are tiles of people who could get a visit. `needsYou` is someone waiting on you: the dog
   * wakes up, trots over and sits with them until they are no longer waiting.
   */
  update(dt: number, now: number, people: readonly Tile[], needsYou?: { readonly id: string; readonly tile: Tile }): void {
    if (needsYou && this.comforting !== needsYou.id) {
      this.comforting = needsYou.id;
      this.visitsLeft = 0;
      return this.goTo(this.besideOf(needsYou.tile), now);
    }
    if (!needsYou && this.comforting) {
      this.comforting = null;
      this.until = Math.min(this.until, now + 2000);
    }
    if (this.state === 'walk') return this.walk(dt, now);
    if (this.comforting) return;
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
    const path = findPath(DOG_GRID, from, target);
    if (!path || path.length === 0) return this.arrive(now);
    this.path = path;
    this.state = 'walk';
  }

  private walk(dt: number, now: number): void {
    let budget = WALK_TILES_PER_SEC * dt;
    while (budget > 0 && this.path.length > 0) {
      const next = this.path[0]!;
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

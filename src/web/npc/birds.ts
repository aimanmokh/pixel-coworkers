import { onPlanApplied } from '../../core/building';
import { drawSprite } from '../atlas';
import { groundPoint, type Item } from '../iso-proj';
import { DOOR_X, streetDepth } from '../street-layout';
import { band } from './pavement';
import { between, type Rng } from './rng';

/**
 * Pigeons at dawn (audit ST-F13): a small flock lands on a quiet stretch of the near pavement,
 * pecks about, and takes off when anyone walks up to it; a while later another flock lands.
 * Only in the early morning.
 */

export const DAWN = { from: 5.25, to: 8.5 } as const;
/** Everything here measured from the street or the building, worked out again whenever the office is (onPlanApplied). */
function derive() {
  /** Where a flock may land: clear of the shelter, the door and the crossing. */
  const LAND = { from: DOOR_X + 6, to: DOOR_X + 18 } as const;
  return { LAND };
}

let { LAND } = derive();
onPlanApplied(() => ({ LAND } = derive()));
const SCARE = 1.4;
const COOLDOWN_MS: readonly [number, number] = [35_000, 80_000];
const LAND_MS = 900;
const FLY_UP = 70;

export type BirdState = 'land' | 'peck' | 'fly';

export interface Bird {
  x: number;
  y: number;
  state: BirdState;
  /** Height above the ground, screen pixels. */
  alt: number;
  t: number;
  right: boolean;
  readonly phase: number;
}

export const isDawn = (hour: number): boolean => hour >= DAWN.from && hour < DAWN.to;

export class Pigeons {
  readonly birds: Bird[] = [];
  private nextFlock = 0;

  constructor(private readonly r: Rng) {}

  update(now: number, dt: number, hour: number, people: readonly (readonly [number, number])[]): void {
    const s = dt / 1000;
    for (const b of this.birds) {
      b.t += dt;
      if (b.state !== 'fly' && people.some(([x, y]) => Math.hypot(x - b.x, y - b.y) < SCARE)) {
        b.state = 'fly';
        b.right = !people.some(([x]) => x > b.x);
      }
      if (b.state === 'land') {
        b.alt = Math.max(0, FLY_UP * (1 - b.t / LAND_MS));
        if (b.alt === 0) b.state = 'peck';
      } else if (b.state === 'fly') {
        b.alt += 55 * s;
        b.x += (b.right ? 3 : -3) * s;
      } else if (Math.floor(b.t / 1500 + b.phase) % 7 === 0) {
        b.x += (b.right ? 0.25 : -0.25) * s;
      }
    }
    for (let i = this.birds.length - 1; i >= 0; i--) if (this.birds[i]!.alt > FLY_UP * 1.6) this.birds.splice(i, 1);
    if (this.birds.length === 0 && isDawn(hour) && now >= this.nextFlock) this.land(now, people);
  }

  private land(now: number, people: readonly (readonly [number, number])[]): void {
    const x = between(this.r, LAND.from, LAND.to);
    const { min, max } = band('near', x);
    if (people.some(([px, py]) => Math.abs(px - x) < 4 && py < max + 1)) return void (this.nextFlock = now + 3000);
    const n = 3 + Math.floor(this.r() * 3);
    for (let i = 0; i < n; i++) {
      this.birds.push({ x: x + between(this.r, -1, 1), y: between(this.r, min, max), state: 'land', alt: FLY_UP, t: -i * 120, right: this.r() < 0.5, phase: this.r() * 7 });
    }
    this.nextFlock = now + between(this.r, ...COOLDOWN_MS);
  }

  items(now: number): Item[] {
    return this.birds.map((b) => ({
      depth: streetDepth(b.x - 0.1, b.y - 0.1, 0.2, 0.2),
      draw: (ctx: CanvasRenderingContext2D) => {
        const [x, y] = groundPoint(b.x, b.y);
        const flying = b.state !== 'peck';
        const frame = flying ? Math.floor(now / 90) % 2 : Math.floor(b.t / 400 + b.phase) % 3 === 0 ? 1 : 0;
        drawSprite(ctx, flying ? 'npc-pigeon-fly' : 'npc-pigeon', x, y - Math.round(b.alt), { frame, flip: !b.right });
      },
    }));
  }
}

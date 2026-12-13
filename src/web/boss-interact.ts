import type { Dir, Slot } from '../core/office';
import type { Tile } from '../core/path';

/**
 * What E does where the boss stands (Walk as Boss), most useful first: answer an agent waiting on
 * you or talk to one (Q sees their work), pet the office dog, sit at the boss desk, or use the coffee, the
 * whiteboard or a sofa from one of their spots. Pure.
 */

/** Stations the boss can use with E, and the words on the prompt. */
export const BOSS_USES = { coffee: 'coffee', board: 'whiteboard', lounge: 'sit on sofa', tv: 'sit on sofa' } as const;
export type BossStation = keyof typeof BOSS_USES;

export type BossAction =
  | { readonly kind: 'answer'; readonly sid: string }
  | { readonly kind: 'talk'; readonly sid: string }
  | { readonly kind: 'pet' }
  | { readonly kind: 'sit' }
  | { readonly kind: 'use'; readonly station: BossStation; readonly face: Dir };

export interface Neighbour {
  readonly sid: string;
  readonly tile: Tile;
  /** Hand raised: waiting on you (a permission prompt or a question). */
  readonly waiting: boolean;
}

export interface Surroundings {
  readonly tile: Tile;
  readonly people: readonly Neighbour[];
  /** The boss chair. */
  readonly seat: Tile;
  readonly slots: Partial<Record<BossStation, readonly Slot[]>>;
  /** The office dog is close enough to pet (dogInReach). */
  readonly dogInReach?: boolean;
}

/** How far the boss reaches to pet the dog, in tiles, body centre to dog (diagonal neighbours count). */
export const PET_REACH = 1.5;
/** Step along the line to the dog when looking for a wall, in tiles. */
const SIGHT_STEP = 0.1;

/**
 * Can the boss at `boss` pet the dog at `dog` (both in tiles, fractional)? Within PET_REACH in
 * straight-line distance, with no wall tile anywhere along the line between them.
 */
export function dogInReach(boss: { readonly x: number; readonly y: number }, dog: { readonly x: number; readonly y: number }, wall: (x: number, y: number) => boolean): boolean {
  const dx = dog.x - boss.x;
  const dy = dog.y - boss.y;
  const gap = Math.hypot(dx, dy);
  if (gap > PET_REACH) return false;
  const n = Math.max(1, Math.ceil(gap / SIGHT_STEP));
  for (let i = 0; i <= n; i++) {
    if (wall(Math.floor(boss.x + (dx * i) / n), Math.floor(boss.y + (dy * i) / n))) return false;
  }
  return true;
}

/**
 * The tiles the boss counts as standing on, nearest first: the one under their feet, then any
 * other the body (radius `r`, in tiles) reaches into from the fractional position `at`.
 */
export function nearTiles(at: { readonly x: number; readonly y: number }, r: number): Tile[] {
  const home = { x: Math.floor(at.x), y: Math.floor(at.y) };
  const gapTo = (t: Tile): number => Math.hypot(at.x - Math.min(Math.max(at.x, t.x), t.x + 1), at.y - Math.min(Math.max(at.y, t.y), t.y + 1));
  const toCentre = (t: Tile): number => Math.hypot(at.x - t.x - 0.5, at.y - t.y - 0.5);
  const around = [-1, 0, 1].flatMap((dy) => [-1, 0, 1].map((dx) => ({ x: home.x + dx, y: home.y + dy })));
  const touched = around.filter((t) => !(t.x === home.x && t.y === home.y) && gapTo(t) <= r);
  return [home, ...touched.sort((a, b) => toCentre(a) - toCentre(b))];
}

const reach = (a: Tile, b: Tile): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const steps = (a: Tile, b: Tile): number => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function pickAction(s: Surroundings): BossAction | null {
  const pet: BossAction | null = s.dogInReach ? { kind: 'pet' } : null;
  return personAction(s) ?? pet ?? (steps(s.tile, s.seat) === 1 ? { kind: 'sit' } : null) ?? useAction(s);
}

/** The agent next to the boss (diagonals count): whoever waits on you, else the nearest. */
function personAction(s: Surroundings): BossAction | null {
  const near = s.people
    .filter((p) => reach(p.tile, s.tile) === 1)
    .sort((a, b) => Number(b.waiting) - Number(a.waiting) || steps(a.tile, s.tile) - steps(b.tile, s.tile));
  const who = near[0];
  if (!who) return null;
  return who.waiting ? { kind: 'answer', sid: who.sid } : { kind: 'talk', sid: who.sid };
}

function useAction(s: Surroundings): BossAction | null {
  for (const station of Object.keys(BOSS_USES) as BossStation[]) {
    const spot = s.slots[station]?.find((t) => t.x === s.tile.x && t.y === s.tile.y);
    if (spot) return { kind: 'use', station, face: spot.face };
  }
  return null;
}

const SEE_WORK = 'Q: see work';

/** Q: the agent whose work to open, when E would talk to (or answer) one. */
export function seeWorkOf(a: BossAction | null): string | null {
  return a?.kind === 'talk' || a?.kind === 'answer' ? a.sid : null;
}

export function promptText(a: BossAction): string {
  switch (a.kind) {
    case 'answer':
      return `E: answer · ${SEE_WORK}`;
    case 'talk':
      return `E: talk · ${SEE_WORK}`;
    case 'pet':
      return 'E: pet dog';
    case 'sit':
      return 'E: sit';
    case 'use':
      return `E: ${BOSS_USES[a.station]}`;
  }
}

import type { Dir, Slot } from '../core/office';
import type { Tile } from '../core/path';

/**
 * What E does where the boss stands (Walk as Boss), most useful first: answer an agent waiting on
 * you, see an agent's work, sit at the boss desk, or use the coffee, the whiteboard or a sofa
 * from one of their spots. Pure.
 */

/** Stations the boss can use with E, and the words on the prompt. */
export const BOSS_USES = { coffee: 'coffee', board: 'whiteboard', lounge: 'sit on sofa', tv: 'sit on sofa' } as const;
export type BossStation = keyof typeof BOSS_USES;

export type BossAction =
  | { readonly kind: 'answer'; readonly sid: string }
  | { readonly kind: 'see'; readonly sid: string }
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
}

const reach = (a: Tile, b: Tile): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const steps = (a: Tile, b: Tile): number => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function pickAction(s: Surroundings): BossAction | null {
  return personAction(s) ?? (steps(s.tile, s.seat) === 1 ? { kind: 'sit' } : null) ?? useAction(s);
}

/** The agent next to the boss (diagonals count): whoever waits on you, else the nearest. */
function personAction(s: Surroundings): BossAction | null {
  const near = s.people
    .filter((p) => reach(p.tile, s.tile) === 1)
    .sort((a, b) => Number(b.waiting) - Number(a.waiting) || steps(a.tile, s.tile) - steps(b.tile, s.tile));
  const who = near[0];
  if (!who) return null;
  return who.waiting ? { kind: 'answer', sid: who.sid } : { kind: 'see', sid: who.sid };
}

function useAction(s: Surroundings): BossAction | null {
  for (const station of Object.keys(BOSS_USES) as BossStation[]) {
    const spot = s.slots[station]?.find((t) => t.x === s.tile.x && t.y === s.tile.y);
    if (spot) return { kind: 'use', station, face: spot.face };
  }
  return null;
}

export function promptText(a: BossAction): string {
  switch (a.kind) {
    case 'answer':
      return 'E: answer';
    case 'see':
      return 'E: see work';
    case 'sit':
      return 'E: sit';
    case 'use':
      return `E: ${BOSS_USES[a.station]}`;
  }
}

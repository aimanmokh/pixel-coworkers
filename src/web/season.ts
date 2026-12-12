import { forcedMonth } from './preview';

/**
 * The season the street shows. The month comes from the date, or from `?month=` (1..12) when
 * previewing. Every street tree follows one rule per season, so bare and leafy trees never stand
 * side by side: bare in winter, in blossom in spring, in leaf in summer, turned in autumn.
 */

export type Season = 'winter' | 'spring' | 'summer' | 'autumn';

/** Meteorological seasons (northern hemisphere) for a 0-based month. */
export function seasonOf(month: number): Season {
  if (month === 11 || month <= 1) return 'winter';
  if (month <= 4) return 'spring';
  return month <= 7 ? 'summer' : 'autumn';
}

export interface TreeLook {
  readonly sprite: string;
  /** Leaves recoloured to autumn reds and golds. */
  readonly autumn: boolean;
}

/** A street tree in a month: one rule for all of them; the canopy shape (round or tall) is fixed per tree. */
export function streetTreeLook(month: number, x: number, y: number): TreeLook {
  const season = seasonOf(month);
  if (season === 'winter') return { sprite: 'iso-tree-bare', autumn: false };
  if (season === 'spring') return { sprite: 'iso-tree-blossom', autumn: false };
  const sprite = Math.abs(x + y) % 2 === 0 ? 'iso-tree' : 'iso-tree-b';
  return { sprite, autumn: season === 'autumn' };
}

const FORCED_MONTH: number | null = typeof location === 'undefined' ? null : forcedMonth(location.search);

/** The month the scene shows (0-based): the preview if one is forced, else today's. */
export function sceneMonth(d = new Date()): number {
  return FORCED_MONTH ?? d.getMonth();
}

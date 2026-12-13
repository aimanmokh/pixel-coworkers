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

/** How the garden's planting is recoloured: palette key to colour, and a cache key for the recoloured sprite. */
export interface PlantLook {
  readonly recolor: Readonly<Record<string, string>>;
  readonly key: string;
}

/** Bloom keys of the garden sprites (coral, blush, lavender), turned to leaf outside spring and summer. */
const LEAF_FOR_BLOOMS = { u: '#6fc25a', v: '#3e8a43', M: '#6fc25a', N: '#3e8a43', G: '#6fc25a', H: '#3e8a43' } as const;
/** Winter greens: duller, cooler foliage on the box and the beds. */
const WINTER_GREENS = { J: '#a7c48c', K: '#5d9654', L: '#38693f', u: '#5d9654', v: '#38693f', M: '#5d9654', N: '#38693f', G: '#5d9654', H: '#38693f' } as const;
/** Under snow every leaf is frosted to a cold pale green, the deepest shade still green enough to read the shape. */
const SNOW_GREENS = { J: '#f2f6f6', K: '#cbdcd4', L: '#97b1a3', '0': '#5f7e6c', u: '#cbdcd4', v: '#97b1a3', M: '#cbdcd4', N: '#97b1a3', G: '#cbdcd4', H: '#97b1a3' } as const;

/**
 * The garden's hedges, bushes and beds in a month: in flower only in spring and summer, leafy in
 * autumn, duller in winter, frosted under snow (SITE-03, SITE-07). Null when drawn as authored.
 */
export function gardenPlantLook(month: number, snow: boolean): PlantLook | null {
  if (snow) return { recolor: SNOW_GREENS, key: 'garden-snow' };
  const season = seasonOf(month);
  if (season === 'winter') return { recolor: WINTER_GREENS, key: 'garden-winter' };
  return season === 'autumn' ? { recolor: LEAF_FOR_BLOOMS, key: 'garden-leaf' } : null;
}

const FORCED_MONTH: number | null = typeof location === 'undefined' ? null : forcedMonth(location.search);

/** The month the scene shows (0-based): the preview if one is forced, else today's. */
export function sceneMonth(d = new Date()): number {
  return FORCED_MONTH ?? d.getMonth();
}

import { COLS } from '../../core/office';
import { CROSSING, FAR_PAVEMENT, KERB_Y, LAMPS, PAVEMENT, ROAD, SHELTER, STREET_PROPS } from '../street-layout';
import type { Heading, Side } from './types';

/**
 * Where civilians may walk and stand, in tiles (1 tile = 1 m). Both pavements are 2 m wide; people
 * keep to the left by direction (+x walkers on the building side, -x walkers on the kerb side), so
 * the two directions use the full width and never walk through each other. In front of the bus
 * shelter the near pavement narrows: people squeeze past each other right at the kerb edge.
 */

/** Keep left: walking +x, your left hand is toward -y (the building). */
export const KEEP: 'left' | 'right' = 'left';

/** Where civilians appear and leave: beyond the edges of the frame, so nobody pops in. */
export const SCENE_FROM = -15;
export const SCENE_TO = COLS + 15;

/** Room a person needs across the pavement, centre to centre, to pass another. */
export const PASS_GAP = 0.55;

interface Band {
  readonly min: number;
  readonly max: number;
}

const NEAR_BAND: Band = { min: PAVEMENT.from + 0.3, max: PAVEMENT.to + 1 - 0.25 };
const FAR_BAND: Band = { min: FAR_PAVEMENT.from + 0.3, max: FAR_PAVEMENT.to + 1 - 0.3 };

/**
 * The tight strip in front of the shelter (x range and y band): from the shelter's open front to
 * the kerb edge, just wide enough for two people to squeeze past (clear of the bin beyond it).
 */
export const NARROW = { from: SHELTER.x - 0.25, to: SHELTER.x + SHELTER.w + 0.1, min: SHELTER.y + SHELTER.h + 0.08, max: KERB_Y + 0.15 } as const;

export function inNarrow(side: Side, x: number): boolean {
  return side === 'near' && x > NARROW.from && x < NARROW.to;
}

/** The walkable band across the pavement at x. */
export function band(side: Side, x: number): Band {
  if (side === 'far') return FAR_BAND;
  return inNarrow('near', x) ? { min: NARROW.min, max: NARROW.max } : NEAR_BAND;
}

/** The lane a walker keeps to: their own half of the pavement. */
export function laneY(side: Side, heading: Heading, x: number): number {
  const b = band(side, x);
  if (b.max - b.min < PASS_GAP) return (b.min + b.max) / 2;
  const buildingSide = (heading === 1) === (KEEP === 'left');
  const quarter = (b.max - b.min) / 4;
  return buildingSide ? b.min + quarter : b.max - quarter;
}

/**
 * The door, the forecourt path and the crossing: civilians never stop here (except to wait at the
 * kerb for the crossing), so office agents walking in and out never look stuck behind them.
 */
export const KEEP_CLEAR = { from: 15.5, to: 24.5 } as const;
export const inKeepClear = (x: number): boolean => x > KEEP_CLEAR.from && x < KEEP_CLEAR.to;

/** Crossing lanes: out (near to far) on one half of the zebra, back on the other (keep left). */
export const CROSS_X = { out: CROSSING.from + 1.4, back: CROSSING.to + 1 - 1.4 } as const;
/** Kerb edges where people wait to cross, either side of the road. */
export const KERB_WAIT_Y: Readonly<Record<Side, number>> = { near: ROAD.from - 0.45, far: ROAD.to + 1 + 0.3 };

/** Lamps a night lingerer can stand under (not at the crossing or door). */
export const LINGER_LAMPS: readonly number[] = LAMPS.map(([x]) => x + 0.5).filter((x) => !inKeepClear(x) && x > -2 && x < COLS + 2);

/** Street bins (tile x), for finished coffee cups. */
export const BINS: readonly number[] = STREET_PROPS.filter(([name]) => name === 'iso-bin-street').map(([, x]) => x + 0.5);

/** Off the scene, in the direction of travel. */
export const offScene = (x: number, heading: Heading): boolean => (heading === 1 ? x > SCENE_TO : x < SCENE_FROM);

/** The x where someone heading this way enters the scene. */
export const entryX = (heading: Heading): number => (heading === 1 ? SCENE_FROM : SCENE_TO);

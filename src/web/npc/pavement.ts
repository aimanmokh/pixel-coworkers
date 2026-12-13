import { frameSpan } from '../iso-proj';
import { CROSSING, FAR_PAVEMENT, KEEP_CLEAR, LAMPS, PAVEMENT, ROAD, SHELTER, STREET_PROPS } from '../street-layout';
import type { Heading, Side } from './types';

/**
 * Where civilians may walk and stand, in tiles (1 tile = 1 m). Both pavements are 2 m wide; people
 * keep to the left by direction (+x walkers on the building side, -x walkers on the kerb side), so
 * the two directions use the full width and never walk through each other.
 */

/** Keep left: walking +x, your left hand is toward -y (the building). */
export const KEEP: 'left' | 'right' = 'left';

/** Where civilians appear and leave: just beyond the picture's edges along the pavement, so nobody pops in. */
const EDGES = frameSpan(PAVEMENT.from + 1);
export const SCENE_FROM = Math.floor(EDGES.from) - 1;
export const SCENE_TO = Math.ceil(EDGES.to);
/** The stretch of pavement in full view, where people may stop, chat or look up (not where they walk in from). */
export const IN_VIEW = { from: SCENE_FROM + 8, to: SCENE_TO - 10 } as const;

/** Room a person needs across the pavement, centre to centre, to pass another. */
export const PASS_GAP = 0.55;

interface Band {
  readonly min: number;
  readonly max: number;
}

const NEAR_BAND: Band = { min: PAVEMENT.from + 0.3, max: PAVEMENT.to + 1 - 0.25 };
const FAR_BAND: Band = { min: FAR_PAVEMENT.from + 0.3, max: FAR_PAVEMENT.to + 1 - 0.3 };

/**
 * The bus shelter stands on its own pad behind the pavement, open toward the road: people step in
 * and out across its front edge, the back of the pavement.
 */
export const SHELTER_FRONT_Y = PAVEMENT.from + 0.25;
/** The stretch of pavement in front of the shelter and its queue, where nobody stops for anything else. */
export const SHELTER_ZONE = { from: SHELTER.x - 2, to: SHELTER.x + SHELTER.w + 3 } as const;
export const inShelterZone = (x: number): boolean => x > SHELTER_ZONE.from && x < SHELTER_ZONE.to;

/** The walkable band across the pavement (the same all along: nothing narrows it). */
export function band(side: Side, _x: number): Band {
  return side === 'far' ? FAR_BAND : NEAR_BAND;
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
export { KEEP_CLEAR };
export const inKeepClear = (x: number): boolean => x > KEEP_CLEAR.from && x < KEEP_CLEAR.to;

/** Crossing lanes: out (near to far) on one half of the zebra, back on the other (keep left). */
export const CROSS_X = { out: CROSSING.from + 1.4, back: CROSSING.to + 1 - 1.4 } as const;
/** Kerb edges where people wait to cross, either side of the road. */
export const KERB_WAIT_Y: Readonly<Record<Side, number>> = { near: ROAD.from - 0.45, far: ROAD.to + 1 + 0.3 };

/** Lamps a night lingerer can stand under (not at the crossing or door). */
export const LINGER_LAMPS: readonly number[] = LAMPS.map(([x]) => x + 0.5).filter((x) => !inKeepClear(x) && x > SCENE_FROM + 7 && x < SCENE_TO - 7);

/** Street bins (tile x), for finished coffee cups. */
export const BINS: readonly number[] = STREET_PROPS.filter(([name]) => name === 'iso-bin-street').map(([, x]) => x + 0.5);

/** Off the scene, in the direction of travel. */
export const offScene = (x: number, heading: Heading): boolean => (heading === 1 ? x > SCENE_TO : x < SCENE_FROM);

/** The x where someone heading this way enters the scene. */
export const entryX = (heading: Heading): number => (heading === 1 ? SCENE_FROM : SCENE_TO);

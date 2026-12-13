import { onPlanApplied } from '../../core/building';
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


/** Room a person needs across the pavement, centre to centre, to pass another. */
export const PASS_GAP = 0.55;

interface Band {
  readonly min: number;
  readonly max: number;
}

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

/**
 * Everything here that is measured from the street (street-layout), worked out again whenever the
 * office is, so a moved or resized building has its pavement, shelter and crossing where they are.
 */
function derive() {
  /** Where civilians appear and leave: just beyond the picture's edges along the pavement, so nobody pops in. */
  const edges = frameSpan(PAVEMENT.from + 1);
  const SCENE_FROM = Math.floor(edges.from) - 1;
  const SCENE_TO = Math.ceil(edges.to);
  return {
    SCENE_FROM,
    SCENE_TO,
    /** The stretch of pavement in full view, where people may stop, chat or look up (not where they walk in from). */
    IN_VIEW: { from: SCENE_FROM + 8, to: SCENE_TO - 10 } as const,
    NEAR_BAND: { min: PAVEMENT.from + 0.3, max: PAVEMENT.to + 1 - 0.25 } as Band,
    FAR_BAND: { min: FAR_PAVEMENT.from + 0.3, max: FAR_PAVEMENT.to + 1 - 0.3 } as Band,
    /** The bus shelter stands on its own pad behind the pavement, open toward the road: people step in and out across its front edge. */
    SHELTER_FRONT_Y: PAVEMENT.from + 0.25,
    /** The stretch of pavement in front of the shelter and its queue, where nobody stops for anything else. */
    SHELTER_ZONE: { from: SHELTER.x - 2, to: SHELTER.x + SHELTER.w + 3 } as const,
    /** Crossing lanes: out (near to far) on one half of the zebra, back on the other (keep left). */
    CROSS_X: { out: CROSSING.from + 1.4, back: CROSSING.to + 1 - 1.4 } as const,
    /** Kerb edges where people wait to cross, either side of the road. */
    KERB_WAIT_Y: { near: ROAD.from - 0.45, far: ROAD.to + 1 + 0.3 } as Readonly<Record<Side, number>>,
    /** Lamps a night lingerer can stand under (not at the crossing or door). */
    LINGER_LAMPS: LAMPS.map(([x]) => x + 0.5).filter((x) => !inKeepClear(x) && x > SCENE_FROM + 7 && x < SCENE_TO - 7) as readonly number[],
    /** Street bins (tile x), for finished coffee cups. */
    BINS: STREET_PROPS.filter(([name]) => name === 'iso-bin-street').map(([, x]) => x + 0.5) as readonly number[],
  };
}

let NEAR_BAND: Band;
let FAR_BAND: Band;
export let { SCENE_FROM, SCENE_TO, IN_VIEW, SHELTER_FRONT_Y, SHELTER_ZONE, CROSS_X, KERB_WAIT_Y, LINGER_LAMPS, BINS } = derive();
({ NEAR_BAND, FAR_BAND } = derive());
onPlanApplied(() => ({ SCENE_FROM, SCENE_TO, IN_VIEW, SHELTER_FRONT_Y, SHELTER_ZONE, CROSS_X, KERB_WAIT_Y, LINGER_LAMPS, BINS, NEAR_BAND, FAR_BAND } = derive()));

/** Off the scene, in the direction of travel. */
export const offScene = (x: number, heading: Heading): boolean => (heading === 1 ? x > SCENE_TO : x < SCENE_FROM);

/** The x where someone heading this way enters the scene. */
export const entryX = (heading: Heading): number => (heading === 1 ? SCENE_FROM : SCENE_TO);

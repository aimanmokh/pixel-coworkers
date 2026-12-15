import { DOOR, insideFloor } from '../core/building';
import { BODY_R } from './boss-motion';
import type { Item } from './iso-proj';
import { BUILDING, streetDepth } from './street-layout';

/**
 * People and the dog on foot, sorted into the layer they are drawn with: the office, or, once they
 * are out of the street door, the street in front of the building or behind it, so they stand among
 * the lamps, benches, vehicles and passers-by in the right order and take the night outside.
 */

/** Something on foot at a point of the site (tiles, fractional). */
export interface Walker extends Item {
  readonly at: readonly [number, number];
  /** Lies flat on the ground (a marker): under whoever stands there. */
  readonly flat?: boolean;
}

/** Standing on a tile of their own. */
const STANDING = 0.45;
/** A hair inside the body: touching a piece is not overlapping it, so whoever stands in front is drawn in front. */
const ROAMING = BODY_R - 0.01;

/** A person's footprint; someone off the middle of a tile (`roaming`) comes closer to furniture than a tile's own width. */
export function footprint(x: number, y: number, roaming: boolean): NonNullable<Item['box']> {
  const r = roaming ? ROAMING : STANDING;
  return [x - r, y - r, x + r, y + r];
}

export type SiteLayer = 'office' | 'front' | 'back';

/** The revolving door's drum reaches this far past the door tile: people in it stand between its two halves. */
const DRUM = 1.6;

export function layerAt(x: number, y: number): SiteLayer {
  if (insideFloor(Math.floor(x), Math.floor(y))) return 'office';
  if (x >= DOOR.x && x < DOOR.x + 2 && y >= DOOR.y && y < DOOR.y + DRUM) return 'office';
  if (y >= BUILDING.y1 + 1 || x >= BUILDING.x1 + 1) return 'front';
  return x < BUILDING.x0 ? 'back' : 'office';
}

function onStreet(w: Walker): Item {
  const [x, y] = w.at;
  return { depth: w.flat ? streetDepth(x, y - 0.5, 0, 0) : streetDepth(x - 0.3, y - 0.3, 0.6, 0.6), draw: w.draw };
}

export function splitOutdoors(walkers: readonly Walker[]): Readonly<Record<SiteLayer, Item[]>> {
  const out: Record<SiteLayer, Item[]> = { office: [], front: [], back: [] };
  for (const w of walkers) {
    const layer = layerAt(...w.at);
    out[layer].push(layer === 'office' ? w : onStreet(w));
  }
  return out;
}

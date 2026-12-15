import { DOOR, insideFloor } from '../core/building';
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

import type { LookColours } from '../palette';
import { mix, rgb } from '../pixels';
import { accessoryOf } from './accessories';
import { bottomOf, shoeOf } from './bottoms';
import { FIXED } from './colours';
import type { Accessory, Bottom, Ink, Layer, Neck, Shoe, Top } from './garments';
import type { AnimeOutfit } from './outfit';
import { topOf } from './tops';

/** An outfit ready to paint: its pieces, and every colour name turned into packed colours. */

export type Shades = readonly [light: number, mid: number, dark: number];
export type Shade = 0 | 1 | 2;

export interface Worn {
  readonly top: Top;
  readonly bottom: Bottom;
  readonly shoe: Shoe;
  readonly layers: readonly Layer[];
  readonly necks: readonly Neck[];
  readonly carried: ReadonlySet<NonNullable<Accessory['carried']>>;
  /** The bottom's own colour. */
  readonly cloth: Shades;
  readonly shoes: readonly [number, number];
  /** A colour name as three shades; a flat colour three times over. */
  ink(name: Ink): Shades;
}

const flat = (colour: number): Shades => [colour, colour, colour];
const shades = (ramp: readonly [string, string, string]): Shades => [rgb(ramp[0]), rgb(ramp[1]), rgb(ramp[2])];
const OWN: Readonly<Record<string, Shade>> = { light: 0, mid: 1, dark: 2 };

function toned(main: Shades, tone: Top['tone']): Shades {
  if (!tone) return main;
  const toward = rgb(tone[0]);
  return [mix(main[0], toward, tone[1]), mix(main[1], toward, tone[1]), mix(main[2], toward, tone[1])];
}

/** The named ramps of one outfit. */
function rampsOf(o: AnimeOutfit, top: Top, skin: Shades): Readonly<Record<string, Shades>> {
  const { colours: c } = o;
  const accent = shades(c.accent);
  return {
    ...Object.fromEntries(Object.entries(FIXED).map(([name, ramp]) => [name, shades(ramp)])),
    top: toned(shades(c.top), top.tone),
    bottom: shades(c.bottom),
    accent,
    shirt: shades(c.shirt),
    sampin: shades(c.sampin),
    strap: flat(c.strap ? rgb(c.strap) : accent[1]),
    skin,
  };
}

function inkReader(ramps: Readonly<Record<string, Shades>>): (name: Ink) => Shades {
  const known = new Map<Ink, Shades>();
  const read = (name: Ink): Shades => {
    const own = OWN[name];
    if (own !== undefined) return flat(ramps.top![own]);
    const [ramp, step] = name.split(':') as [string, string | undefined];
    const found = ramps[ramp];
    if (!found) return flat(rgb(name));
    return step === undefined ? found : flat(found[Number(step) as Shade]);
  };
  return (name) => {
    const hit = known.get(name) ?? read(name);
    known.set(name, hit);
    return hit;
  };
}

const prepared = new WeakMap<AnimeOutfit, Worn>();

export function wornOf(o: AnimeOutfit, colours: LookColours): Worn {
  const hit = prepared.get(o);
  if (hit) return hit;
  const top = topOf(o.top);
  const bottom = bottomOf(o.bottom);
  const accessories = o.accessories.map(accessoryOf);
  const ink = inkReader(rampsOf(o, top, colours.skin));
  const made: Worn = {
    top,
    bottom,
    shoe: shoeOf(o.shoes),
    layers: [...top.layers, ...accessories.flatMap((a) => a.layers ?? [])],
    necks: [top.neck, ...accessories.map((a) => a.neck)].filter((n): n is Neck => n !== undefined),
    carried: new Set(accessories.flatMap((a) => (a.carried ? [a.carried] : []))),
    cloth: ink(bottom.ramp ?? 'bottom'),
    shoes: [rgb(o.colours.shoes[0]), rgb(o.colours.shoes[1])],
    ink,
  };
  prepared.set(o, made);
  return made;
}

/** The colour of a sleeve on one arm row; `last` is its final row, where a cuff goes. */
export function sleeveInk(w: Worn, row: number, shade: Shade, last: number): number {
  const { bands, cuff, ramp } = w.top.sleeve;
  return w.ink(bands?.[row] ?? (row === last ? cuff : undefined) ?? ramp ?? 'top')[shade];
}

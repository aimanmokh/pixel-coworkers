import { hexChannels } from './pixel-light';

/**
 * Ground colours at runtime (docs/review/report-colour.md): the sprite palettes stay as drawn, and
 * the street and lawn are re-keyed when the backdrop is painted. A sprite's commonest colour moves
 * to the target and every other colour keeps its ratio to it, so tufts, joints and cracks survive.
 */

export interface ColourCount {
  readonly hex: string;
  readonly count: number;
}

const toHex = (r: number, g: number, b: number): string => `#${[r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`;

/** Each colour of a sprite, moved so its base (commonest) colour lands on `target`. */
export function rekey(colours: readonly ColourCount[], target: string, maxRatio = Infinity): Map<string, string> {
  const out = new Map<string, string>();
  if (colours.length === 0) return out;
  const base = [...colours].sort((a, b) => b.count - a.count)[0]!.hex.toLowerCase();
  const [br, bg, bb] = hexChannels(base);
  const [tr, tg, tb] = hexChannels(target);
  for (const { hex } of colours) {
    const [r, g, b] = hexChannels(hex);
    const k = (c: number, base: number): number => Math.min(maxRatio, c / Math.max(1, base));
    out.set(hex.toLowerCase(), toHex(tr * k(r, br), tg * k(g, bg), tb * k(b, bb)));
  }
  return out;
}

/** At night bright specks (flowers, glints) may only be this much brighter than their tile, so the lawn reads calm, not confetti. */
export const NIGHT_MAX_RATIO = 1.3;

/** Road paint (lane line, zig-zags) by day, and what it becomes at night under the sodium-lit dark. */
export const ROAD_PAINT = { day: '#e9e6dc', night: '#4b4d5c' } as const;

/** When the ground is re-keyed: summer-to-autumn days, winter days (a drier, duller lawn, SITE-07), or night. */
export type GroundWhen = 'day' | 'winter' | 'night';

/** Target base colours for each ground sprite: the lawn by day (drier in winter), the whole street by night. */
export const GROUND_TARGETS: Readonly<Record<GroundWhen, Readonly<Record<string, string>>>> = {
  day: { 'iso-grass': '#5a9a52' },
  winter: { 'iso-grass': '#7a8f5c' },
  night: {
    'iso-grass': '#1e2b36',
    'iso-sidewalk': '#3a4054',
    'iso-kerb': '#3a4054',
    'iso-kerb-far': '#3a4054',
    'iso-road': '#1d2030',
    'iso-road-line': '#1d2030',
    'iso-crosswalk': '#1d2030',
    'iso-paving': '#4a4552',
  },
};

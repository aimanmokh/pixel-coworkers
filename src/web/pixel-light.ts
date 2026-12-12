import { HALF_H, HALF_W } from './iso-proj';

/**
 * Pixel-art light: whole-pixel ellipses, stepped bands and ordered (Bayer) dithering instead of
 * smooth canvas gradients, which read as mixed media once the 1x scene is scaled up. Pure maths
 * here; the drawing lives in iso-light.ts and iso-sky.ts.
 */

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5] as const;

/** The 4x4 Bayer threshold (0..15) at pixel (x, y). */
export function bayer4(x: number, y: number): number {
  return BAYER[(((y % 4) + 4) % 4) * 4 + (((x % 4) + 4) % 4)]!;
}

/** Share of each band boundary that is dithered (the rest of a band is one flat colour). */
const BLEND = 0.35;

/**
 * Which of `bands` flat bands position t (0..1) falls in at pixel (x, y). Each band is solid in
 * its middle; near a boundary the two neighbours are interleaved with an ordered dither.
 */
export function bandAt(t: number, bands: number, x: number, y: number): number {
  const v = Math.min(Math.max(t, 0), 0.999999) * bands;
  const edge = Math.round(v);
  const d = v - edge;
  if (edge < 1 || edge > bands - 1 || Math.abs(d) >= BLEND / 2) return Math.floor(v);
  const k = (d + BLEND / 2) / BLEND;
  return k * 16 > bayer4(x, y) + 0.5 ? edge : edge - 1;
}

/** Rows of a filled pixel ellipse: [dy, half width] for each whole row inside it. */
export function ellipseSpans(rx: number, ry: number): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  const rows = Math.max(0, Math.ceil(ry) - 1);
  for (let dy = -rows; dy <= rows; dy++) {
    const k = (Math.abs(dy) + 0.5) / ry;
    const half = k >= 1 ? 0 : Math.round(rx * Math.sqrt(1 - k * k));
    if (half > 0) out.push([dy, half]);
  }
  return out;
}

/** A circle of radius r tiles on the floor, as screen radii (2:1). */
export function tileEllipse(r: number): [number, number] {
  return [r * HALF_W * Math.SQRT2, r * HALF_H * Math.SQRT2];
}

export interface Ring {
  /** Radius as a share of the pool radius. */
  readonly scale: number;
  readonly alpha: number;
  /** The rim is a 50% checker, so the pool has a soft but pixel edge. */
  readonly dither: boolean;
}

/** A light pool as three stacked steps (rim, body, core); the alphas add up to `strength` at the centre. */
export function poolRings(strength: number): readonly Ring[] {
  return [
    { scale: 1, alpha: strength * 0.3, dither: true },
    { scale: 0.78, alpha: strength * 0.35, dither: false },
    { scale: 0.48, alpha: strength * 0.35, dither: false },
  ];
}

const channels = (hex: string): [number, number, number] => {
  const n = parseInt(hex.slice(1, 7), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

/** a..b at t, as #rrggbb. */
export function stepMix(a: string, b: string, t: number): string {
  const [ar, ag, ab] = channels(a);
  const [br, bg, bb] = channels(b);
  const ch = (p: number, q: number): string => Math.round(p + (q - p) * t).toString(16).padStart(2, '0');
  return `#${ch(ar, br)}${ch(ag, bg)}${ch(ab, bb)}`;
}

export { channels as hexChannels };

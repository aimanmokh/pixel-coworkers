import { stepMix } from './pixel-light';

/**
 * Sky colours by hour (docs/review/report-colour.md): a day sky #6fa8d6 to #a9cfe8 with a pale
 * haze at the horizon, a night sky #0f1230 to #2b2a55 with a purple city glow, warm dawn and dusk
 * in between. Pure, so the ramps can be tested.
 */

type Stop = readonly [hour: number, top: string, low: string, horizon: string];

const STOPS: readonly Stop[] = [
  [0, '#0f1230', '#2b2a55', '#5a3f6a'],
  [5, '#141a3a', '#2f2d5c', '#5f4370'],
  [6.5, '#4b3f78', '#e89a78', '#f6c48a'],
  [8, '#6fa8d6', '#a9cfe8', '#e4eef2'],
  [17, '#6fa8d6', '#a9cfe8', '#e4eef2'],
  [18.5, '#5a5a9a', '#e8906a', '#f6c27a'],
  [19.5, '#2a2a5a', '#5a3f6a', '#8a4f6e'],
  [21, '#0f1230', '#2b2a55', '#5a3f6a'],
  [24, '#0f1230', '#2b2a55', '#5a3f6a'],
];

export interface SkyColours {
  readonly top: string;
  readonly low: string;
  readonly horizon: string;
}

export function skyColoursAt(hour: number): SkyColours {
  const h = ((hour % 24) + 24) % 24;
  for (let i = 1; i < STOPS.length; i++) {
    const [h1, t1, l1, z1] = STOPS[i]!;
    const [h0, t0, l0, z0] = STOPS[i - 1]!;
    if (h > h1) continue;
    const t = (h - h0) / Math.max(0.001, h1 - h0);
    return { top: stepMix(t0, t1, t), low: stepMix(l0, l1, t), horizon: stepMix(z0, z1, t) };
  }
  const [, top, low, horizon] = STOPS[0]!;
  return { top, low, horizon };
}

/** The sky as `bands` flat colours from the top down: three quarters top to low, the last quarter low to the horizon glow. */
export function skyRamp(c: SkyColours, bands: number): string[] {
  return Array.from({ length: bands }, (_, i) => {
    const t = bands === 1 ? 0 : i / (bands - 1);
    return t <= 0.75 ? stepMix(c.top, c.low, t / 0.75) : stepMix(c.low, c.horizon, (t - 0.75) / 0.25);
  });
}

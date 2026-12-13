/**
 * The little hearts that float up from the office dog when the boss pets it: three of them, a
 * moment apart, each rising and fading over about 1.2 s. Pure: `age` is ms since the pet.
 */

export interface Heart {
  /** Offset from the dog's head, in scene pixels (up is negative). */
  readonly dx: number;
  readonly dy: number;
  readonly alpha: number;
}

const HEART_MS = 1200;
const STAGGER_MS = 200;
const RISE_PX = 14;
const SWAY_PX = [0, -5, 4] as const;

export function petHearts(age: number): Heart[] {
  return SWAY_PX.flatMap((sway, i) => {
    const t = (age - i * STAGGER_MS) / HEART_MS;
    if (t < 0 || t >= 1) return [];
    return [{ dx: sway + Math.round(Math.sin(t * Math.PI * 2) * 1.5), dy: -Math.round(t * RISE_PX), alpha: 1 - t * t }];
  });
}

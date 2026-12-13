import { toScreen, type View } from './overlay';

/**
 * The little hearts that float up from the office dog when the boss pets it: five of them, a
 * moment apart, each rising and fading over about 1.2 s. They are drawn on the screen layer at
 * twice the screen pixel (like the boss prompt), so a desk or the boss sign never hides them and
 * they read at every zoom. Pure: `age` is ms since the pet.
 */

export interface Heart {
  /** Offset from the dog's head, in heart pixels (up is negative). */
  readonly dx: number;
  readonly dy: number;
  readonly alpha: number;
}

/** Heart pixels per screen pixel (boss-prompt.ts uses the same for its plate). */
export const HEART_SCALE = 2;
const HEART_MS = 1200;
const STAGGER_MS = 100;
const RISE_PX = 22;
const SWAY_PX = [0, -5, 4, -2, 6] as const;
/** The dog's head above and ahead of its feet, in scene pixels (iso-dog sprites). */
const HEAD_UP = 19;
const HEAD_AHEAD = 4;

export function petHearts(age: number): Heart[] {
  return SWAY_PX.flatMap((sway, i) => {
    const t = (age - i * STAGGER_MS) / HEART_MS;
    if (t < 0 || t >= 1) return [];
    return [{ dx: sway + Math.round(Math.sin(t * Math.PI * 2) * 1.5), dy: -Math.round(t * RISE_PX), alpha: 1 - t * t }];
  });
}

/** Any heart still in the air (the boss prompt steps aside meanwhile, so it does not sit over them). */
export function heartsRising(petAt: number, now: number): boolean {
  return petHearts(now - petAt).length > 0;
}

export interface PetDog {
  feet(): { x: number; y: number };
  readonly dir: 'up' | 'down' | 'left' | 'right';
  readonly state: string;
  readonly petAt: number;
}

/** One heart on screen: the anchor (its bottom tip) in device pixels, its pixel size and opacity. */
export interface HeartMark {
  readonly x: number;
  readonly y: number;
  readonly px: number;
  readonly alpha: number;
}

/** Where the hearts over a petted dog go on the screen layer now; none while it sleeps. */
export function heartMarks(dog: PetDog, v: Pick<View, 'scale' | 'ox' | 'oy' | 'dpr' | 'project'>, now: number): HeartMark[] {
  if (dog.state === 'sleep') return [];
  const hearts = petHearts(now - dog.petAt);
  if (hearts.length === 0) return [];
  const flip = dog.dir === 'left' || dog.dir === 'down';
  const { x, y } = dog.feet();
  const [fx, fy] = toScreen({ ...v, width: 0, height: 0 }, x, y);
  const hx = fx + (flip ? -HEAD_AHEAD : HEAD_AHEAD) * v.scale;
  const hy = fy - HEAD_UP * v.scale;
  const px = Math.max(1, Math.round(v.dpr * HEART_SCALE));
  return hearts.map((h) => ({ x: Math.round(hx + h.dx * px), y: Math.round(hy + h.dy * px), px, alpha: h.alpha }));
}

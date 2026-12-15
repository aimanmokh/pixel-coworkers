/**
 * Head gestures, each once from rest to rest, with the approved curves (character-concepts/
 * gestures.py, 75 ms a frame) written as time. Nods move by whole pixels, as they are drawn.
 */

export type Gesture = 'nod' | 'listen' | 'shake' | 'tilt' | 'laugh' | 'sigh';

/** What a gesture adds to the head. */
export interface HeadOffset {
  readonly turn: number;
  readonly nod: number;
  readonly tilt: number;
}

const F = 75;
const NOD_CYCLE = [0, 1, 2, 1, 0, 0] as const;
const NOD_MS = NOD_CYCLE.length * F;
const SHAKE_MS = 8 * F;
const EDGE_MS = 4 * F;

export const GESTURE_MS: Readonly<Record<Gesture, number>> = { nod: 3 * NOD_MS, listen: 2 * NOD_MS, shake: 3 * SHAKE_MS, tilt: 26 * F, laugh: 32 * F, sigh: 28 * F };

const wave = (t: number, period: number, size: number): number => size * Math.sin((2 * Math.PI * t) / period);
/** Up over the first moment, down over the last. */
const ramp = (t: number, ms: number, edge: number): number => Math.min(1, t / edge, (ms - t) / edge);

const SHAPES: Readonly<Record<Gesture, (t: number) => HeadOffset>> = {
  nod: (t) => ({ turn: 0, nod: NOD_CYCLE[Math.floor(t / F) % NOD_CYCLE.length]!, tilt: 0 }),
  listen: (t) => ({ turn: 0, nod: NOD_CYCLE[Math.floor(t / F) % NOD_CYCLE.length]!, tilt: 0 }),
  shake: (t) => ({ turn: wave(t, SHAKE_MS, 38), nod: 0, tilt: 0 }),
  tilt: (t) => ({ turn: 12 * ramp(t, GESTURE_MS.tilt, EDGE_MS), nod: 0, tilt: ramp(t, GESTURE_MS.tilt, EDGE_MS) }),
  laugh: (t) => ({ turn: 0, nod: Math.floor(t / (2 * F)) % 2, tilt: wave(t, 16 * F, 0.6) }),
  sigh: (t) => ({ turn: -18 * ramp(t, GESTURE_MS.sigh, EDGE_MS), nod: Math.floor(2 * ramp(t, GESTURE_MS.sigh, EDGE_MS)), tilt: 0 }),
};

/** The head `t` ms into a gesture, or null outside it. */
export function gestureAt(g: Gesture, t: number): HeadOffset | null {
  return t < 0 || t >= GESTURE_MS[g] ? null : SHAPES[g](t);
}

/** The small sway of a head that is talking (gestures.py chat), gentler while looking at someone. */
export function talkSway(t: number): HeadOffset {
  const beat = Math.floor(t / F) % 12;
  return { turn: wave(t, 24 * F, 8), nod: beat === 3 || beat === 4 ? 1 : 0, tilt: wave(t, 20 * F, 0.5) };
}

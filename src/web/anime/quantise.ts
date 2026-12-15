import { hairStyle } from './hair/registry';
import { mod } from './pixels';
import { isHandPose } from './held';
import type { AnimeLook, AnimePose, AnimeState } from './types';

/**
 * Rounding a state to the steps the drawing tells apart, and the cache keys made from it. Close
 * states share a frame, so a person turning or walking soon only re-uses frames.
 */

export const ANGLE_STEP = 5;
export const PHASE_STEPS = 16;
const TILT_STEPS = 4;
const TURN_MAX = 85;

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
const snap = (v: number, step: number): number => Math.round(v / step) * step;

/** Frames in a pose's arm loop; poses that hold still have one. */
function loopOf(pose: AnimePose): number {
  if (pose.endsWith('type') || pose.endsWith('hand') || pose === 'cheer') return 2;
  return isHandPose(pose) ? 4 : 1;
}

export function quantise(state: AnimeState): AnimeState {
  return {
    ...state,
    body: mod(snap(state.body, ANGLE_STEP), 360),
    turn: clamp(snap(state.turn, ANGLE_STEP), -TURN_MAX, TURN_MAX),
    phase: state.phase === null ? null : mod(Math.round(state.phase * PHASE_STEPS), PHASE_STEPS) / PHASE_STEPS,
    tick: mod(Math.floor(state.tick), loopOf(state.pose)),
    nod: clamp(Math.round(state.nod), -1, 2),
    tilt: clamp(Math.round(state.tilt * TILT_STEPS), -TILT_STEPS, TILT_STEPS) / TILT_STEPS,
  };
}

/** Everything the head layer depends on; tilt is applied when the layers are stacked. */
export function headKey(look: AnimeLook, s: AnimeState, bob: number): string {
  return `${look.key}|${mod(s.body + s.turn, 360)}|${s.glance ?? ''}|${s.blink ? 1 : 0}|${s.mood ?? ''}|${s.mouth}|${bob + s.nod}|${hairStyle(look.hair).swings ? s.phase ?? '' : ''}`;
}

/** Everything the body layer depends on; hands held to the face follow the head. */
export function bodyKey(look: AnimeLook, s: AnimeState): string {
  return `${look.key}|${s.body}|${s.pose}|${s.phase ?? ''}|${s.tick}|${isHandPose(s.pose) ? s.turn : ''}`;
}

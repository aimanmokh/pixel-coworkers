import { hairStyle } from './hair/registry';
import type { Loose } from './hair/style';
import { leanOf } from './body-view';
import { accessoryOf } from './outfits/accessories';
import { bottomOf } from './outfits/bottoms';
import { topOf } from './outfits/tops';
import { mod, radians } from './pixels';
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
const SWAY_MAX = 3;
const DANGLE_MAX = 2;
const DANGLING = ['tie', 'lanyard'] as const;

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
const snap = (v: number, step: number): number => Math.round(v / step) * step;

/** Frames in a pose's arm loop; poses that hold still have one. */
function loopOf(pose: AnimePose): number {
  if (pose.endsWith('type') || pose.endsWith('hand') || pose === 'cheer') return 2;
  return isHandPose(pose) ? 4 : 1;
}

const whole = (v: number | undefined, lo: number, hi: number): number => clamp(Math.round(v ?? 0), lo, hi) || 0;

/** A skirt, a dress, or cloth hanging below the top. */
function hemSways(look: AnimeLook): boolean {
  if (!look.outfit) return look.legs !== 'trousers';
  return bottomOf(look.outfit.bottom).kind === 'skirt' || topOf(look.outfit.top).tail !== undefined;
}

/** Something hangs on the chest and shows from here, or a bag hangs at the side. */
function dangles(look: AnimeLook, s: AnimeState): boolean {
  const front = Math.cos(radians(s.body)) > -0.2;
  if (!look.outfit) return front && DANGLING.some((e) => look.extras.includes(e));
  const { top, accessories } = look.outfit;
  if (accessories.includes('tote') && !s.pose.startsWith('sit')) return true;
  return front && [topOf(top), ...accessories.map(accessoryOf)].some((g) => g.layers?.some((l) => l.kind === 'mark' && l.hangs));
}

/** The movement of loose things this person really has: short hair only moves in the strongest sway, trousers never. */
function looseParts(look: AnimeLook, s: AnimeState): Required<Pick<AnimeState, 'hairSway' | 'hairLift' | 'clothSway' | 'dangle' | 'lean' | 'dip'>> {
  const { loose, scarf } = hairStyle(look.hair);
  const parts = scarf ? [] : [loose?.ends, loose?.tail].filter((p): p is Loose => p !== undefined);
  const reach = Math.max(0, ...parts.map((p) => p.reach));
  const sway = whole(s.hairSway, -SWAY_MAX, SWAY_MAX);
  const held = isHandPose(s.pose);
  return {
    hairSway: Math.abs(sway) * reach < 0.5 ? 0 : sway,
    hairLift: parts.some((p) => p.lifts) ? whole(s.hairLift, 0, 1) : 0,
    clothSway: hemSways(look) || (scarf && loose) ? whole(s.clothSway, -SWAY_MAX, SWAY_MAX) : 0,
    dangle: !held && dangles(look, s) ? whole(s.dangle, -DANGLE_MAX, DANGLE_MAX) : 0,
    lean: leanOf(s.pose) ? 0 : whole(s.lean, -1, 1),
    dip: whole(s.dip, 0, 1),
  };
}

export function quantise(look: AnimeLook, state: AnimeState): AnimeState {
  return {
    ...state,
    body: mod(snap(state.body, ANGLE_STEP), 360),
    turn: clamp(snap(state.turn, ANGLE_STEP), -TURN_MAX, TURN_MAX),
    phase: state.phase === null ? null : mod(Math.round(state.phase * PHASE_STEPS), PHASE_STEPS) / PHASE_STEPS,
    tick: mod(Math.floor(state.tick), loopOf(state.pose)),
    nod: clamp(Math.round(state.nod), -1, 2),
    tilt: clamp(Math.round(state.tilt * TILT_STEPS), -TILT_STEPS, TILT_STEPS) / TILT_STEPS,
    ...looseParts(look, state),
  };
}

/** Everything the head layer depends on; tilt is applied when the layers are stacked. */
export function headKey(look: AnimeLook, s: AnimeState, bob: number): string {
  return `${look.key}|${mod(s.body + s.turn, 360)}|${s.glance ?? ''}|${s.blink ? 1 : 0}|${s.mood ?? ''}|${s.mouth}|${bob + s.nod}|${hairStyle(look.hair).loose?.tail ? s.phase ?? '' : ''}|${s.hairSway ?? 0}|${s.hairLift ?? 0}|${hairStyle(look.hair).scarf && hairStyle(look.hair).loose ? s.clothSway ?? 0 : ''}`;
}

/** Everything the body layer depends on; hands held to the face follow the head. */
export function bodyKey(look: AnimeLook, s: AnimeState): string {
  return `${look.key}|${s.body}|${s.pose}|${s.phase ?? ''}|${s.tick}|${isHandPose(s.pose) ? s.turn : ''}|${hemSways(look) ? s.clothSway ?? 0 : ''}|${s.dangle ?? 0}|${s.lean ?? 0}|${s.dip ?? 0}`;
}

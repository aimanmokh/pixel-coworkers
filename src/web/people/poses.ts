import type { Pose } from '../person';
import { ANIMS as ART_ANIMS, type AnimId } from '../sprites/people/anchors';
import type { Build } from './look';
import type { Naming, View } from './names';

/**
 * Pose -> body animation (docs/CHARACTERS.md section 12), with graceful fallback: each wanted
 * animation has a chain of simpler ones in the same posture, ending in idle; then the other view
 * is tried as a last resort. The resolver reports what it actually found, so the composer knows
 * whether to add the code-drawn raised hand and whether the face is visible.
 *
 * Animation ids are the art's (AnimId in src/web/sprites/people/anchors.ts) plus a few seated
 * variants the game can ask for before they are drawn; those simply fall back.
 */

export type WishAnim = 'sit-think' | 'sit-facepalm' | 'sit-point' | 'hang-coat';
export type Anim = AnimId | WishAnim;

/** Posture classes: tall stretching, skirts and default head anchors depend on them. */
export type Posture = 'upright' | 'seated' | 'asleep';

/** What a person is doing beyond the pose (Character.activity), for poses the arms alone cannot tell apart. */
export type Activity =
  | 'pingpong' | 'arcade' | 'snack' | 'terrace' | 'coat' | 'chat' | 'stretch' | 'give' | 'receive' | 'highfive'
  /** Leafing through a book at the shelves; watching the lounge TV from the sofa. */
  | 'read-book' | 'watch-tv' | 'wave';

const isArtAnim = (a: Anim): a is AnimId => a in ART_ANIMS;

export function postureOf(anim: Anim): Posture {
  if (anim === 'sit-sleep') return 'asleep';
  if (isArtAnim(anim)) return ART_ANIMS[anim].legs === 'sit' ? 'seated' : 'upright';
  return anim.startsWith('sit-') ? 'seated' : 'upright';
}

/** Expression the art says a pose implies (used when the game has nothing stronger to show). */
export function impliedFace(anim: Anim): string | undefined {
  return isArtAnim(anim) ? ART_ANIMS[anim].face : undefined;
}

/** Plays once and holds the last frame (bow, handover, high-five). */
export function playsOnce(anim: Anim): boolean {
  return isArtAnim(anim) && ART_ANIMS[anim].once === true;
}

const SEATED: Partial<Record<Pose['arms'], Anim>> = {
  type: 'sit-type',
  write: 'sit-type',
  raise: 'sit-raise-hand',
  phone: 'sit-phone',
  cup: 'sit-drink',
  folder: 'sit-read',
  hold: 'sit-read',
  chin: 'sit-think',
  facepalm: 'sit-facepalm',
  cheer: 'sit-talk',
  reach: 'sit-point',
};

const STANDING: Partial<Record<Pose['arms'], Anim>> = {
  raise: 'raise-hand',
  cheer: 'cheer',
  chin: 'think',
  facepalm: 'facepalm',
  phone: 'phone',
  cup: 'drink',
  write: 'write-board',
  reach: 'point',
  type: 'stand-type',
  hold: 'hold-paper',
  folder: 'read',
  box: 'carry-box',
};

function seatedAnim(p: Pose, activity: Activity | null): Anim {
  if (p.headDown) return 'sit-sleep';
  if (activity === 'snack' && p.arms === 'hold') return 'eat';
  if (activity === 'chat' && p.arms === 'down') return 'sit-talk';
  if (activity === 'watch-tv' && p.arms === 'cheer') return 'sit-talk';
  return SEATED[p.arms] ?? 'sit';
}

function standingAnim(p: Pose, activity: Activity | null): Anim {
  if (p.headDown) return 'bow';
  if (activity === 'give') return 'hand-give';
  if (activity === 'receive') return 'hand-receive';
  if (activity === 'highfive') return 'high-five';
  if (activity === 'wave') return 'wave';
  if (activity === 'pingpong') return 'pingpong';
  if (activity === 'stretch' && p.arms === 'cheer') return 'stretch';
  if (activity === 'coat' && p.arms === 'reach') return 'hang-coat';
  if (activity === 'chat' && p.arms === 'down') return 'talk';
  if (activity === 'read-book' && p.arms === 'folder') return 'read-book';
  return STANDING[p.arms] ?? 'idle';
}

/** The animation a pose asks for, most specific first. */
export function wantedAnim(p: Pose, activity: Activity | null = null): Anim {
  if (p.moving) return p.arms === 'box' || p.arms === 'hold' || p.arms === 'folder' ? 'carry-box' : 'walk';
  return p.seated ? seatedAnim(p, activity) : standingAnim(p, activity);
}

/** Simpler animations to try when one is missing (the chain always ends in idle). */
const NEXT: Partial<Record<Anim, Anim>> = {
  'carry-box': 'walk',
  walk: 'idle',
  'sit-raise-hand': 'sit',
  'sit-type': 'sit',
  'sit-read': 'sit',
  'sit-phone': 'sit-talk',
  'sit-talk': 'sit',
  'sit-drink': 'sit',
  'sit-think': 'sit',
  'sit-facepalm': 'sit-think',
  'sit-point': 'sit',
  'sit-sleep': 'sit',
  eat: 'sit',
  sit: 'idle',
  read: 'hold-paper',
  'read-book': 'read',
  'write-board': 'point',
  facepalm: 'think',
  pingpong: 'wave',
  stretch: 'cheer',
  'hang-coat': 'point',
  bow: 'hold-paper',
  'hand-give': 'hold-paper',
  'hand-receive': 'hold-paper',
  'high-five': 'wave',
  talk: 'idle',
  nod: 'talk',
};

export function fallbackChain(anim: Anim): Anim[] {
  const chain: Anim[] = [anim];
  for (let a = NEXT[anim]; a && !chain.includes(a); a = NEXT[a]) chain.push(a);
  if (chain[chain.length - 1] !== 'idle') chain.push('idle');
  return chain;
}

export interface ResolvedBody {
  readonly name: string;
  /** The animation actually found (may be a fallback). */
  readonly anim: Anim;
  readonly wanted: Anim;
  /** The view actually drawn (may differ from the facing as a last resort). */
  readonly view: View;
}

/** Find the body sprite for a pose; null only when not even an idle body exists. */
export function resolveBody(p: Pose, view: View, build: Build, naming: Naming, has: (name: string) => boolean, activity: Activity | null = null): ResolvedBody | null {
  const wanted = wantedAnim(p, activity);
  const chain = fallbackChain(wanted);
  for (const v of [view, view === 'se' ? 'ne' : 'se'] as const) {
    for (const anim of chain) {
      const name = naming.body(anim, build, v).find(has);
      if (name) return { name, anim, wanted, view: v };
    }
  }
  return null;
}

/**
 * Which frame to show. Walking follows the step; a walk body shown standing holds still;
 * one-shot animations hold their last frame; everything else loops on the person's own clock.
 */
export function bodyFrame(p: Pose, body: ResolvedBody, frames: number, ticks: () => number): number {
  const n = Math.max(1, frames);
  if (p.moving) return p.step % n;
  if (body.anim === 'carry-box' || body.anim === 'walk') return 0;
  const t = ticks();
  return playsOnce(body.anim) ? Math.min(t, n - 1) : t % n;
}

export function facingOf(dir: Pose['dir']): { view: View; flip: boolean } {
  switch (dir) {
    case 'up':
      return { view: 'ne', flip: false };
    case 'left':
      return { view: 'ne', flip: true };
    case 'down':
      return { view: 'se', flip: true };
    default:
      return { view: 'se', flip: false };
  }
}

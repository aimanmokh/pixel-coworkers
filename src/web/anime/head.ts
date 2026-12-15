import { earFront, earSide, eyeSide, eyesFront, mouthFront, noseTip, skinAway, skinFront, skinSide, type EyeSpot } from './face';
import { backOfHead, crownSpikes, hairShell, hairSide, paintRun } from './hair/draw-hair';
import { headView, type HeadPose, type HeadView } from './head-view';
import { moodIcon } from './icons';
import { moodFront } from './mood-front';
import { moodSide } from './mood-side';
import { coloursOf } from './palette';
import { glow, type PixelGrid } from './pixels';
import type { AnimeLook, AnimeMood } from './types';

/** The whole head as two layers: what hangs behind the body, and the rest in front of it. */
export interface HeadLayers {
  readonly front: PixelGrid;
  readonly behind: PixelGrid;
}

function face(v: HeadView): readonly EyeSpot[] {
  if (v.away) skinAway(v);
  else if (v.profile) skinSide(v);
  else skinFront(v);
  if (v.profile) {
    if (v.style.ears) earSide(v);
    eyeSide(v);
    return [];
  }
  if (v.style.ears) earFront(v);
  const spots = eyesFront(v);
  mouthFront(v);
  noseTip(v);
  return spots;
}

const WARM: ReadonlySet<AnimeMood> = new Set<AnimeMood>(['happy', 'laugh', 'love', 'wink', 'sleep', 'sleepy']);

/** Closed eyes on darker skin sit on a slightly lighter lid, so they still read. */
function lidColour(v: HeadView, mood: AnimeMood): number {
  const dark = v.look.skin === 'brown' || v.look.skin === 'deep';
  return dark && WARM.has(mood) ? glow(v.colours.skin[0], 0.14) : v.colours.skin[0];
}

function express(v: HeadView, mood: AnimeMood, spots: readonly EyeSpot[]): void {
  if (!v.away && v.profile) moodSide(v, mood, lidColour(v, mood));
  else if (!v.away) moodFront(v, mood, spots, lidColour(v, mood));
  moodIcon(v, mood);
}

export function drawHead(look: AnimeLook, pose: HeadPose): HeadLayers {
  const v = headView(look, coloursOf(look), pose);
  const shell = hairShell(v);
  const spots = face(v);
  paintRun(v, shell);
  backOfHead(v);
  hairSide(v);
  v.style.parts?.forEach((part) => part(v));
  crownSpikes(v);
  if (pose.mood) express(v, pose.mood, spots);
  return { front: v.front, behind: v.behind };
}

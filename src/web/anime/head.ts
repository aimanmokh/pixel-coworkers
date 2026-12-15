import { earFront, earSide, eyeSide, eyesFront, mouthFront, noseTip, skinAway, skinFront, sideMouth, skinSide, type EyeSpot } from './face';
import { backOfHead, crownSpikes, hairShell, hairSide, paintRun } from './hair/draw-hair';
import { swingHair } from './hair/swing';
import { headView, type HeadPose, type HeadView } from './head-view';
import { moodIcon } from './icons';
import { moodFront } from './mood-front';
import { moodSide } from './mood-side';
import { coloursOf } from './palette';
import { beard, cap, glasses, headphones, pencil } from './wear';
import { glow, orEmpty, type PixelGrid } from './pixels';
import type { AnimeExtra, AnimeLook, AnimeMood } from './types';

/** The whole head as two layers: what hangs behind the body, and the rest in front of it. */
export interface HeadLayers {
  readonly front: PixelGrid;
  readonly behind: PixelGrid;
}

const wears = (v: HeadView, extra: AnimeExtra): boolean => v.look.extras.includes(extra);

function face(v: HeadView): readonly EyeSpot[] {
  if (v.away) skinAway(v);
  else if (v.profile) skinSide(v);
  else skinFront(v);
  if (!v.away && wears(v, 'beard')) beard(v);
  if (v.profile) {
    sideMouth(v);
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
}

export function drawHead(look: AnimeLook, pose: HeadPose): HeadLayers {
  const v = headView(look, coloursOf(look), pose);
  const shell = hairShell(v);
  const spots = face(v);
  paintRun(v, shell);
  backOfHead(v);
  hairSide(v);
  v.style.parts?.forEach((part) => part(v));
  swingHair(v);
  if (wears(v, 'cap')) cap(v);
  else crownSpikes(v);
  if (wears(v, 'headphones')) headphones(v);
  if (look.tool === 'pencil') pencil(v);
  if (pose.mood) express(v, pose.mood, spots);
  if (wears(v, 'glasses')) glasses(v, spots);
  if (pose.mood) moodIcon(v, pose.mood);
  return { front: v.front, behind: orEmpty(v.behind) };
}

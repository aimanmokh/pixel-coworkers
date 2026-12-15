import { beardOnFace, beardPast, hidesLip } from './beard';
import { earFront, earSide, eyeSide, eyesFront, mouthFront, noseTip, skinAway, skinFront, sideMouth, skinSide, type EyeSpot } from './face';
import { backOfHead, clearEars, crownSpikes, hairShell, hairSide, lumps, paintFar, paintNear } from './hair/draw-hair';
import { scarfSide } from './hair/cloth';
import { badges, pieces } from './hair/parts';
import type { Beard } from './hair/style';
import { swingHair } from './hair/swing';
import { headView, type HeadPose, type HeadView } from './head-view';
import { moodIcon } from './icons';
import { moodFront } from './mood-front';
import { moodSide } from './mood-side';
import { coloursOf } from './palette';
import { orEmpty, type PixelGrid } from './pixels';
import type { AnimeExtra, AnimeLook, AnimeMood } from './types';
import { cap, clip, glasses, headset, pencil, songkok } from './wear';

/** The whole head as two layers: what hangs behind the body, and the rest in front of it. */
export interface HeadLayers {
  readonly front: PixelGrid;
  readonly behind: PixelGrid;
}

const wears = (v: HeadView, extra: AnimeExtra): boolean => v.look.extras.includes(extra);
const beardOf = (v: HeadView): Beard | null => (wears(v, 'beard') ? v.look.beard ?? 'short' : v.style.beard ?? null);

function face(v: HeadView, beard: Beard | null): readonly EyeSpot[] {
  if (v.away) skinAway(v);
  else if (v.profile) skinSide(v);
  else skinFront(v);
  if (!v.away && beard) beardOnFace(v, beard);
  if (v.profile) {
    sideMouth(v, hidesLip(beard));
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

/** The hair over the face, its loose ends swung, and whatever sits on it. */
function hair(v: HeadView): void {
  const capped = wears(v, 'cap') && v.style.cap === true;
  badges(v);
  if (v.style.scarf) scarfSide(v);
  else hairSide(v);
  swingHair(v);
  if (capped) cap(v);
  pieces(v);
  if (!capped) crownSpikes(v);
  if (!capped && !v.style.scarf) clip(v);
  if (wears(v, 'headphones')) headset(v);
  if (v.look.tool === 'pencil') pencil(v);
}

const CLOSED: ReadonlySet<AnimeMood> = new Set<AnimeMood>(['happy', 'laugh', 'love', 'wink', 'sleep', 'sleepy', 'no']);

function express(v: HeadView, mood: AnimeMood, spots: readonly EyeSpot[]): void {
  const light = CLOSED.has(mood) ? v.colours.moods.closed : v.colours.moods.open;
  if (!v.away && v.profile) moodSide(v, mood, light);
  else if (!v.away) moodFront(v, mood, spots, light);
}

export function drawHead(look: AnimeLook, pose: HeadPose): HeadLayers {
  const v = headView(look, coloursOf(look), pose);
  const beard = beardOf(v);
  const shell = hairShell(v);
  paintFar(v, shell);
  const spots = face(v, beard);
  lumps(v);
  paintNear(v, shell);
  clearEars(v);
  backOfHead(v);
  if (v.away && beard) beardPast(v, beard);
  hair(v);
  if (pose.mood) express(v, pose.mood, spots);
  if (wears(v, 'glasses')) glasses(v, spots, pose.mood ? null : shell.near);
  if (look.outfit?.hat === 'songkok') songkok(v);
  if (pose.mood) moodIcon(v, pose.mood);
  return { front: v.front, behind: orEmpty(v.behind) };
}

import { bodyArm, raisedArms, sideArm } from './arms';
import { bodyView, type BodyPose, type BodyView, type Side } from './body-view';
import { heldAfter, heldBefore, isHandPose } from './held';
import { clothes, neckShadow, torso } from './clothes';
import { legs, skirt } from './legs';
import { collars } from './outfits/carried';
import { dressedBody } from './outfits/dressed';
import { shoulderTones } from './outfits/sleeves';
import { coloursOf } from './palette';
import { orEmpty, type PixelGrid } from './pixels';
import type { AnimeLook } from './types';

/** The body as two layers: under the head, and arms or things held in front of it. */
export interface BodyLayers {
  readonly under: PixelGrid;
  readonly over: PixelGrid;
  /** Collars and hoods: over the neck and body, never over hair. */
  readonly collar: PixelGrid | null;
  /** Raised arms to join to the shoulder. */
  readonly reaches: readonly Reach[];
}

/** Two rows from a raised arm to the body, filled only as far as they are empty. */
export interface Reach {
  readonly from: number;
  readonly toward: Side;
  readonly row: number;
  readonly upper: number;
  readonly lower: number;
}

function nearArms(b: BodyView): void {
  if (Math.abs(b.sin) > 0.8 && (b.pose === 'stand' || b.pose === 'sit')) sideArm(b);
  else if (isHandPose(b.pose)) heldAfter(b);
  else if (Math.abs(b.sin) > 0.2) bodyArm(b, b.order[1]);
  else {
    bodyArm(b, -1);
    bodyArm(b, 1);
  }
}

/** The approved six's own clothes. */
function classicBody(b: BodyView): void {
  legs(b);
  if (isHandPose(b.pose)) heldBefore(b);
  else if (Math.abs(b.sin) > 0.2) bodyArm(b, b.order[0]);
  skirt(b);
  torso(b);
  clothes(b);
  nearArms(b);
  neckShadow(b, b.colours.top[2]);
  raisedArms(b);
}

/** Where a raised arm may have come apart from a narrow body. */
function reachesOf(b: BodyView): readonly Reach[] {
  const sides: readonly Side[] = b.pose === 'cheer' ? [1, -1] : b.pose.endsWith('hand') ? [1] : [];
  const [upper, lower] = b.worn ? shoulderTones(b.worn) : [b.colours.top[0], b.colours.top[1]];
  return sides.map((side) => {
    const out: Side = (b.cos >= 0 ? side > 0 : side < 0) ? 1 : -1;
    return { from: (out > 0 ? 11 : 2) + b.sway, toward: out > 0 ? -1 : 1, row: 15 + b.dip, upper, lower };
  });
}

export function drawBody(look: AnimeLook, pose: BodyPose): BodyLayers {
  const b = bodyView(look, coloursOf(look), pose);
  if (b.worn) dressedBody(b, b.worn);
  else classicBody(b);
  return { under: b.under, over: orEmpty(b.over), collar: b.worn && collars(b, b.worn), reaches: reachesOf(b) };
}

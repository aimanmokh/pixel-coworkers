import { bodyArm, raisedArms, sideArm } from './arms';
import { bodyView, type BodyPose, type BodyView } from './body-view';
import { heldAfter, heldBefore, isHandPose } from './held';
import { clothes, torso } from './clothes';
import { legs, skirt } from './legs';
import { coloursOf } from './palette';
import { CX, orEmpty, rnd, type PixelGrid } from './pixels';
import type { AnimeLook } from './types';

/** The body as two layers: under the head, and arms or things held in front of it. */
export interface BodyLayers {
  readonly under: PixelGrid;
  readonly over: PixelGrid;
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

function neckShadow(b: BodyView): void {
  const colour = b.cos > -0.3 ? b.colours.skin[2] : b.colours.top[2];
  for (let x = rnd(CX - 1.5 + b.sin); x <= rnd(CX + 1.5 + b.sin); x++) b.upper(x, 15, colour);
}

export function drawBody(look: AnimeLook, pose: BodyPose): BodyLayers {
  const b = bodyView(look, coloursOf(look), pose);
  legs(b);
  if (isHandPose(b.pose)) heldBefore(b);
  else if (Math.abs(b.sin) > 0.2) bodyArm(b, b.order[0]);
  skirt(b);
  torso(b);
  clothes(b);
  nearArms(b);
  neckShadow(b);
  raisedArms(b);
  return { under: b.under, over: orEmpty(b.over) };
}

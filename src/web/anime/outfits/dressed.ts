import type { BodyView, Side } from '../body-view';
import { neckShadow, penMark } from '../clothes';
import { heldAfter, heldBefore, isHandPose } from '../held';
import { backpack, tote } from './carried';
import { outfitLap, outfitSkirt, outfitTail } from './hanging';
import { outfitLegs } from './legwear';
import { inProfile } from './round';
import { armInProfile, hangingArm, raisedSleeve, typingSleeve } from './sleeves';
import { outfitTorso } from './torso';
import type { Worn } from './worn';

/** A whole body in an outfit, from the far side to the near. */

function arm(b: BodyView, w: Worn, side: Side): void {
  if (b.pose.endsWith('type')) typingSleeve(b, w, side);
  else if (b.pose !== 'cheer' && !(b.pose.endsWith('hand') && side === 1)) hangingArm(b, w, side);
}

function nearArms(b: BodyView, w: Worn, flat: boolean): void {
  if (flat) armInProfile(b, w);
  else if (isHandPose(b.pose)) heldAfter(b);
  else if (Math.abs(b.sin) > 0.2) arm(b, w, b.order[1]);
  else {
    arm(b, w, -1);
    arm(b, w, 1);
  }
}

function raised(b: BodyView, w: Worn): void {
  const wave = b.tick % 2;
  if (b.pose.endsWith('hand') || b.pose === 'cheer') raisedSleeve(b, w, 1, wave);
  if (b.pose === 'cheer') raisedSleeve(b, w, -1, -wave);
}

export function dressedBody(b: BodyView, w: Worn): void {
  const has = (what: 'backpack' | 'tote'): boolean => !b.seated && w.carried.has(what);
  const flat = inProfile(b.sin) && (b.pose === 'stand' || b.pose === 'sit');
  if (has('backpack') && b.cos > -0.1) backpack(b, w);
  if (has('tote') && b.sin > 0.2) tote(b, w);
  outfitLegs(b, w);
  if (isHandPose(b.pose)) heldBefore(b);
  else if (Math.abs(b.sin) > 0.2) arm(b, w, b.order[0]);
  if (b.seated) outfitLap(b, w);
  else {
    outfitSkirt(b, w);
    outfitTail(b, w);
  }
  outfitTorso(b, w, flat);
  penMark(b);
  if (has('backpack') && b.cos <= -0.1) backpack(b, w);
  nearArms(b, w, flat);
  if (has('tote') && b.sin <= 0.2) tote(b, w);
  neckShadow(b, w.ink('top')[2]);
  raised(b, w);
}

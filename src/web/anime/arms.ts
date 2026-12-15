import type { BodyView, Side } from './body-view';
import { CX, rnd } from './pixels';

/** The arms of the approved poses: hanging or swinging, typing, and raised. */

const REACH_Y = [16, 17, 18, 18, 18] as const;
const isFar = (b: BodyView, side: Side): boolean => -side * b.sin < -0.2;

/** Hands forward on a keyboard, tapping in turn. */
function typingArm(b: BodyView, side: Side): void {
  const [l, m, d] = b.colours.top;
  const [skin, skinMid] = b.colours.skin;
  const far = isFar(b, side);
  const [light, mid] = far ? [m, d] : [l, m];
  const tap = (b.tick + (side > 0 ? 1 : 0)) % 2;
  for (let k = 0; k < 5; k++) {
    const t = k / 4;
    const x = rnd(CX + side * b.shoulder * b.cos + t * (3.2 * b.sin - side * 2.2 * b.cos) - 0.5);
    const y = REACH_Y[k]! + rnd(0.9 * b.cos * t) - (k > 2 ? tap : 0);
    const sleeve = k < 3 || (k === 3 && b.look.longSleeves);
    b.upper(x, y, k < 2 ? light : sleeve ? mid : skin);
    b.upper(x + 1, y, sleeve ? mid : skinMid);
    if (k !== 1 && k !== 2) continue;
    b.upper(x, y + 1, mid);
    b.upper(x + 1, y + 1, mid);
  }
}

/** An arm at the side, swinging against the leg. */
export function restingArm(b: BodyView, side: Side): void {
  const [l, m, d] = b.colours.top;
  const [skin, skinMid] = b.colours.skin;
  const far = isFar(b, side);
  const s = -b.swing * side;
  const light = far ? m : side < 0 || Math.abs(b.sin) > 0.5 ? l : m;
  const mid = far ? d : m;
  const long = b.look.longSleeves;
  for (let k = 0; k < 5; k++) {
    const t = k / 4;
    const x = rnd(CX + side * b.shoulder * b.cos + s * 2.2 * b.sin * t - 0.5);
    const y = 16 + k + rnd(s * 0.9 * b.cos * t);
    const cuff = k === 3 && long;
    const hand = k === 4 && far ? skinMid : skin;
    b.upper(x, y, k < 2 ? light : k === 2 ? mid : cuff ? d : hand);
    b.upper(x + 1, y, k < 3 ? mid : cuff ? d : skinMid);
  }
}

/** The near arm seen straight from the side, hand-placed over the narrow body. */
export function sideArm(b: BodyView): void {
  const [l, m, d] = b.colours.top;
  const [skin, skinMid] = b.colours.skin;
  const right = b.sin > 0;
  const put = (x: number, y: number, colour: number): void => b.upper(right ? x : 13 - x, y, colour);
  if (b.look.sex === 'm') {
    for (const y of [16, 17, 18]) put(9, y, m);
    for (let y = 16; y < 21; y++) put(4, y, m);
  } else {
    put(9, 16, m);
    put(9, 17, m);
    put(4, 16, m);
    put(4, 20, m);
    put(4, 21, d);
  }
  for (let k = 0; k < 6; k++) {
    const y = 16 + k;
    const o = rnd(1.9 * -b.swing * (k / 5));
    const sleeve = k < (b.look.longSleeves ? 4 : 2);
    const [q, q2] = sleeve ? [l, m] : [skin, skinMid];
    put(6 + o, y, right ? q : q2);
    put(7 + o, y, right ? q2 : q);
    if (k > 0) put(8 + o, y, d);
  }
  put(6, 15, l);
  put(7, 15, m);
}

/** An arm of an approved pose that is drawn with the body; raised arms are drawn over the head instead. */
export function bodyArm(b: BodyView, side: Side): void {
  if (b.pose.endsWith('type')) typingArm(b, side);
  else if (b.pose !== 'cheer' && !(b.pose.endsWith('hand') && side === 1)) restingArm(b, side);
}

/** An arm straight up beside the head, the hand waving by a column. */
function raisedArm(b: BodyView, side: Side, wave: number): void {
  const [light, mid] = b.colours.top;
  const [skin, skinMid] = b.colours.skin;
  const right = b.cos >= 0 ? side > 0 : side < 0;
  for (let y = 6; y < 17; y++) {
    const bare = y < 9 || (y < 12 && !b.look.longSleeves);
    const x = (right ? 13 : -1) + (y < 10 ? wave : 0) - (y > 14 ? (right ? 1 : -1) : 0);
    b.above(x, y + b.dip, bare ? skin : light);
    b.above(x + 1, y + b.dip, bare ? skinMid : mid);
  }
}

export function raisedArms(b: BodyView): void {
  const wave = b.tick % 2;
  if (b.pose.endsWith('hand') || b.pose === 'cheer') raisedArm(b, 1, wave);
  if (b.pose === 'cheer') raisedArm(b, -1, -wave);
}

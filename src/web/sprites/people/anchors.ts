/**
 * The CONTRACT between the people art and the runtime composer (docs/CHARACTERS.md section 11,
 * docs/CHIBI.md). Every table is generated from the same frame specs that draw the bodies, so a
 * layer placed at these points is glued by construction.
 *
 *  Body frame 24x32, anchor FEET (12, 31) = the floor between the feet.
 *  HEAD[name][frame] = head-box top-left (the box is 14x12). Head layers (crop 18x18, anchor
 *    (2, 3)) and the live face are drawn there. At rest (5, 5), seated too (chibis sit on the seat
 *    at the height their hips have standing).
 *  NECK[name][frame] = neck point; torso layers (crop 16x10, anchor (8, 2)) go there. Usually
 *    HEAD + NECK_OFFSET (7, 12); the nod, bow and sleep move the head alone.
 *  HIP[name][frame]  = hip point; lower layers (skirt, dress; crop 16x8, anchor (8, 2)) go there.
 *    (12, 24) at rest; it follows the walk bob, squats and jumps.
 *  Mirror for sw / nw: compose the se / ne frame unmirrored, then flip the canvas.
 */
import { ANIMS, type AnimId } from './anims';
import { ARMS, handAt } from './arms';
import { BODY_ART, bodyName } from './bodies';
import { FEET, NECK_OFFSET, type Build, type Pt, type View } from './kit';

export { ANIMS, ANIM_IDS, type AnimId, type AnimMeta, type LegFamily } from './anims';
export { bodyName } from './bodies';
export { FEET, NECK_OFFSET, FRAME_W, FRAME_H, HEAD_CROP, TORSO_CROP, LOWER_CROP, type Pt as XY } from './kit';

type Table = Readonly<Record<string, readonly Pt[]>>;

const table = (pick: (s: (typeof BODY_ART)[number]['specs'][number]) => Pt): Table =>
  Object.fromEntries(BODY_ART.map((a) => [a.name, a.specs.map(pick)]));

export const HEAD: Table = table((s) => s.head);
export const NECK: Table = table((s) => s.neck);
export const HIP: Table = table((s) => s.hip);

export const frontName = (body: string): string => `${body}-front`;

/** Lower (skirt / dress) layer for a body. One frame; it follows the body through hipAt(). */
export function lowerName(build: Build, anim: AnimId, view: View): string {
  return `person-skirt-${ANIMS[anim].legs}-${build}-${view}`;
}

function lookup(t: Table, name: string, frame: number, what: string): Pt {
  const list = t[name];
  if (!list) throw new Error(`people anchors: no ${what} entry for ${name}`);
  const p = list[frame % list.length];
  if (!p) throw new Error(`people anchors: ${name} has no frame ${frame}`);
  return p;
}

export const headAt = (name: string, frame: number): Pt => lookup(HEAD, name, frame, 'HEAD');
export const neckAt = (name: string, frame: number): Pt => lookup(NECK, name, frame, 'NECK');
export const hipAt = (name: string, frame: number): Pt => lookup(HIP, name, frame, 'HIP');

/** True when the neck is not head + NECK_OFFSET (the head moved alone). */
export const headMovedAlone = (name: string, frame: number): boolean => {
  const [hx, hy] = headAt(name, frame);
  const [nx, ny] = neckAt(name, frame);
  return hx + NECK_OFFSET[0] !== nx || hy + NECK_OFFSET[1] !== ny;
};

/** Where the game draws the amber "needs you" marker: the top of the raised hand (unmirrored). */
export function markerAt(build: Build, anim: 'raise-hand' | 'sit-raise-hand', view: View, frame: number): Pt {
  const name = bodyName(build, anim, view);
  const neck = neckAt(name, frame);
  const pose = frame % 2 ? ARMS.raise2 : ARMS.raise;
  const [x, y] = handAt(build, view === 'se' ? 'R' : 'L', neck, pose);
  return view === 'se' ? [x, y - 1] : [x + 1, y - 1];
}

/** Head layers hidden by some hair styles in a view (composer rule). */
export const HIDDEN_BY_HAIR: Readonly<Record<string, readonly string[]>> = {
  // the glasses' temple arm sits on the ear; scarves and long hair cover the ear from behind
  'person-acc-glasses-ne': ['tudung', 'long', 'bob', 'curly'],
  'person-acc-pencil-ne': ['tudung'],
  'person-acc-pencil-se': ['tudung'],
};

export { FEET as FEET_ANCHOR };

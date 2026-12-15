import type { HeadView } from './head-view';
import { INK, MOUTH, TONGUE, WHITE } from './palette';
import { CX, rnd } from './pixels';

/** The face under the hair: skin, jaw, ears, eyes and the talking mouth, from any angle. */

/** An eye that was drawn, so a mood can redraw it: its columns, side of the face, and iris column. */
export interface EyeSpot {
  readonly cols: readonly number[];
  readonly side: 1 | -1;
  readonly inner: number;
}

const NOSE: Readonly<Record<number, number>> = { 6: -1, 10: -1, 12: 1, 14: -1 };
const JAW: Readonly<Record<number, number>> = { 12: 1, 13: 2, 14: 3 };
const NECK_COLUMNS = [5, 6, 7, 8] as const;

/** Where a direction on the face lands on screen: column, and how much it faces the viewer. */
export function onFace(v: HeadView, f: number, radius: number): readonly [x: number, facing: number] {
  const t = f + v.angle;
  return [CX + (radius - 0.5 * Math.abs(v.sin)) * Math.sin(t) + 1.5 * v.sin, Math.cos(t)];
}

/** The nape, and past it the far cheek with the corner of an eye. */
export function skinAway(v: HeadView): void {
  const [light, mid, dark] = v.colours.skin;
  for (let y = v.style.neck ?? 10; y < 16; y++) for (const x of NECK_COLUMNS) v.paint(x, y, y === 12 || y === 15 ? dark : mid);
  if (Math.abs(v.sin) <= 0.3) return;
  const edge = rnd(CX + 5.1 * Math.abs(v.sin) - 0.6 * Math.max(0, -v.cos));
  for (let y = 8; y < 15; y++) {
    const k = y === 8 || y === 13 ? -1 : y === 14 ? -2 : 0;
    for (let x = 6; x <= edge + k; x++) v.facing(x, y, x < edge + k - 1 || y >= 13 ? mid : light);
  }
  if (v.cos <= -0.72) return;
  v.facing(edge, 10, INK);
  if (v.look.sex === 'f') v.facing(edge + 1, 9, INK);
  v.facing(edge - 1, 12, v.colours.cheek);
}

/** The face turned toward the viewer, shaded at its edges. */
export function skinFront(v: HeadView): void {
  const [light, mid] = v.colours.skin;
  const shift = rnd(1.9 * v.sin);
  for (let y = 6; y < 15; y++) {
    const from = (y < 14 ? 3 : 4) + shift;
    const to = (y < 14 ? 10 : 9) + shift;
    for (let x = from; x <= to; x++) v.paint(x, y, ((x === from || x === to) && y > 7) || y === 14 ? mid : light);
  }
}

/** The profile: brow, nose and chin, the jaw running back to the neck. */
export function skinSide(v: HeadView): void {
  const [light, mid, dark] = v.colours.skin;
  for (let y = 6; y < 15; y++) {
    const front = 11 + (NOSE[y] ?? 0);
    const back = 5 + (JAW[y] ?? 0);
    for (let x = back; x <= front; x++) v.facing(x, y, y === 14 || (x - back <= 1 && y > 11) ? mid : light);
  }
  for (let y = 12; y < 16; y++) for (const x of NECK_COLUMNS) v.paint(x, y, y > 14 ? dark : mid);
  for (let x = 7; x <= 10; x++) v.facing(x, 14, mid);
}

/** The mouth in profile; a moustache covers its corner. */
export function sideMouth(v: HeadView, covered: boolean): void {
  const { lip } = v.colours;
  v.facing(11, 13, v.mouth === 'closed' ? lip : MOUTH);
  if (!covered) v.facing(10, 13, v.mouth === 'closed' ? lip : MOUTH);
  if (v.mouth !== 'open') return;
  v.facing(11, 14, TONGUE);
  v.facing(10, 14, MOUTH);
}

export function earFront(v: HeadView): void {
  for (const f of [1.5, -1.5]) {
    const [x, facing] = onFace(v, f, 4);
    if (facing <= 0.35 || facing >= 0.97) continue;
    v.paint(rnd(x), 11, v.colours.skin[1]);
    v.paint(rnd(x), 12, v.colours.skin[1]);
  }
}

export function earSide(v: HeadView): void {
  const [light, mid] = v.colours.skin;
  v.facing(6, 10, mid);
  v.facing(6, 11, light);
  v.facing(7, 11, mid);
  v.facing(6, 12, mid);
}

/** One tall eye set back from the nose, its lash sweeping back. */
export function eyeSide(v: HeadView): void {
  if (v.blink) {
    v.facing(10, 12, INK);
    v.facing(9, 12, INK);
    v.facing(8, 11, INK);
    return;
  }
  for (const x of [10, 9, 8]) v.facing(x, 10, INK);
  if (v.look.sex === 'f') v.facing(8, 9, INK);
  v.facing(10, 11, INK);
  v.facing(10, 12, v.colours.iris);
  v.facing(9, 11, WHITE);
  v.facing(9, 12, WHITE);
}

/** Which column holds the iris: both eyes look in when facing us, or the way the head or glance goes. */
function irisColumn(v: HeadView, cols: readonly number[], side: 1 | -1): number {
  const look = v.glance ?? (Math.abs(v.sin) < 0.2 ? 0 : v.sin > 0 ? 1 : -1);
  const right = look === 0 ? side < 0 : look > 0;
  return right ? cols[cols.length - 1]! : cols[0]!;
}

function eyeFront(v: HeadView, side: 1 | -1): EyeSpot | null {
  const [x, facing] = onFace(v, side * 0.5, 4.1);
  if (facing < 0.18) return null;
  const two = facing > 0.42;
  const first = two ? rnd(x - 0.5) : rnd(x);
  const cols = two ? [first, first + 1] : [first];
  const inner = irisColumn(v, cols, side);
  if (v.blink) {
    for (const q of cols) v.paint(q, 11, INK);
    return { cols, side, inner };
  }
  for (const q of cols) v.paint(q, 10, INK);
  if (v.look.sex === 'f' && two) v.paint(side < 0 ? first - 1 : first + 2, 10, INK);
  for (const q of cols) {
    const white = two && q !== inner;
    v.paint(q, 11, white ? WHITE : INK);
    v.paint(q, 12, white ? WHITE : v.colours.iris);
  }
  return { cols, side, inner };
}

export function eyesFront(v: HeadView): readonly EyeSpot[] {
  return [eyeFront(v, -1), eyeFront(v, 1)].filter((e): e is EyeSpot => e !== null);
}

export function mouthFront(v: HeadView): void {
  const [x, facing] = onFace(v, 0, 4);
  if (facing <= -0.12) return;
  const shift = rnd(1.9 * v.sin);
  const edge = v.sin > 0 ? Math.min(rnd(x), 10 + shift) : Math.max(rnd(x), 3 + shift);
  for (const q of facing > 0.45 ? [rnd(x - 0.5), rnd(x + 0.5)] : [edge]) {
    if (v.mouth === 'open') v.paint(q, 13, MOUTH);
    v.paint(q, 14, v.mouth === 'open' ? TONGUE : v.mouth === 'half' ? MOUTH : v.colours.lip);
  }
}

/** The tip of the nose breaking the far edge of the face. */
export function noseTip(v: HeadView): void {
  if (Math.abs(v.sin) > 0.6 && v.cos > 0.2) v.facing(11, 12, v.colours.skin[0]);
}

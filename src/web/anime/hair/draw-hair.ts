import type { HeadView } from '../head-view';
import { INK } from '../palette';
import { CX, rnd, wrap } from '../pixels';
import { crownOf, hairEdge, lockPoint, type HairPoint, type LockPoint, type Spike } from './style';
import { lockTexture, whorlTexture } from './texture';
import { cheekPast } from './tudung';

/** Painting any hairstyle round the head, from its registry entry alone. */

/** Painted pixels waiting for the face to go underneath: x, y, colour in turn. */
export type PixelRun = number[];

/** From the side: the lowest fringe row for each column in front of the ear. */
const SIDE_FRINGE: Readonly<Record<number, number>> = { 7: 10, 8: 9, 9: 9, 10: 8, 11: 9, 12: 8, 13: 7 };

function pixelColour(v: HeadView, p: HairPoint): number {
  const whorl = v.style.whorl ? whorlTexture(p) : null;
  return whorl ?? (v.style.texture ?? lockTexture)(p);
}

/** Hair that would cover the face in this view is left out. */
function coversFace(v: HeadView, off: number, x: number, y: number, u: number): boolean {
  if (v.style.scarf) return v.profile && y > 8 && y < 14 && (x - CX) * v.sin > 1;
  if (y > 9 && Math.abs(v.sin) > 0.55 && u * v.sin > 0 && off < 1.1) return true;
  return v.profile && y > (SIDE_FRINGE[v.sin > 0 ? x : 13 - x] ?? 99);
}

/** Columns across one row of the shell, with the near and far lock at each. */
function shellRow(v: HeadView, y: number, w: number, crown: number, near: PixelRun): void {
  const { style, seed, angle } = v;
  const { hair } = v.colours;
  for (let x = -3; x < 17; x++) {
    const u = (x - CX) / w;
    if (Math.abs(u) > 1) {
      const flick = lockPoint(style, wrap(((u > 0 ? 1 : -1) * Math.PI) / 2 - angle), seed);
      if (Math.abs(x - CX) <= w + (style.jut?.(flick, y) ?? 0) && y <= hairEdge(style, flick) + 1) near.push(x, y, u > 0 ? hair[2] : hair[1]);
      continue;
    }
    const bend = Math.asin(u);
    const point: LockPoint = lockPoint(style, wrap(bend - angle), seed);
    const edge = hairEdge(style, point);
    if (y <= edge && !coversFace(v, point.off, x, y, u)) near.push(x, y, pixelColour(v, { ...point, x, y, u, depth: y - crown, edge, colours: hair }));
    else if (y <= hairEdge(style, lockPoint(style, wrap(Math.PI - bend - angle), seed))) v.strand(x, y, hair[2]);
  }
}

/** Paint the far side of the shell and return the near side, which goes over the face. */
export function hairShell(v: HeadView): PixelRun {
  const near: PixelRun = [];
  const crown = crownOf(v.style);
  for (let y = crown; y < 18; y++) {
    const w = v.style.widths[y] ?? 0;
    if (w > 0) shellRow(v, y, w, crown, near);
  }
  return near;
}

export function paintRun(v: HeadView, run: PixelRun): void {
  for (let i = 0; i < run.length; i += 3) v.strand(run[i]!, run[i + 1]!, run[i + 2]!);
}

/** The letters of a hand-drawn map that are hair. */
const HAIR_INKS = 'abmd';

/** Seen from behind at an angle: the hand-drawn hair, ear, cheek and nape. */
function hairBehind(v: HeadView): void {
  const { skin, cheek } = v.colours;
  const [a, b, m, d] = v.colours.hair;
  const far = v.cos < -0.78;
  if (!v.style.behind) {
    if (!far) cheekPast(v);
    return;
  }
  for (let y = 8; y < 15; y++) for (let x = -3; x < 17; x++) v.paint(x, y, 0);
  const paints: Readonly<Record<string, number>> = { a, b, m, d, A: skin[0], t: skin[1], n: skin[2], e: INK, h: cheek };
  v.style.behind.forEach((row, j) => {
    const shown = far ? `${row.slice(0, 10)}${row.slice(11)}.`.replace('e', 'A') : row;
    for (let x = 0; x < shown.length; x++) if (shown[x] !== '.') (HAIR_INKS.includes(shown[x]!) ? v.strandFacing : v.facing)(x, 8 + j, paints[shown[x]!]!);
    if (v.look.sex === 'f' && shown.includes('e')) v.facing(11, 8 + j, INK);
  });
}

/** Ears showing past the hair when the head faces straight away. */
function earsBehind(v: HeadView): void {
  const ears = v.style.earsBehind;
  const turned = Math.abs(v.sin) >= 0.35;
  if (!ears || (!ears.straight && !turned)) return;
  const out = v.sin > 0 ? 1 : -1;
  for (const f of [1.62, -1.62]) {
    const t = f + v.angle;
    if (Math.cos(t) <= -0.35 || Math.abs(Math.sin(t)) <= 0.25) continue;
    const x = rnd(CX + (turned ? 4.4 : 5.3) * Math.sin(t));
    v.paint(x, ears.y, v.colours.skin[0]);
    v.paint(x, ears.y + 1, v.colours.skin[1]);
    if (Math.abs(v.sin) <= 0.35) continue;
    v.strand(x - out, ears.y, v.colours.hair[2]);
    v.paint(x + out, ears.y, v.colours.skin[1]);
  }
}

export function backOfHead(v: HeadView): void {
  if (!v.away) return;
  if (Math.abs(v.sin) > 0.34) hairBehind(v);
  else earsBehind(v);
}

/** From the side: the swept fringe, the back of the head down to the neck, and the lock by the ear. */
export function hairSide(v: HeadView): void {
  const { side } = v.style;
  if (!v.profile || !side) return;
  const [a, b, m, d] = v.colours.hair;
  const shades = { base: b, shade: m } as const;
  for (const [y, from, to, shade] of side.fringe) {
    for (let x = from; x <= to; x++) v.strandFacing(x, y, y === 4 && x === from ? a : x === to && y > 5 ? m : shades[shade]);
  }
  for (const [y, from] of side.nape) {
    for (let x = from; x < 6; x++) v.strandFacing(x, y, y >= (side.napeDark ?? 12) ? d : x <= from + 1 || (x + y) % 3 === 0 ? m : b);
  }
  if (!side.lock) return;
  const { to, inner } = side.lock;
  for (let y = 8; y <= to; y++) {
    v.strandFacing(7, y, y > to - 2 ? m : b);
    if (inner && y < to - 1) v.strandFacing(6, y, shades[inner]);
  }
}

function spike(v: HeadView, [f, out, height, lean]: Spike): void {
  const [a, b, m] = v.colours.hair;
  const t = f + v.angle;
  const foot = CX + out * Math.sin(t);
  const slope = lean * v.cos + 0.35 * Math.sin(t);
  const base = rnd(crownOf(v.style) + 1.2);
  for (let i = 0; i < Math.trunc(height) + 2; i++) {
    const half = Math.max(0.5, (height + 0.9 - i) * 0.8);
    const middle = foot + slope * i * 0.8;
    for (let x = -4; x < 18; x++) {
      if (Math.abs(x - middle) <= half) v.paint(x, base - i, x < middle - 0.3 && i > 0 ? a : x > middle + 0.8 ? m : b);
    }
  }
}

/** Spikes on the crown, far ones first. */
export function crownSpikes(v: HeadView): void {
  const depth = (s: Spike): number => Math.cos(s[0] + v.angle);
  for (const s of [...(v.style.spikes ?? [])].sort((p, q) => depth(p) - depth(q))) spike(v, s);
}

import type { HeadView } from '../head-view';
import { INK } from '../palette';
import { CX, mix, rnd, wrap } from '../pixels';
import type { AnimeLook } from '../types';
import { TONES } from './parts';
import { hairColour } from './shades';
import { crownOf, hairEdge, hairJut, lockPoint, swayAt, type Lump, type Spike } from './style';

/** Painting any hairstyle round the head, from its registry entry alone. */

/** Painted pixels waiting for the face to go underneath: x, y, colour in turn. */
export type PixelRun = Int32Array;
/** The round of hair seen from one angle: the far side, under the face, and the near side over it. */
export interface HairShell {
  readonly far: PixelRun;
  readonly near: PixelRun;
}

const SIDE_FRINGE: Readonly<Record<number, number>> = { 7: 10, 8: 9, 9: 9, 10: 8, 11: 9, 12: 8, 13: 7 };
/** Below this row the far side of long hair hangs behind the body. */
const SHOULDER = 14;

/** Hair that would cover the face in this view is left out. */
function coversFace(v: HeadView, off: number, x: number, y: number, u: number): boolean {
  if (v.style.scarf) return v.profile && y > 8 && y < 14 && (x - CX) * v.sin > 1;
  if (y > 9 && Math.abs(v.sin) > 0.55 && u * v.sin > 0 && off < 1.1) return true;
  return v.profile && y > ((v.style.sideFringe ?? SIDE_FRINGE)[v.sin > 0 ? x : 13 - x] ?? 99);
}

function farColour(v: HeadView, y: number): number {
  const { trim } = v.colours;
  return v.style.shade === 'sport' && trim !== null && y >= 14 ? trim : v.hair[2];
}

/** Columns across one row of the shell, with the near and far lock at each. */
function shellRow(v: HeadView, y: number, w: number, crown: number, far: number[], near: number[]): void {
  const { style, seed, angle, hair } = v;
  const { trim } = v.colours;
  const skin = v.colours.skin[1];
  for (let x = -3; x < 17; x++) {
    const u = (x - CX) / w;
    if (Math.abs(u) > 1) {
      const flick = lockPoint(style, wrap(((u > 0 ? 1 : -1) * Math.PI) / 2 - angle), seed);
      if (Math.abs(x - CX) <= w + hairJut(style, flick, y) && y <= hairEdge(style, flick) + 1) near.push(x, y, u > 0 ? hair[2] : hair[1]);
      continue;
    }
    const bend = Math.asin(u);
    const point = lockPoint(style, wrap(bend - angle), seed);
    const edge = hairEdge(style, point);
    if (y <= edge && !coversFace(v, point.off, x, y, u)) {
      const { f, off, lock, across } = point;
      near.push(x, y, hairColour({ f, off, lock, across, seed, style, x, y, u, depth: y - crown, edge, colours: hair, trim }, skin));
    } else if (y <= hairEdge(style, lockPoint(style, wrap(Math.PI - bend - angle), seed))) far.push(x, y, farColour(v, y));
  }
}

function makeShell(v: HeadView): HairShell {
  const far: number[] = [];
  const near: number[] = [];
  const crown = crownOf(v.style);
  v.style.widths.forEach((w, y) => {
    if (w > 0) shellRow(v, y, w, crown, far, near);
  });
  return { far: Int32Array.from(far), near: Int32Array.from(near) };
}

/** A person's shells by angle: blinks, talking, moods and swaying hair all share one. */
const shells = new WeakMap<AnimeLook, Map<number, HairShell>>();
/** One for every 5 degrees; about 3 KB each. */
const SHELLS_MAX = 72;

export function hairShell(v: HeadView): HairShell {
  const known = shells.get(v.look) ?? new Map<number, HairShell>();
  if (known.size === 0) shells.set(v.look, known);
  const hit = known.get(v.angle);
  if (hit) return hit;
  const made = makeShell(v);
  if (known.size >= SHELLS_MAX) known.clear();
  known.set(v.angle, made);
  return made;
}

export function paintNear(v: HeadView, { near }: HairShell): void {
  for (let i = 0; i < near.length; i += 3) v.strand(near[i]!, near[i + 1]!, near[i + 2]! >>> 0);
}

/** The far side; below the shoulders, long hair hangs behind the body and swings with the rest. */
export function paintFar(v: HeadView, { far }: HairShell): void {
  for (let i = 0; i < far.length; i += 3) {
    const [x, y, colour] = [far[i]!, far[i + 1]!, far[i + 2]! >>> 0];
    if (!v.style.hangsBehind || y <= SHOULDER) v.strand(x, y, colour);
    else v.hang(x + swayAt(v.style.loose?.ends, y, v.hairSway), y - v.hairLift, colour);
  }
}

/** Soft extra volume that changes the outline, lit like the rest. */
export function lumps(v: HeadView): void {
  const [a, b, m] = v.hair;
  const lump = ([f, out, row, wide, high]: Lump): void => {
    const middle = CX + out * Math.sin(f + v.angle);
    for (let y = -2; y < 9; y++) {
      for (let x = -3; x < 17; x++) {
        const u = (x - middle) / wide;
        const w = (y - row) / high;
        if (u * u + w * w <= 1) v.strand(x, y, u + w < -0.65 ? a : u > 0.55 ? m : b);
      }
    }
  };
  v.style.lumps?.forEach(lump);
}

/** The sliver of face past hair or a scarf that covers the neck, seen from behind at an angle. */
function cheekPast(v: HeadView): void {
  const { skin, cheek } = v.colours;
  for (let y = 9; y < 13; y++) {
    v.facing(12, y, y < 12 ? skin[0] : skin[1]);
    if (y < 12) v.facing(11, y, skin[1]);
    else v.strandFacing(11, y, v.hair[2]);
  }
  v.facing(12, 10, INK);
  v.facing(11, 10, INK);
  v.facing(11, 12, cheek);
}

const MAP_TOP = 8;
const clippedAt = (v: HeadView, j: number): number => (v.style.fade ? v.style.fade.rows[MAP_TOP + j] ?? 0.5 : Math.min(0.85, 0.5 + 0.12 * j));

/** Seen from behind at an angle: the hand-drawn hair, ear, cheek and nape. */
function hairBehind(v: HeadView): void {
  const far = v.cos < -0.78;
  if (!v.style.behind) return far ? undefined : cheekPast(v);
  const { skin, cheek } = v.colours;
  const [a, b, m, d] = v.hair;
  const hair: Readonly<Record<string, number>> = { a, b, m, d };
  const face: Readonly<Record<string, number>> = { A: skin[0], t: skin[1], n: skin[2], e: INK, h: cheek };
  v.style.behind.forEach((row, j) => {
    const y = MAP_TOP + j;
    const shown = far ? `${row.slice(0, 10)}${row.slice(11)}.`.replace('e', 'A') : row;
    for (let x = -3; x < 17; x++) {
      const ch = shown[x] ?? '.';
      if (ch === '*') continue;
      if (ch === 'f') v.strandFacing(x, y, mix(m, skin[1], clippedAt(v, j)));
      else if (hair[ch] !== undefined) v.strandFacing(x, y, hair[ch]);
      else v.facing(x, y, face[ch] ?? 0);
    }
    if (v.look.sex === 'f' && shown.includes('e')) v.facing(11, y, INK);
  });
}

/** Ears showing past the hair when the head faces straight away. */
function earsBehind(v: HeadView): void {
  const { ears, earsLow } = v.style;
  const turned = Math.abs(v.sin) >= 0.35;
  if ((ears !== 'under' && !earsLow) || (earsLow && !turned)) return;
  const y = earsLow ? 11 : 10;
  for (const f of [1.62, -1.62]) {
    const t = f + v.angle;
    if (Math.cos(t) <= -0.35 || Math.abs(Math.sin(t)) <= 0.25) continue;
    const x = rnd(CX + (turned ? 4.4 : 5.3) * Math.sin(t));
    v.paint(x, y, v.colours.skin[0]);
    v.paint(x, y + 1, v.colours.skin[1]);
    if (Math.abs(v.sin) <= 0.35) continue;
    v.strand(x - v.dir, y, v.hair[2]);
    v.paint(x + v.dir, y, v.colours.skin[1]);
  }
}

/** Ears that stand clear of short hair, from the front and the back. */
export function clearEars(v: HeadView): void {
  const turn = Math.abs(v.sin);
  if (v.style.ears !== 'clear' || v.profile || (v.cos <= 0 && turn >= 0.36)) return;
  const [light, mid] = v.colours.skin;
  for (const f of [1.5, -1.5]) {
    const t = f + v.angle;
    const facing = Math.cos(t);
    const side = Math.sin(t) > 0 ? 1 : -1;
    if (facing <= -0.4) continue;
    if (turn < 0.36) {
      const x = rnd(CX + side * 5.5);
      v.paint(x, 10, side < 0 ? light : mid);
      v.paint(x, 11, mid);
    } else if (facing > 0.3) {
      const x = rnd(CX + 4.3 * Math.sin(t) + 0.6 * v.sin);
      v.paint(x, 10, light);
      v.paint(x, 11, mid);
      v.paint(x + v.dir, 10, mid);
    }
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
  const [a, b, m, d] = v.hair;
  for (const [y, from, to, tone] of [...side.fringe, ...(v.sin < 0 ? side.fringeLeft ?? [] : [])]) {
    for (let x = from; x <= to; x++) v.strandFacing(x, y, y === 4 && x === from ? a : x === to && y > 5 ? m : v.hair[TONES[tone]]);
  }
  for (const [y, from] of side.nape) {
    for (let x = from; x < 6; x++) v.strandFacing(x, y, y >= (side.napeDark ?? 12) ? d : x <= from + 1 || (x + y) % 3 === 0 ? m : b);
  }
  if (!side.lock) return;
  const { to, inner } = side.lock;
  for (let y = 8; y <= to; y++) {
    v.strandFacing(7, y, y > to - 2 ? m : b);
    if (inner && y < to - 1) v.strandFacing(6, y, v.hair[TONES[inner]]);
  }
}

function spike(v: HeadView, [f, out, height, lean]: Spike): void {
  const [a, b, m] = v.hair;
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

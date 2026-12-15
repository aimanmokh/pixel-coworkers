import type { HeadView } from '../head-view';
import { CX, glow, rgb, rnd, wrap } from '../pixels';
import { swayAt, type HairPart, type Tone } from './style';
import type { HairColours } from './shades';

/** The pieces on the hair: tails, plaits, buns, bows, bands, a shawl's loose end and stray strands. */

type Part<K extends HairPart['kind']> = Extract<HairPart, { readonly kind: K }>;
type Put = (x: number, y: number, colour: number) => void;

export const TONES: Readonly<Record<Tone, 0 | 1 | 2 | 3>> = { shine: 0, base: 1, shade: 2, deep: 3 };
/** Ribbons and bands are gold. */
const GOLD_LIGHT = rgb('ffe79a');
const GOLD = rgb('ffd45e');
const GOLD_MID = rgb('e0a93a');
const GOLD_DARK = rgb('b98322');

const putOf = (v: HeadView, behind: boolean): Put => (behind ? v.hang : v.paint);

const PONYTAIL_HALF = [1.2, 2, 2.4, 2.5, 2.5, 2.4, 2.4, 2.2, 2.2, 2, 2, 1.8, 1.6, 1.4, 1.2, 1, 0.8, 0.5, 0.3] as const;
/** Below this row a lifted ponytail is a row shorter. */
const PONYTAIL_BEND = 10;

function ponytailTone(r: number, y: number, [a, b, m]: HairColours): number {
  if ((y === 4 || y === 5) && r > -0.7 && r < 0.2) return glow(a);
  if (r < -0.45 && y < 14) return a;
  return r > 0.4 || y > 14 ? m : b;
}

/** A high ponytail with a ribbon, swinging behind the walk. */
function ponytail(v: HeadView): void {
  const behind = v.cos > 0.05;
  const put = putOf(v, behind);
  const stride = 0.5 * Math.sin(v.swing);
  for (let y = behind ? 0 : 1; y < 19 - v.hairLift; y++) {
    const half = PONYTAIL_HALF[v.hairLift > 0 && y > PONYTAIL_BEND ? y + 1 : y]!;
    const middle = CX - (3.6 + Math.min(2.6, y * 0.9) - Math.max(0, y - 9) * 0.12) * v.sin + stride * (y / 9) + swayAt(v.style.loose?.tail, y, v.hairSway);
    for (let x = -4; x < 18; x++) {
      const r = (x - middle) / Math.max(half, 0.5);
      if (Math.abs(r) <= 1.05) put(x, y, ponytailTone(r, y, v.hair));
    }
  }
  ribbon(v, rnd(CX - 3.6 * v.sin - 0.5), !behind || Math.abs(v.sin) > 0.5);
}

function ribbon(v: HeadView, x: number, small: boolean): void {
  const band = small ? [GOLD, GOLD, GOLD_MID] : [GOLD, GOLD_LIGHT, GOLD_MID, GOLD_MID, GOLD, GOLD_MID];
  const from = small ? x - 1 : x - 2;
  band.forEach((colour, i) => v.paint(from + i, 1, colour));
  v.paint(from, 2, GOLD_MID);
  v.paint(from + band.length - 1, 2, small ? GOLD_MID : GOLD_DARK);
}

/** A bow or clip at one direction on the hair; a thin version when seen edge-on. */
function badge(v: HeadView, p: Part<'badge'>): void {
  const facing = Math.cos(p.at + v.angle);
  if (facing < -0.05 || (p.extra && !v.look.extras.includes(p.extra))) return;
  const left = rnd(CX + p.out * Math.sin(p.at + v.angle) - 0.5);
  for (const [x, y, colour] of facing < 0.66 ? p.thin : p.wide) v.paint(left + x, y, rgb(colour));
}

function braidTone(r: number, i: number, rows: number, [a, b, m, d]: HairColours): number {
  if (i === rows - 2) return r < 0.3 ? GOLD : GOLD_MID;
  if (i === rows - 1) return r < 0.2 ? b : m;
  if (i % 2 !== 0) return Math.abs(r) < 0.3 ? m : r < 0 ? a : b;
  return Math.abs(r) < 0.45 ? b : r < 0 ? m : d;
}

function tailTone(r: number, i: number, rows: number, [a, b, m]: HairColours): number {
  if (i === 0) return r < 0.2 ? GOLD : GOLD_MID;
  if (i === 3 && r > -0.8 && r < 0.1) return glow(a, 0.3);
  if (r < -0.35 && i < rows - 3) return a;
  return r > 0.35 || i > rows - 4 ? m : b;
}

const outAt = (out: number | readonly number[], i: number): number => (typeof out === 'number' ? out : out[i]!);

/** A hanging tail or plait, one row at a time. */
function tail(v: HeadView, p: Part<'tail' | 'braid' | 'drape'>): void {
  const t = p.at + v.angle;
  const behind = Math.cos(t) < -0.42;
  if (behind && Math.abs(v.sin) > 0.8) return;
  const put = putOf(v, behind);
  const rows = p.half.length;
  const tone = p.kind === 'braid' ? braidTone : tailTone;
  for (let i = 0; i < rows; i++) {
    const y = p.top + i;
    const stride = ((0.5 * Math.sin(v.swing) * i) / rows) * (Math.abs(v.sin) + 0.3);
    const middle = CX + outAt(p.out, i) * Math.sin(t) + stride + swayAt(v.style.loose?.tail, y, v.hairSway);
    for (let x = -5; x < 21; x++) {
      const r = (x - middle) / Math.max(p.half[i]!, 0.5);
      if (Math.abs(r) <= 1.02) put(x, y, tone(r, i, rows, v.hair));
    }
  }
}

/** The loose end of a shawl lying over the shoulder. */
function drape(v: HeadView, p: Part<'tail' | 'braid' | 'drape'>): void {
  const t = p.at + v.angle;
  const facing = Math.cos(t);
  if (facing < -0.1) return;
  const [a, b, m] = v.hair;
  const rows = p.half.length;
  for (let i = 0; i < rows; i++) {
    const half = p.half[i]! * (0.62 + 0.38 * facing);
    const middle = CX + outAt(p.out, i) * Math.sin(t) * (1 - 0.03 * i) + swayAt(v.style.loose?.tail, p.top + i, v.clothSway);
    for (let x = -5; x < 21; x++) {
      const r = (x - middle) / Math.max(half, 0.5);
      if (Math.abs(r) > 1.02) continue;
      const fold = r > 0.5 || Math.abs(r + 0.1) < 0.2;
      v.paint(x, p.top + i, i === rows - 1 ? v.colours.trim ?? m : fold ? m : r < -0.5 ? a : b);
    }
  }
}

/** Little C-shaped curls: light top, dark hollow. */
function curlBall(u: number, w: number, [a, b, m, d]: HairColours): number {
  const e = Math.sin(u * 9 + w * 3) + Math.sin(w * 9 - u * 4);
  const z = u * 0.8 + w;
  if (z > 0.95 || (z > 0.35 && e < -1.1)) return d;
  if (z > 0.6 || e < -0.75) return m;
  if (z < 0.25 && e > 0.8) return a;
  return z < -0.55 && e > 0.3 ? glow(a, 0.2) : b;
}
/** A neat knot with one strand across it. */
function knotBall(u: number, w: number, [a, b, m, d]: HairColours): number {
  if (u > -0.75 && u < -0.1 && w > -0.7 && w < -0.2) return glow(a, 0.3);
  if (Math.abs(u - w * 0.5 - 0.15) < 0.2) return m;
  if (u + w > 0.85) return d;
  if (u + w > 0.6) return m;
  return u + w < -0.5 ? a : b;
}
/** Two crossing coils. */
function coilBall(u: number, w: number, [a, b, m, d]: HairColours): number {
  const e = Math.sin(u * 3.2 + w * 4.2);
  if (u > -0.5 && u < -0.05 && w > -0.6 && w < -0.3) return glow(a, 0.3);
  if (u + w > 0.95) return d;
  if (e > 0.72 || u + w > 0.65) return m;
  return e < -0.75 || u + w < -0.75 ? a : b;
}
const BALLS = { curl: curlBall, knot: knotBall, coil: coilBall } as const;

/** A bun or puff: a round of hair with its own light. */
function ball(v: HeadView, p: Part<'ball'>): void {
  const t = p.at + v.angle;
  const behind = Math.cos(t) < 0.02;
  const put = putOf(v, behind);
  const middle = CX + p.out * Math.sin(t);
  const [count, depth] = p.bumps ?? [0, 0];
  const shadow = v.hair[p.shade === 'curl' ? 2 : 3];
  for (let y = -5; y < 12; y++) {
    for (let x = -5; x < 21; x++) {
      const u = (x - middle) / p.wide;
      const w = (y - p.y) / p.high;
      if (Math.abs(u) ** 2.3 + Math.abs(w) ** 2.3 > 0.99 - depth * (1 - Math.cos(count * Math.atan2(w, u) + 0.6))) continue;
      put(x, y, behind && y >= p.base ? shadow : BALLS[p.shade](u, w, v.hair));
    }
  }
  if (p.tie === undefined) return;
  const knot = CX + p.out * 0.75 * Math.sin(t);
  for (let x = -3; x < 17; x++) if (Math.abs(x - knot) <= p.tie) put(x, rnd(p.y + p.high + 0.2), x < knot ? GOLD : GOLD_MID);
}

/** A soft headband over pulled-back hair. */
function band(v: HeadView, p: Part<'band'>): void {
  const w = v.style.widths[p.y]!;
  for (let x = -3; x < 17; x++) {
    const u = (x - CX) / w;
    if (Math.abs(u) <= 1 && Math.abs(wrap(Math.asin(u) - v.angle)) < p.reach) v.paint(x, p.y, u < 0.4 ? GOLD : GOLD_MID);
  }
}

/** Loose strands by the face and at the nape, one pixel each. */
function wisps(v: HeadView, p: Part<'wisps'>): void {
  for (const [f, out, y, tone] of p.strands) {
    if (Math.cos(f + v.angle) > -0.15) v.paint(rnd(CX + out * Math.sin(f + v.angle)), y, v.hair[TONES[tone]]);
  }
}

function drawPart(v: HeadView, p: HairPart): void {
  if (p.kind === 'ponytail') ponytail(v);
  else if (p.kind === 'badge') badge(v, p);
  else if (p.kind === 'ball') ball(v, p);
  else if (p.kind === 'band') band(v, p);
  else if (p.kind === 'wisps') wisps(v, p);
  else if (p.kind === 'drape') drape(v, p);
  else tail(v, p);
}

/** Bows and clips lie on the hair, under a cap; the rest goes over it. */
export function badges(v: HeadView): void {
  for (const p of v.style.parts ?? []) if (p.kind === 'badge') drawPart(v, p);
}
export function pieces(v: HeadView): void {
  for (const p of v.style.parts ?? []) if (p.kind !== 'badge') drawPart(v, p);
}

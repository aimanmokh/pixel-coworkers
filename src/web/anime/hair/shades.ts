import type { HeadView } from '../head-view';
import { glow, mix, noise, rnd, wrap } from '../pixels';
import { clothShade } from './cloth';
import { lockNoise, lockPoint, tip, type HairStyle, type LockPoint, type Shade } from './style';

/** The colour of each pixel of the hair: one function per way of shading it. */

/** Shine, base, shade, deep. */
export type HairColours = HeadView['hair'];

/** One visible hair pixel. */
export interface HairPoint extends LockPoint {
  readonly style: HairStyle;
  readonly x: number;
  readonly y: number;
  /** Across the head on screen, -1 to 1; the light comes from the left. */
  readonly u: number;
  /** Rows below the crown. */
  readonly depth: number;
  /** The lowest hair row here. */
  readonly edge: number;
  readonly colours: HairColours;
  /** The trim of a scarf, when it has one. */
  readonly trim: number | null;
}
type Shader = (p: HairPoint) => number;

/** The whorl or the parting at the back of the head, or null away from it. */
function backMark(p: HairPoint): number | null {
  const [a, , m, d] = p.colours;
  const z = wrap(p.f - Math.PI);
  if (p.style.whorl && Math.abs(z) < 0.62 && (p.depth === 1 || p.depth === 2)) {
    if (Math.abs(z) < 0.18 && p.depth === 1) return d;
    return z > 0 === (p.depth === 1) ? m : a;
  }
  return p.style.backParting && z >= 0 && z < 0.17 && p.depth > 1 ? (p.depth > 3 ? d : m) : null;
}

/** Pointed locks: a zig-zag shine ring, dark gaps between locks, darker toward each point unless combed back. */
function locks(p: HairPoint, at: LockPoint, combed: boolean): number {
  const mark = backMark(p);
  if (mark !== null) return mark;
  const [a, b, m, d] = p.colours;
  const { depth: t, u } = p;
  const g = at.across;
  const n = lockNoise(at, 3);
  const side = Math.abs(u);
  const ring = 2 + (side > 0.4 ? 1 : 0) + (side > 0.72 ? 1 : 0) + (at.lock % 2) * 0.5;
  const lit = u < 0.5 + n * 0.1;
  if (ring <= t && t < ring + 1 && lit && g > 0.15) return glow(a, 0.3);
  if (ring + 1 <= t && t < ring + 2 && lit && g > 0.2 && g < 0.8) return a;
  if (u > 0.62 + n * 0.22) return p.y < p.edge - 1 ? m : d;
  if (p.y >= p.edge - 1 && t > 4 && !combed) return m;
  if (g < 0.3 && t > 1) return t > 5 && n > 0.5 && !combed ? d : m;
  return g > 0.7 && u < 0.1 && t > 5 && n > 0.35 ? a : b;
}

/** Scattered light and dark dabs. */
function curls(p: HairPoint): number {
  const [a, b, m, d] = p.colours;
  const q = noise(rnd(p.f * 4.5), p.y);
  if (p.u > 0.7 || p.y >= p.edge - 0.5) return q > 0.35 ? m : d;
  if (p.depth >= 2 && p.depth <= 4 && q > 0.5 && p.u < 0.4) return a;
  if (q < 0.17) return m;
  return q > 0.9 && p.u < 0.4 ? a : b;
}

/** Strands that snake: the locks slide left and right down the length. */
const waves: Shader = (p) => locks(p, lockPoint(p.style, wrap(p.f + 0.2 * Math.sin(p.y * 1.05)), p.seed), false);

/** Combed flat, with an optional parting. */
function pulled(p: HairPoint): number {
  const { parting } = p.style;
  if (parting !== undefined && p.y > 3 && p.y < 8) {
    const past = wrap(p.f - parting);
    if (past >= 0 && past < 0.17) return p.colours[3];
  }
  const colour = locks(p, p, true);
  return colour === glow(p.colours[0], 0.3) && (p.y + p.lock) % 2 !== 0 ? p.colours[1] : colour;
}

/** A close crop: a smooth cap with a soft stipple instead of locks. */
function cropped(p: HairPoint): number {
  const [a, b, m] = p.colours;
  if (p.depth >= 1 && p.depth <= 2 && p.u > -0.75 && p.u < 0.35) return (p.x + p.depth) % 3 !== 0 ? a : b;
  if (p.u > 0.66 || (p.off < 0.9 && p.y >= 7)) return m;
  return (p.x + 2 * p.y) % 5 === 0 ? m : b;
}

const BEAD = 0xff3aa9e0;
/** Ropes: a dark gap between, little rungs across, a few beads. */
function ropes(p: HairPoint): number {
  const [a, b, m, d] = p.colours;
  if (p.depth < 2) return p.u < 0.5 ? b : m;
  if (p.across < 0.34) return d;
  if (p.y >= p.edge - 1 && p.y > 9 && p.lock % 3 === 0 && Math.abs(p.u) < 0.85) return BEAD;
  const rung = (p.y + p.lock) % 3;
  if (rung === 0) return m;
  if (p.u < 0.35 && rung === 1 && p.across < 0.8) return a;
  return p.u > 0.6 ? m : b;
}

/** A shaved head, with a highlight. */
function scalp(p: HairPoint): number {
  const [a, b, m] = p.colours;
  if ((p.x - 4) ** 2 / 4 + (p.y - 4) ** 2 / 2.4 < 1) return a;
  return p.u > 0.72 ? m : b;
}

const SHADERS: Readonly<Record<Shade, Shader>> = {
  lock: (p) => locks(p, p, false),
  wave: waves,
  curl: curls,
  pull: pulled,
  crop: cropped,
  locs: ropes,
  skin: scalp,
  cloth: clothShade,
  drape: clothShade,
  sport: clothShade,
};

/** How much skin shows through clipped hair here, or 0. */
function clipped(p: HairPoint): number {
  const { undercut, fade } = p.style;
  if (undercut && p.off > undercut.from && p.y > undercut.row + tip(p.across, undercut.tip)) return -Math.min(0.85, 0.5 + 0.12 * (p.y - 8));
  return fade && p.off > fade.from ? fade.rows[p.y] ?? 0 : 0;
}

/** The colour of one hair pixel, with clipped sides fading into the skin. */
export function hairColour(p: HairPoint, skin: number): number {
  const through = clipped(p);
  if (through === 0) return SHADERS[p.style.shade](p);
  const lit = through > 0 && p.u <= -0.5;
  return mix(p.colours[lit ? 1 : 2], skin, Math.abs(through));
}

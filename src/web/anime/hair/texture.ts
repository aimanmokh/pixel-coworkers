import { glow, wrap } from '../pixels';
import { lockNoise, type HairPoint } from './style';

/** Pointed locks: a zig-zag shine ring, dark gaps between locks, darker toward each point. */
export function lockTexture(p: HairPoint): number {
  const [a, b, m, d] = p.colours;
  const { across: g, depth: t, u } = p;
  const n = lockNoise(p, 3);
  const side = Math.abs(u);
  const ring = 2 + (side > 0.4 ? 1 : 0) + (side > 0.72 ? 1 : 0) + (p.lock % 2) * 0.5;
  const lit = u < 0.5 + n * 0.1;
  if (ring <= t && t < ring + 1 && lit && g > 0.15) return glow(a, 0.3);
  if (ring + 1 <= t && t < ring + 2 && lit && g > 0.2 && g < 0.8) return a;
  if (u > 0.62 + n * 0.22) return p.y < p.edge - 1 ? m : d;
  if (p.y >= p.edge - 1 && t > 4) return m;
  if (g < 0.3 && t > 1) return t > 5 && n > 0.5 ? d : m;
  return g > 0.7 && u < 0.1 && t > 5 && n > 0.35 ? a : b;
}

/** The whorl at the back of the crown, or null away from it. */
export function whorlTexture(p: HairPoint): number | null {
  const [a, , m, d] = p.colours;
  const z = wrap(p.f - Math.PI);
  if (Math.abs(z) >= 0.62 || (p.depth !== 1 && p.depth !== 2)) return null;
  if (Math.abs(z) < 0.18 && p.depth === 1) return d;
  return z > 0 === (p.depth === 1) ? m : a;
}

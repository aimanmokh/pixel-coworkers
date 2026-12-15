import type { HeadView } from '../head-view';
import { wrap } from '../pixels';
import type { HairPoint } from './shades';

/** Scarves: how the cloth is shaded, and how it frames a face seen from the side. */

/** A snug instant tudung: a panel seam over each ear and a flat hem. */
function sport(p: HairPoint): number {
  const [a, b, m] = p.colours;
  if (p.y >= 14) return p.trim ?? (p.u > -0.3 ? m : b);
  if ((Math.abs(p.off - 1.5) < 0.13 && p.y > 3) || (p.off > 2 && p.y === 11) || p.u > 0.66) return m;
  return (p.x - 4.2) ** 2 / 3 + (p.y - 4) ** 2 / 2.6 < 1 ? a : b;
}

/** Big soft folds sweeping to one shoulder. */
function drape(p: HairPoint): number {
  const [a, b, m] = p.colours;
  const { f, y } = p;
  if (y >= 8 && Math.abs(wrap(f - 0.9 - (y - 8) * 0.16)) < 0.15) return m;
  if (y >= 9 && Math.abs(wrap(f + 1.5 - (y - 8) * 0.2)) < 0.13) return m;
  if (p.off > 1.7 && y >= 7 && Math.abs(wrap(f - 2.7 + (y - 7) * 0.13)) < 0.14) return m;
  if (p.u > 0.64 + (y % 3 === 0 ? 0.08 : 0)) return m;
  return (p.x - 3.6) ** 2 / 4 + (y - 4.6) ** 2 / 3.6 < 1 ? a : b;
}

/** Soft folds from the crown to the shoulders, with a round highlight. */
function plain(p: HairPoint): number {
  const [a, b, m] = p.colours;
  const { f, off, y, u } = p;
  if (y >= 12 && Math.abs(wrap(f - 0.55 + (y - 12) * 0.2)) < 0.14) return m;
  if (y >= 12 && Math.abs(wrap(f + 0.3 + (y - 12) * 0.12)) < 0.12) return a;
  if (off > 1.2 && Math.abs(wrap(f - 1.9 + (y - 4) * 0.07)) < 0.12 && y > 4) return m;
  if (off > 1.75) {
    const past = Math.abs(wrap(f - Math.PI)) - (0.55 + 0.5 * Math.min(1, Math.max(0, y - 7) / 9));
    if (y >= 8 && past >= 0 && past < 0.2) return m;
    if (y >= 9 && y <= 14 && past >= 0.2 && past < 0.4 && u < 0.2) return a;
  }
  if (u > 0.62 + (y % 3 === 0 ? 0.08 : 0)) return m;
  return (p.x - 3.6) ** 2 / 3.2 + (y - 5) ** 2 / 5.5 < 1 ? a : b;
}

export function clothShade(p: HairPoint): number {
  if (p.off < 1.1 && p.y === 8) return p.trim ?? p.colours[2];
  if (p.off < 1.1 && p.y === 7) return p.colours[1];
  if (p.style.shade === 'sport') return sport(p);
  return p.style.shade === 'drape' ? drape(p) : plain(p);
}

/** From the side: the scarf over the brow and under the chin. */
export function scarfSide(v: HeadView): void {
  const { chin, shade } = v.style;
  if (!v.profile || !chin) return;
  const [, b, m] = v.hair;
  const trim = v.colours.trim;
  const [last, reach, hem] = chin;
  const brow = shade === 'sport' ? 11 : 12;
  for (let y = 5; y <= last; y++) {
    if (y >= 9 && y <= 13) continue;
    const to = y < 9 ? brow : y < last ? reach : hem;
    for (let x = 8; x <= to; x++) {
      const border = y === 8 || y === 14;
      v.strandFacing(x, y, border && trim !== null ? trim : border || x >= 12 || y > 15 ? m : b);
    }
  }
  for (let y = 9; y < 14; y++) {
    v.strandFacing(7, y, trim ?? m);
    v.strandFacing(6, y, b);
  }
}

import type { BodyView } from '../body-view';
import { CX, mod, rnd, wrap } from '../pixels';
import type { Layer, Motif } from './garments';
import type { Shade, Worn } from './worn';

/** Cloth going round the body: which columns a row covers, what shows on it, and its marks. */

/** A painted row: half width, and first and last column. */
export interface Span {
  readonly half: number;
  readonly from: number;
  readonly to: number;
}
export type Put = (x: number, y: number, colour: number) => void;

/** The columns of a round of cloth; an even number, so symmetrical, from the front and back. */
export function spanOf(middle: number, half: number, sin: number): Span {
  const wide = Math.abs(sin) < 0.35 ? 2 * rnd(half) : rnd(2 * half);
  const from = rnd(middle - wide / 2 + 0.01);
  return { half, from, to: from + wide - 1 };
}

export const inProfile = (sin: number): boolean => Math.abs(sin) > 0.8;

/** Which way round the body a column faces. In profile, the edges count as the very front and back. */
export function facingAt(b: BodyView, x: number, { half, from, to }: Span): number {
  if (inProfile(b.sin)) {
    if (x === (b.sin > 0 ? to : from)) return 0;
    if (x === (b.sin > 0 ? from : to)) return Math.PI;
  }
  return wrap(Math.asin(Math.max(-1, Math.min(1, (x - CX) / Math.max(half, 0.5)))) - b.angle);
}

/** The cloth's colour in a direction and row, or null where only bare areas would cover it. */
export function clothAt(w: Worn, f: number, y: number, shade: Shade, base: string | undefined): number | null {
  let colour = base === undefined ? null : w.ink(base)[shade];
  for (const l of w.layers) {
    if (l.kind !== 'area' || y < l.rows[0] || y > l.rows[1]) continue;
    if (Math.abs(wrap(f - (l.back ? Math.PI : 0))) <= l.half) colour = w.ink(l.ink)[shade];
  }
  return colour;
}

/** Four columns wide, 24 round the body; '.' is plain cloth. */
const MOTIFS: Readonly<Record<Motif, readonly string[]>> = {
  flower: ['.o..', 'oxo.', '.o..', '...o', 'o.ox', '...o'],
  sprig: ['x...', '....', '..o.', '....'],
  songket: ['....', 'x...', '..x.', '....'],
};

function paintMotif(b: BodyView, w: Worn, l: Extract<Layer, { kind: 'motif' }>, rows: ReadonlyMap<number, Span>, put: Put): void {
  const art = MOTIFS[l.motif];
  const turn = rnd((24 * b.angle) / (2 * Math.PI));
  for (const [y, { from, to }] of rows) {
    if (y < l.rows[0] || y > l.rows[1]) continue;
    for (let x = from; x <= to; x++) {
      const ch = art[y % art.length]![mod(x - turn, 4)]!;
      if (ch !== '.') put(x, y, w.ink(l.inks[ch]!)[1]);
    }
  }
}

/** What hangs on the chest is held above this row and swings from it down. */
const SWINGS_FROM = 18;

function paintMark(b: BodyView, w: Worn, l: Extract<Layer, { kind: 'mark' }>, rows: ReadonlyMap<number, Span>, put: Put): void {
  for (const at of l.at) {
    const f = l.back ? at + Math.PI : at;
    const front = Math.abs(wrap(f)) < 0.3;
    const back = Math.abs(wrap(f - Math.PI)) < 0.3;
    const edge = inProfile(b.sin) && (front || back);
    if (!edge && Math.cos(f + b.angle) <= 0.25) continue;
    for (const y of l.rows) {
      const row = rows.get(y);
      if (!row) continue;
      const x = edge ? (front === b.sin > 0 ? row.to : row.from) : rnd(CX + (row.half - 0.4) * Math.sin(f + b.angle));
      const swung = x + (l.hangs && y >= SWINGS_FROM ? b.dangle : 0);
      put(Math.max(row.from, Math.min(row.to, swung)), y, w.ink(l.ink)[1]);
    }
  }
}

/** Single pixels and motifs, kept inside the cloth of each row. */
export function paintMarks(b: BodyView, w: Worn, rows: ReadonlyMap<number, Span>, put: Put): void {
  for (const l of w.layers) {
    if (l.kind === 'motif') paintMotif(b, w, l, rows, put);
    else if (l.kind === 'mark') paintMark(b, w, l, rows, put);
  }
}

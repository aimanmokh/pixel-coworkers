import type { HeadView } from '../head-view';
import { INK } from '../palette';
import { ORIGIN } from '../pixels';
import { ANIME_H, ANIME_W } from '../types';
import { swayAt, type Loose } from './style';

/**
 * Swinging the loose ends of the hair: each row slides by its own whole number of columns, the
 * ends furthest. What was under the hair shows where it leaves, and it never covers the face.
 */

/** Rows of the eyes down to the chin: hair does not swing over skin here. */
const FACE_TOP = 10;
const FACE_BOTTOM = 14;

/** Whether a lock may land here: free space, other hair, the forehead and the neck. */
function mayCover(v: HeadView, y: number, i: number): boolean {
  if (v.loose[i] === 1 || v.front.data[i] === 0) return true;
  return (y < FACE_TOP || y > FACE_BOTTOM) && v.front.data[i] !== INK;
}

const painted = (data: Uint32Array, from: number, to: number): boolean => {
  for (let i = from; i < to; i++) if (data[i] !== 0) return true;
  return false;
};

/** One row after the swing. Beside the face, a hole between the hair and the skin is kept filled. */
function swingRow(v: HeadView, y: number, from: number, shift: number, out: Uint32Array): void {
  const start = (y + v.drop + ORIGIN) * ANIME_W;
  const source = (from + v.drop + ORIGIN) * ANIME_W;
  const { front, under, loose } = v;
  for (let x = 0; x < ANIME_W; x++) out[start + x] = loose[start + x] === 1 ? under.data[start + x]! : front.data[start + x]!;
  for (let x = 0; x < ANIME_W; x++) {
    const to = x + shift;
    if (loose[source + x] !== 1 || to < 0 || to >= ANIME_W) continue;
    if (mayCover(v, y, start + to)) out[start + to] = front.data[source + x]!;
  }
  if (y > FACE_BOTTOM) return;
  for (let i = start; i < start + ANIME_W; i++) {
    if (loose[i] === 1 && out[i] === 0 && painted(out, start, i) && painted(out, i + 1, start + ANIME_W)) out[i] = front.data[i]!;
  }
}

/** Drop bits of hair that came away: every pixel hangs from one above it or beside it. */
function dropLoose(v: HeadView, y: number, out: Uint32Array): void {
  const start = (y + v.drop + ORIGIN) * ANIME_W;
  const end = start + ANIME_W;
  const held = new Uint8Array(ANIME_W + 2);
  for (let i = start; i < end; i++) {
    const above = i - ANIME_W;
    const hangs = out[above] !== 0 || (i > start && out[above - 1] !== 0) || (i + 1 < end && out[above + 1] !== 0);
    held[i - start + 1] = out[i] !== 0 && hangs ? 1 : 0;
  }
  for (let x = 1; x <= ANIME_W; x++) if (out[start + x - 1] !== 0 && held[x - 1] === 1) held[x] = 1;
  for (let x = ANIME_W; x > 0; x--) if (out[start + x - 1] !== 0 && held[x + 1] === 1) held[x] = 1;
  for (let x = 1; x <= ANIME_W; x++) if (held[x] === 0) out[start + x - 1] = 0;
}

export function swingHair(v: HeadView): void {
  const ends: Loose | undefined = v.style.loose?.ends;
  const sway = v.style.scarf ? v.clothSway : v.hairSway;
  const lift = ends?.lifts ? v.hairLift : 0;
  if (!ends || (sway === 0 && lift === 0)) return;
  const bend = (ends.from + ends.to) / 2;
  const out = v.front.data.slice();
  const last = ANIME_H - 1 - ORIGIN - v.drop;
  for (let y = ends.from; y < Math.min(20, last); y++) {
    swingRow(v, y, y > bend ? y + lift : y, swayAt(ends, y, sway), out);
    dropLoose(v, y, out);
  }
  v.front.data.set(out);
}

import type { EyeSpot } from './face';
import type { HeadView } from './head-view';
import { INK, MOUTH, TEAR, TEAR_LOW, TONGUE, WHITE } from './palette';
import { CX, rgb, rnd } from './pixels';
import type { AnimeMood } from './types';

/** Expressions seen from the front or at an angle: brows, eyes, cheeks and mouth over the fringe. */

interface EyeArea {
  readonly v: HeadView;
  readonly cols: readonly number[];
  readonly side: 1 | -1;
  readonly inner: number;
  /** Two columns wide; a turned-away eye is one. */
  readonly two: boolean;
  /** Outer and inner column, and the one beyond the outer. */
  readonly out: number;
  readonly ins: number;
  readonly beyond: number;
  readonly light: number;
}

function areaOf(v: HeadView, { cols, side, inner }: EyeSpot, light: number): EyeArea {
  const first = cols[0]!;
  const last = cols[cols.length - 1]!;
  const out = side < 0 ? first : last;
  return { v, cols, side, inner, two: cols.length > 1, out, ins: side < 0 ? last : first, beyond: out + side, light };
}

const line = (e: EyeArea, y: number, colour: number): void => e.cols.forEach((q) => e.v.paint(q, y, colour));
/** Skin over the eye, with a lit lid on darker skin. */
const clear = (e: EyeArea): void => [10, 11, 12].forEach((y) => line(e, y, y === 10 ? e.v.colours.moods.lid ?? e.light : e.light));
const irisRow = (e: EyeArea, y: number): void => e.cols.forEach((q) => e.v.paint(q, y, q === e.inner ? e.v.colours.iris : WHITE));

/** A smiling arc. */
function arc(e: EyeArea): void {
  clear(e);
  line(e, 11, INK);
  if (!e.two) return;
  e.v.paint(e.beyond, 12, INK);
  if (e.v.look.sex === 'f') e.v.paint(e.beyond, 11, e.light);
}

function surprised(e: EyeArea): void {
  line(e, 9, INK);
  e.cols.forEach((q) => e.v.paint(q, 10, q === e.inner ? INK : WHITE));
  irisRow(e, 11);
  irisRow(e, 12);
  line(e, 7, e.v.colours.brow);
}

function excited(e: EyeArea): void {
  line(e, 9, INK);
  e.cols.forEach((q) => e.v.paint(q, 10, q === e.inner ? INK : WHITE));
  line(e, 11, WHITE);
  line(e, 12, e.v.colours.iris);
}

function thinking(e: EyeArea): void {
  const up = e.cols[e.cols.length - 1]!;
  e.cols.forEach((q) => e.v.paint(q, 11, q === up ? e.v.colours.iris : WHITE));
  line(e, 12, WHITE);
  if (e.side < 0) return;
  line(e, 8, e.v.colours.brow);
  line(e, 9, e.light);
}

/** Looking down and aside. */
function shy(e: EyeArea): void {
  line(e, 11, WHITE);
  e.cols.forEach((q) => e.v.paint(q, 12, q === e.cols[0] ? INK : WHITE));
}

function brows(e: EyeArea, mood: AnimeMood): void {
  if (!e.two) return;
  const { brow } = e.v.colours;
  if (mood === 'angry') {
    e.v.paint(e.out, 8, brow);
    e.v.paint(e.ins, 9, brow);
    e.v.paint(e.out, 9, brow);
    e.v.paint(e.ins, 10, INK);
  } else {
    // Clear of the lashes, or the two run together into a scowl.
    e.v.paint(e.ins, 7, brow);
    e.v.paint(e.out, 8, brow);
    if (e.v.look.sex === 'f') e.v.paint(e.beyond, 10, e.light);
  }
}

function asleep(e: EyeArea): void {
  clear(e);
  line(e, 12, INK);
  if (e.two) e.v.paint(e.beyond, 11, INK);
}

function sleepy(e: EyeArea): void {
  clear(e);
  line(e, 10, e.v.colours.moods.lid ?? e.v.colours.skin[1]);
  line(e, 11, INK);
  irisRow(e, 12);
}

const BLUSHING: ReadonlySet<AnimeMood> = new Set<AnimeMood>(['happy', 'laugh', 'love', 'excited', 'wink', 'shy']);

function eye(e: EyeArea, mood: AnimeMood): void {
  if (mood === 'happy' || mood === 'laugh' || mood === 'love' || (mood === 'wink' && e.side < 0)) arc(e);
  else if (mood === 'no') {
    clear(e);
    line(e, 11, INK);
  } else if (mood === 'huh' && e.side > 0) line(e, 8, e.v.colours.brow);
  else if (mood === 'sleep') asleep(e);
  else if (mood === 'sleepy') sleepy(e);
  else if (mood === 'surprised') surprised(e);
  else if (mood === 'excited') excited(e);
  else if (mood === 'angry' || mood === 'sad' || mood === 'worried') brows(e, mood);
  else if (mood === 'think') thinking(e);
  else if (mood === 'shy') shy(e);
  if (BLUSHING.has(mood) && e.two) {
    e.v.paint(e.out, 13, e.v.colours.blush);
    e.v.paint(e.beyond, 13, e.v.colours.blush);
  }
  if (mood !== 'sad' || !e.two || e.side > 0) return;
  e.v.paint(e.out, 13, TEAR);
  e.v.paint(e.out, 14, TEAR_LOW);
}

type MouthShape = 'smile' | 'small' | 'big' | 'o' | 'frown' | 'wave' | 'grit' | 'side' | 'yawn' | 'flat';
const MOUTHS: Readonly<Record<AnimeMood, MouthShape>> = {
  happy: 'smile', love: 'smile', wink: 'smile', shy: 'small', laugh: 'big', excited: 'big', surprised: 'o', sad: 'frown', worried: 'wave',
  angry: 'grit', think: 'side', sleepy: 'yawn', sleep: 'small', no: 'flat', yes: 'smile', huh: 'side',
};
/** Rows 13 and 14 over the four mouth columns: l lip, k dark, w teeth, g tooth shade, r tongue, . skin. */
const MOUTH_ART: Readonly<Record<MouthShape | 'half' | 'open', readonly [string, string]>> = {
  smile: ['l..l', '.ll.'],
  big: ['kwwk', '.rr.'],
  o: ['.kk.', '.kk.'],
  yawn: ['.kk.', '.rk.'],
  frown: ['.ll.', 'l..l'],
  wave: ['.l.l', 'l.l.'],
  grit: ['wgww', 'kkkk'],
  side: ['....', '..ll'],
  small: ['....', '.l..'],
  flat: ['....', 'llll'],
  half: ['....', '.kk.'],
  open: ['.kk.', '.rr.'],
};
/** A turned mouth loses its far corner to the middle, so the middle is painted last. */
const CORNERS_FIRST = [0, 3, 1, 2] as const;
const TOOTH = rgb('c9ccd6');

function mouth(v: HeadView, shape: MouthShape | 'half' | 'open', light: number): void {
  const x = CX + 3.6 * v.sin + 1.5 * v.sin;
  const p = rnd(x - 0.5);
  const q = rnd(x + 0.5);
  const turned = Math.abs(v.sin) > 0.55;
  const lo = turned && v.sin < 0 ? p : p - 1;
  const hi = turned && v.sin > 0 ? q : q + 1;
  for (let t = lo; t <= hi; t++) v.paint(t, 13, (t > 3 && t < 10) || Math.abs(v.sin) > 0.3 ? light : v.colours.skin[1]);
  for (let t = p; t <= q; t++) v.paint(t, 14, v.colours.skin[1]);
  const inks: Readonly<Record<string, number>> = { l: v.colours.moods.lip, k: MOUTH, w: WHITE, g: TOOTH, r: TONGUE };
  const cols = [lo, p, q, hi];
  MOUTH_ART[shape].forEach((row, j) => {
    for (const i of CORNERS_FIRST) if (row[i] !== '.') v.paint(cols[i]!, 13 + j, inks[row[i]!]!);
  });
}

export function moodFront(v: HeadView, mood: AnimeMood, spots: readonly EyeSpot[], light: number): void {
  for (const spot of spots) eye(areaOf(v, spot, light), mood);
  mouth(v, v.mouth === 'closed' ? MOUTHS[mood] : v.mouth, light);
}

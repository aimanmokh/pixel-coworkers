import type { HeadView } from './head-view';
import { INK, MOUTH, TEAR, TEAR_LOW, TONGUE, WHITE } from './palette';
import type { AnimeMood } from './types';

/** Expressions on a face seen from the side, painted over the fringe. Columns are for facing right. */

type Paint = HeadView['facing'];
/** The eye's three columns, nose side first, and the three mouth columns. */
const EYE = [10, 9, 8] as const;
const LIPS = [11, 10, 9] as const;

function closedEye(v: HeadView, light: number, rows: readonly [number, number, number]): void {
  const { lid } = v.colours.moods;
  for (const x of EYE) for (let y = 10; y < 13; y++) v.facing(x, y, y === 10 && lid !== null ? lid : light);
  EYE.forEach((x, i) => v.facing(x, rows[i]!, INK));
}

function wideEye(v: HeadView, light: number): void {
  const p: Paint = v.facing;
  for (const x of [10, 9]) {
    p(x, 9, INK);
    p(x, 10, WHITE);
    p(x, 7, v.colours.brow);
  }
  p(8, 10, light);
  p(10, 10, INK);
  p(10, 11, v.colours.iris);
}

function upwardEye(v: HeadView): void {
  const { brow, iris } = v.colours;
  v.facing(10, 11, WHITE);
  v.facing(10, 10, INK);
  v.facing(10, 12, WHITE);
  v.facing(9, 11, iris);
  v.facing(10, 8, brow);
  v.facing(9, 8, brow);
}

function eye(v: HeadView, mood: AnimeMood, light: number): void {
  const { brow, blush, iris } = v.colours;
  const p: Paint = v.facing;
  if (mood === 'happy' || mood === 'laugh' || mood === 'love') {
    closedEye(v, light, [12, 11, 12]);
    p(8, 13, blush);
    p(7, 13, blush);
  } else if (mood === 'sleepy') {
    closedEye(v, light, [11, 11, 11]);
    p(10, 12, iris);
    p(9, 12, WHITE);
  } else if (mood === 'sleep') closedEye(v, light, [12, 12, 11]);
  else if (mood === 'no') closedEye(v, light, [11, 11, 11]);
  else if (mood === 'surprised') wideEye(v, light);
  else if (mood === 'think') upwardEye(v);
  else if (mood === 'angry') {
    p(10, 10, INK);
    p(10, 9, brow);
    p(9, 8, brow);
    p(8, 8, brow);
    p(11, 10, INK);
  } else if (mood === 'shy') {
    for (const [x, y] of [[10, 11], [9, 11], [10, 12]] as const) p(x, y, WHITE);
    p(9, 12, INK);
    p(8, 13, blush);
    p(7, 13, blush);
  } else if (mood === 'sad' || mood === 'worried') {
    p(10, 8, brow);
    p(9, 9, brow);
    p(8, 9, brow);
  }
}

function mouth(v: HeadView, mood: AnimeMood, light: number): void {
  const { lip } = v.colours.moods;
  const p: Paint = v.facing;
  if (mood === 'happy' || mood === 'love' || mood === 'wink') {
    for (const x of LIPS) p(x, 13, lip);
    p(9, 12, light);
  } else if (mood === 'laugh' || mood === 'excited') {
    for (const x of LIPS) p(x, 13, MOUTH);
    p(11, 14, TONGUE);
    p(10, 14, TONGUE);
  } else if (mood === 'surprised') {
    p(11, 13, MOUTH);
    p(11, 14, MOUTH);
    p(10, 13, MOUTH);
  } else if (mood === 'sad' || mood === 'worried') {
    p(11, 13, lip);
    p(10, 14, lip);
  } else if (mood === 'angry') {
    p(11, 13, WHITE);
    p(10, 13, WHITE);
    p(11, 14, lip);
  } else if (mood === 'think' || mood === 'sleepy' || mood === 'sleep' || mood === 'shy') p(11, 13, lip);
}

function talking(v: HeadView): void {
  v.facing(11, 13, MOUTH);
  if (v.mouth !== 'open') return;
  v.facing(10, 13, MOUTH);
  v.facing(11, 14, TONGUE);
}

export function moodSide(v: HeadView, mood: AnimeMood, light: number): void {
  eye(v, mood, light);
  for (const x of LIPS) v.facing(x, 13, light);
  if (v.mouth === 'closed') mouth(v, mood, light);
  else talking(v);
  if (mood !== 'sad') return;
  v.facing(9, 13, TEAR);
  v.facing(9, 14, TEAR_LOW);
}

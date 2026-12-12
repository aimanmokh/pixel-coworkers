/**
 * The v2 head (28x26 box, outline included): a round anime-chibi skull, full cheeks, a slightly
 * pointed chin turned toward the facing side, the ear on the visible side. Built from a width
 * profile so it stays smooth, then cel-shaded in three skin tones (S light, s shade, ! deep).
 */
import { Grid, HEAD_H, HEAD_W, Mask, type View } from './kit';

const CX = 13.5;

/** Half width per row: a circle for the skull, straight cheeks, then the jaw tapering to the chin. */
export function headHalf(y: number): number {
  if (y < 10) return 13.6 * Math.sqrt(Math.max(0, 1 - ((10 - y) / 10.4) ** 2));
  if (y <= 16) return 13.6;
  return Math.max(1, 13.6 - (y - 16) * 1.42);
}

/** Chin shift toward the facing side (se: right). */
export const chinShift = (y: number, view: View): number => (view === 'se' && y > 15 ? (y - 15) * 0.22 : 0);

export function headMask(view: View): Mask {
  const m = new Mask(HEAD_W, HEAD_H);
  for (let y = 0; y < HEAD_H; y++) {
    const h = headHalf(y);
    const c = CX + chinShift(y, view);
    m.span(y, c - h, c + h - 1);
  }
  return m;
}

function shadeSkin(g: Grid, m: Mask, view: View): void {
  for (let y = 0; y < HEAD_H; y++) {
    const xs = [...Array(HEAD_W).keys()].filter((x) => m.has(x, y));
    if (!xs.length) continue;
    const right = xs[xs.length - 1]!;
    for (const x of xs) {
      const fromRight = right - x;
      let k = 'S';
      if (fromRight <= 2 || (y >= 18 && fromRight <= 5) || (view === 'ne' && y >= 20)) k = 's';
      if ((fromRight === 1 && y >= 12) || (y >= 22 && fromRight <= 2)) k = '!';
      g.set(x, y, k);
    }
  }
}

/** The bald head as a grid: skin, ear, then the ink outline on the mask edge. */
export function headGrid(view: View): Grid {
  const m = headMask(view);
  const g = new Grid(HEAD_W, HEAD_H);
  shadeSkin(g, m, view);
  // ear: se on the left cheek, ne on the right side of the back of the head
  const ear = view === 'se' ? [1, 2] : [24, 25];
  for (let y = 12; y <= 16; y++) for (const x of ear) g.set(x, y, y === 12 || y === 16 ? 's' : x === ear[0] ? 'S' : 's');
  for (let y = 0; y < HEAD_H; y++) for (let x = 0; x < HEAD_W; x++) if (m.isEdge(x, y)) g.set(x, y, 'O');
  return g;
}

/* ------------------------------------------------------------------ anime faces */

export type Face2 = 'neutral' | 'blink' | 'happy' | 'worried' | 'focused' | 'asleep' | 'talking';
export type Px = readonly [x: number, y: number, key: string];

/**
 * A 5x7 anime eye at (x, 12): a thick dark top lid with a flick at the outer corner, the iris
 * dark (`#`) at the top fading to light (`@`), a 2x2 highlight top-left, a pupil, a small second
 * highlight and a lower glint.
 */
const EYE: readonly string[] = ['OOOOO', '#WW##', '#WOO#', '##OOW', '@#OO@', '@@@g@', '.@@@.'];

function eye(x: number, outer: number): Px[] {
  const px: Px[] = [[outer, 12, 'O'], [outer, 11, 'O']];
  EYE.forEach((row, j) => [...row].forEach((k, i) => k !== '.' && px.push([x + i, 12 + j, k])));
  return px;
}

const EYES: readonly Px[] = [...eye(7, 6), ...eye(17, 22)];
const NOSE: readonly Px[] = [[18, 19, 's']];
const BLUSH: readonly Px[] = [[5, 19, 'u'], [6, 19, 'u'], [7, 19, 'u'], [6, 20, 'u'], [23, 19, 'u'], [24, 19, 'u'], [24, 20, 'u']];
const MOUTH: readonly Px[] = [[16, 21, 'O'], [17, 21, 'O']];
const OPEN: readonly Px[] = [[15, 21, 'O'], [16, 21, 'O'], [17, 21, 'O'], [18, 21, 'O'], [15, 22, 'O'], [16, 22, 'w'], [17, 22, 'w'], [18, 22, 'O'], [16, 23, 'O'], [17, 23, 'O']];
const lid = (x: number, outer: number, y = 16): Px[] => [[outer, y - 1, 'O'], ...[0, 1, 2, 3, 4].map((i): Px => [x + i, y, 'O']), [x + 1, y + 1, 'o'], [x + 3, y + 1, 'o']];
const arc = (x: number): Px[] => [[x, 16, 'O'], [x + 1, 15, 'O'], [x + 2, 14, 'O'], [x + 3, 14, 'O'], [x + 4, 15, 'O'], [x + 5, 16, 'O']];
const dream = (x: number): Px[] => [[x, 15, 'O'], [x + 1, 16, 'O'], [x + 2, 16, 'O'], [x + 3, 16, 'O'], [x + 4, 15, 'O']];
const brows = (l: readonly Px[], r: readonly Px[]): Px[] => [...l, ...r];

export const FACES2: Readonly<Record<Face2, readonly (readonly Px[])[]>> = {
  neutral: [[...EYES, ...NOSE, ...BLUSH, ...MOUTH]],
  blink: [[...lid(7, 6), ...lid(17, 22), ...NOSE, ...BLUSH, ...MOUTH]],
  happy: [[...arc(6), ...arc(16), ...NOSE, ...BLUSH, ...OPEN]],
  worried: [[
    ...EYES,
    ...brows([[7, 10, 'O'], [8, 10, 'O'], [9, 9, 'O'], [10, 9, 'O']], [[17, 9, 'O'], [18, 9, 'O'], [19, 10, 'O'], [20, 10, 'O']]),
    ...NOSE, [15, 22, 'O'], [16, 21, 'O'], [17, 21, 'O'], [18, 22, 'O'],
    // sweat drop outside the head (shows from behind too)
    [28, 4, 'D'], [28, 5, 'D'], [27, 6, 'E'], [28, 6, 'D'], [29, 6, 'E'], [27, 7, 'E'], [28, 7, 'E'], [29, 7, 'E'], [28, 8, 'E'],
  ]],
  focused: [[
    ...brows([[6, 10, 'O'], [7, 10, 'O'], [8, 10, 'O'], [9, 10, 'O'], [10, 11, 'O']], [[17, 11, 'O'], [18, 10, 'O'], [19, 10, 'O'], [20, 10, 'O'], [21, 10, 'O']]),
    ...[7, 17].flatMap((x): Px[] => EYE.slice(2).flatMap((row, j) => [...(j === 0 ? 'OOOOO' : row)].map((k, i): Px => [x + i, 14 + j, k])).filter(([, , k]) => k !== '.')),
    ...NOSE, ...BLUSH, [16, 21, 'O'], [17, 21, 'O'], [18, 21, 'O'],
  ]],
  asleep: [[...dream(7), ...dream(17), ...NOSE, ...BLUSH, [17, 21, 'o'], [27, 0, 'D'], [28, 0, 'D'], [29, 0, 'D'], [28, 1, 'D'], [27, 2, 'D'], [28, 2, 'D'], [29, 2, 'D']]],
  talking: [
    [...EYES, ...NOSE, ...BLUSH, ...MOUTH],
    [...EYES, ...NOSE, ...BLUSH, ...OPEN],
  ],
};

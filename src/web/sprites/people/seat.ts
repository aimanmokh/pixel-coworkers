import { at, forBuild, type Build, type Rows, type Stamp, type View } from './kit';

/**
 * Seated lower body (hips, lap, shins, shoes, shadow): rows 32-39 of the frame, drawn for the
 * average build and widened / narrowed by column operations for the other builds. The torso above
 * (chest(), neck at (12, 23)) sits on it. Rows 32 and 33 are equal (stretch-row rule).
 * se: thighs come toward the viewer and to the right, shins drop to the floor, toes right.
 * ne: we see the seat from behind; thighs run away to the upper right, the shins show at the right.
 */
const SEAT: Record<View, Rows> = {
  se: [
    '.......OPPPPPPPPPpO.....',
    '.......OPPPPPPPPPpO.....',
    '........OOOOOOPPPPPpO...',
    '.............OPPpPPpO...',
    '.............OPPpPPpO...',
    '............OBBBOBBBBO..',
    '.............OOOOOOOOO..',
    '........***********.....',
  ],
  ne: [
    '.......OPPPPPPPpOPPO....',
    '.......OPPPPPPPpOPPO....',
    '........OOOOOOOOOPpO....',
    '...............OPPpOO...',
    '...............OPPpPpO..',
    '..............OBBBBBBO..',
    '..............OOOOOOOO..',
    '.......**********.......',
  ],
};

const COLS = { se: { del: 12, left: 9, right: 15 }, ne: { del: 11, left: 9, right: 17 } } as const;

export function seat(build: Build, view: View, dy = 0): Stamp {
  return at(forBuild(SEAT[view], build, COLS[view]), 0, 32 + dy);
}

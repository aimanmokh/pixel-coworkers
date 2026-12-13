import { describe, expect, it } from 'vitest';
import { bossChairShift, chairDepth, chairPose } from '../src/web/iso-furniture';

/** Someone sitting on the chair at tile (x, y) is drawn at the tile's centre: depth x + y + 1. */
const sitter = (x: number, y: number): number => x + 0.5 + y + 0.5;

describe('chairs and the people on them', () => {
  it('draws a chair seen from behind over its sitter, so the backrest hides their back', () => {
    expect(chairDepth(33, 22, true)).toBeGreaterThan(sitter(33, 22));
  });

  it('draws a chair seen from the front under its sitter', () => {
    expect(chairDepth(33, 19, false)).toBeLessThan(sitter(33, 19));
  });

  it('still draws a back-view chair before anyone a tile further forward', () => {
    expect(chairDepth(33, 22, true)).toBeLessThan(sitter(33, 23));
  });
});

describe('which way a chair is drawn', () => {
  it('turns a chair to face its table on every side, mirroring the back and front views for the ends', () => {
    expect(chairPose('up')).toEqual({ frame: 0, flip: false, back: true });
    expect(chairPose('down')).toEqual({ frame: 1, flip: false, back: false });
    expect(chairPose('left')).toEqual({ frame: 0, flip: true, back: true });
    expect(chairPose('right')).toEqual({ frame: 1, flip: true, back: false });
  });
});

describe('the boss chair while the boss is out walking', () => {
  it('stays pushed back from the desk, so the empty chair reads as left on purpose', () => {
    expect(bossChairShift(false)).toBe(0);
    expect(bossChairShift(true)).toBeLessThan(-0.2);
    expect(bossChairShift(true)).toBeGreaterThan(-0.5);
  });
});

import { describe, expect, it } from 'vitest';
import { chairDepth } from '../src/web/iso-furniture';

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

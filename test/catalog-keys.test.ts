import { describe, expect, it } from 'vitest';
import { gridMove } from '../src/web/editor-ui/catalog-keys';

describe('catalog grid keys (QA-26)', () => {
  // 7 cards in rows of 3: 0 1 2 / 3 4 5 / 6
  const move = (at: number, key: string): number | 'search' | null => gridMove(at, 7, 3, key);

  it('ArrowUp from the first row goes back to the search box instead of wrapping', () => {
    for (const at of [0, 1, 2]) expect(move(at, 'ArrowUp')).toBe('search');
  });

  it('ArrowUp and ArrowDown move a whole row; ArrowDown on the last row stays put', () => {
    expect(move(4, 'ArrowUp')).toBe(1);
    expect(move(1, 'ArrowDown')).toBe(4);
    expect(move(4, 'ArrowDown')).toBe(6);
    expect(move(6, 'ArrowDown')).toBe(6);
  });

  it('ArrowLeft and ArrowRight step along without wrapping; Home and End jump', () => {
    expect(move(0, 'ArrowLeft')).toBe(0);
    expect(move(6, 'ArrowRight')).toBe(6);
    expect(move(2, 'ArrowRight')).toBe(3);
    expect(move(3, 'Home')).toBe(0);
    expect(move(3, 'End')).toBe(6);
    expect(move(3, 'x')).toBeNull();
  });
});

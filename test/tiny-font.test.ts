import { describe, expect, it } from 'vitest';
import { shearAlongX, tinyKnows, tinyPixels, tinySign, tinySignWidth, tinyStepped, tinyWidth, TINY_H } from '../src/web/tiny-font';

describe('tiny font', () => {
  it('measures four pixels a character less the last gap', () => {
    expect(tinyWidth('')).toBe(0);
    expect(tinyWidth('MAIL')).toBe(15);
  });

  it('draws every digit and capital inside a 3x5 cell', () => {
    for (const ch of '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
      const px = tinyPixels(ch);
      expect(px.length, ch).toBeGreaterThan(3);
      expect(px.every(([x, y]) => x >= 0 && x < 3 && y >= 0 && y < TINY_H), ch).toBe(true);
    }
  });

  it('upper-cases and leaves unknown characters as gaps', () => {
    expect(tinyPixels('a')).toEqual(tinyPixels('A'));
    expect(tinyPixels('~')).toEqual([]);
    expect(tinyKnows(' ')).toBe(true);
    expect(tinyKnows('~')).toBe(false);
  });

  it('places the second character one advance along', () => {
    const one = tinyPixels('1');
    const two = tinyPixels('11');
    expect(two).toHaveLength(one.length * 2);
    expect(two.slice(one.length)).toEqual(one.map(([x, y]) => [x + 4, y]));
  });

  it('shears text down half a pixel per column to lie on a +y face', () => {
    expect(shearAlongX([[0, 0], [1, 0], [2, 0], [3, 1]])).toEqual([[0, 0], [1, 0], [2, 1], [3, 2]]);
  });
});

describe('stepped text', () => {
  it('keeps each glyph square and steps it by half its start column', () => {
    const flat = tinyPixels('MA');
    const down = tinyStepped('MA', 1);
    const up = tinyStepped('MA', -1);
    flat.forEach(([x, y], i) => {
      const step = x >= 4 ? 2 : 0;
      expect(down[i]).toEqual([x, y + step]);
      expect(up[i]).toEqual([x, y - step]);
    });
  });
});

describe('sign lettering (round 2: the mail plate read "41L")', () => {
  const columns = (pts: readonly (readonly [number, number])[]): Set<number> => new Set(pts.map(([x]) => x));

  it('sets M five pixels wide, so it cannot read as a 4', () => {
    const m = tinySign('M', 1);
    expect(Math.max(...m.map(([x]) => x))).toBe(4);
    expect(m).toContainEqual([2, 2]);
  });

  it('keeps two clear columns between letters', () => {
    const cols = columns(tinySign('MAIL', 1));
    expect([5, 6, 10, 11, 15, 16].every((x) => !cols.has(x))).toBe(true);
    expect(tinySignWidth('MAIL')).toBe(20);
  });

  it('steps each letter whole along the face', () => {
    const up = tinySign('MAIL', -1);
    const a = up.filter(([x]) => x >= 7 && x <= 9);
    expect(Math.min(...a.map(([, y]) => y))).toBe(-3);
  });
});

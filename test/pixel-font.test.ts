import { describe, expect, it } from 'vitest';
import { ADVANCE, fitText, glyph, GLYPH_H, GLYPH_W, textPixels, textWidth } from '../src/web/pixel-font';

describe('pixel font', () => {
  it('has every capital and digit inside a 5x7 cell', () => {
    for (const ch of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789') {
      const px = glyph(ch);
      expect(px.length).toBeGreaterThan(5);
      for (const [x, y] of px) {
        expect(x).toBeLessThan(GLYPH_W);
        expect(y).toBeLessThan(GLYPH_H);
      }
    }
  });

  it('draws lower case as capitals, and every glyph is distinct', () => {
    expect(glyph('a')).toEqual(glyph('A'));
    const shapes = new Set([...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'].map((c) => JSON.stringify(glyph(c))));
    expect(shapes.size).toBe(36);
  });

  it('measures text in font pixels with a 1 px gap', () => {
    expect(textWidth('')).toBe(0);
    expect(textWidth('AB')).toBe(ADVANCE * 2 - 1);
    expect(fitText('Danial', 4)).toBe('Dan…');
    expect(fitText('Ali', 4)).toBe('Ali');
  });

  it('scales pixels by the screen pixel size', () => {
    const one = textPixels('I', 0, 0, 1);
    const two = textPixels('I', 10, 20, 2);
    expect(two).toEqual(one.map(([x, y]) => [10 + x * 2, 20 + y * 2]));
  });
});

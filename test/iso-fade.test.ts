import { describe, expect, it } from 'vitest';
import { behind, EASE_MS, FadeEase, hides, TALL_PX } from '../src/web/iso-fade';

/** A 3x1 piece at x 18..21, y 23..24, 34 px tall, in Engineering. */
const BOX = [18, 23, 21, 24] as const;
const H = 34;
const ROOM = 'Engineering';
const at = (x: number, y: number, room: string | null = ROOM) => ({ x, y, room });

describe('a piece hides someone only on a real overlap from strictly behind', () => {
  it('hides someone right behind it', () => {
    expect(hides(BOX, H, ROOM, at(19.5, 22.5))).toBe(true);
  });

  it('never hides people in front of it or on its +x end', () => {
    expect(hides(BOX, H, ROOM, at(19.5, 25.5))).toBe(false);
    for (const x of [18.5, 19.5, 20.5]) expect(hides(BOX, H, ROOM, at(x, 24.5))).toBe(false);
    expect(hides(BOX, H, ROOM, at(21.5, 23.5))).toBe(false);
  });

  it('ignores people standing beside it whose body it only grazes (ENG-01)', () => {
    // Off the -x end and level with it: a sliver of the shoulder at most.
    expect(hides(BOX, H, ROOM, at(17.3, 23.9))).toBe(false);
    expect(hides(BOX, H, ROOM, at(14.5, 22.5))).toBe(false);
  });

  it('ignores people far enough behind to show over its top', () => {
    expect(hides(BOX, H, ROOM, at(16.5, 17.5))).toBe(false);
  });

  it('ignores people in another room', () => {
    expect(hides(BOX, H, ROOM, at(19.5, 22.5, 'Library'))).toBe(false);
  });

  it('lets a wall (no room) hide anyone behind it', () => {
    expect(hides([18, 22.9, 21, 23.1], 26 + 3, null, at(19.5, 22.3, 'Library'))).toBe(true);
  });

  it('never counts short pieces', () => {
    expect(hides(BOX, TALL_PX - 1, ROOM, at(19.5, 22.5))).toBe(false);
  });

  it('knows behind from beside and in front', () => {
    expect(behind(BOX, at(19.5, 22.5))).toBe(true);
    expect(behind(BOX, at(17.5, 23.5))).toBe(true);
    expect(behind(BOX, at(19.5, 23.5))).toBe(false);
    expect(behind(BOX, at(21.5, 22.5))).toBe(false);
  });
});

describe('the show-through eases in and out', () => {
  it('rises to full over EASE_MS and falls back the same way', () => {
    const ease = new FadeEase();
    expect(ease.step('k', true, 0)).toBe(0);
    expect(ease.step('k', true, EASE_MS / 2)).toBeCloseTo(0.5);
    expect(ease.step('k', true, EASE_MS * 2)).toBe(1);
    expect(ease.step('k', false, EASE_MS * 2 + EASE_MS / 4)).toBeCloseTo(0.75);
    expect(ease.step('k', false, EASE_MS * 4)).toBe(0);
  });

  it('keeps pairs apart', () => {
    const ease = new FadeEase();
    ease.step('a', true, 0);
    expect(ease.step('a', true, EASE_MS)).toBe(1);
    expect(ease.step('b', true, EASE_MS)).toBe(0);
  });
});

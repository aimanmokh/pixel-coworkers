import { describe, expect, it } from 'vitest';
import { FADE_ALPHA, FADE_WAITING_ALPHA, fadeAlpha, TALL_PX } from '../src/web/iso-fade';

/** A 3x1 wall-like piece at x 18..21, y 23..24. */
const BOX = [18, 23, 21, 24] as const;
const H = 34;

describe('tall pieces fade over the people they hide', () => {
  it('stays solid with nobody about', () => {
    expect(fadeAlpha(BOX, H, [])).toBe(1);
  });

  it('fades when someone stands right behind it', () => {
    expect(fadeAlpha(BOX, H, [{ x: 19.5, y: 22.5, waiting: false }])).toBe(FADE_ALPHA);
  });

  it('fades further when the hidden person needs you', () => {
    expect(fadeAlpha(BOX, H, [{ x: 19.5, y: 22.5, waiting: true }])).toBe(FADE_WAITING_ALPHA);
  });

  it('stays solid for people in front of it', () => {
    expect(fadeAlpha(BOX, H, [{ x: 19.5, y: 25.5, waiting: true }])).toBe(1);
  });

  it('stays solid for people standing in front of any part of a long piece', () => {
    for (const x of [18.5, 19.5, 20.5]) expect(fadeAlpha(BOX, H, [{ x, y: 24.5, waiting: false }])).toBe(1);
  });

  it('stays solid for people in front of its +x end', () => {
    expect(fadeAlpha(BOX, H, [{ x: 21.5, y: 23.5, waiting: false }])).toBe(1);
  });

  it('stays solid for people off to the side on screen', () => {
    expect(fadeAlpha(BOX, H, [{ x: 14.5, y: 22.5, waiting: false }])).toBe(1);
  });

  it('stays solid for people far enough behind to show over its top', () => {
    expect(fadeAlpha(BOX, H, [{ x: 16.5, y: 17.5, waiting: false }])).toBe(1);
  });

  it('never fades short pieces', () => {
    expect(fadeAlpha(BOX, TALL_PX - 1, [{ x: 19.5, y: 22.5, waiting: true }])).toBe(1);
  });
});

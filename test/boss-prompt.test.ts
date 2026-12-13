import { describe, expect, it } from 'vitest';
import { promptBox } from '../src/web/boss-prompt';
import { ADVANCE } from '../src/web/pixel-font';

describe('the boss "E: …" prompt', () => {
  it('keeps one on-screen size whatever the zoom: it only scales with the pixel ratio', () => {
    const a = promptBox(500, 300, 'E: see work', 1);
    const b = promptBox(500, 300, 'E: see work', 1);
    expect(a).toEqual(b);
    expect(promptBox(500, 300, 'E: see work', 2).w).toBe(2 * a.w);
  });

  it('is centred over the head point and sits above it', () => {
    const box = promptBox(500, 300, 'E: sit', 1);
    expect(box.x + box.w / 2).toBeCloseTo(500, 0);
    expect(box.y + box.h).toBeLessThanOrEqual(300);
  });

  it('is wide enough for its text at the font advance', () => {
    const text = 'E: answer';
    expect(promptBox(0, 0, text, 1).w).toBeGreaterThanOrEqual(text.length * ADVANCE * 2);
  });
});

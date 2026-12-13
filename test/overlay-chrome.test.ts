import { describe, expect, it } from 'vitest';
import { STAGE_CONTROLS } from '../src/web/overlay-chrome';
import { layoutBubbles } from '../src/web/bubble-layout';

const overlap = (a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }): boolean =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

describe('the boss talk box is an obstacle for bubbles (1.0.1)', () => {
  it('is one of the page controls the bubbles keep clear of while it is open', () => {
    expect(STAGE_CONTROLS).toContain('.talk-box:not([hidden])');
  });

  it('moves a nearby agent\'s bubble out from under the open box', () => {
    const talkBox = { x: 300, y: 160, w: 320, h: 110 };
    const neighbour = { id: 'n', anchorX: 470, anchorY: 300, w: 140, h: 30, priority: 3, required: false };
    const { placed } = layoutBubbles([neighbour], { width: 1200, height: 800, margin: 4 }, { cap: 3, gap: 4, tail: 8, obstacles: [talkBox], wide: true });
    expect(placed).toHaveLength(1);
    expect(overlap(placed[0]!, talkBox)).toBe(false);
  });
});

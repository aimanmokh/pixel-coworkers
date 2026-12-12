import { describe, expect, it } from 'vitest';
import { layoutBubbles, type BubbleRequest } from '../src/web/bubble-layout';

const VIEW = { width: 800, height: 600, margin: 4 };
const req = (id: string, ax: number, ay: number, priority = 3, required = false, w = 120, h = 40): BubbleRequest => ({ id, anchorX: ax, anchorY: ay, w, h, priority, required });
const overlap = (a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }): boolean =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

describe('bubble layout', () => {
  it('puts a lone bubble centred over the head, with room for the tail', () => {
    const { placed } = layoutBubbles([req('a', 400, 300)], VIEW, { cap: 3, gap: 4, tail: 8 });
    expect(placed).toHaveLength(1);
    expect(placed[0]).toMatchObject({ id: 'a', x: 340, y: 300 - 8 - 40, lifted: false });
  });

  it('never lets a bubble leave the view (no clipping)', () => {
    const { placed } = layoutBubbles([req('l', 10, 300), req('r', 795, 300), req('t', 400, 20)], VIEW, { cap: 3, gap: 4, tail: 8 });
    for (const p of placed) {
      expect(p.x).toBeGreaterThanOrEqual(4);
      expect(p.x + p.w).toBeLessThanOrEqual(796);
      expect(p.y).toBeGreaterThanOrEqual(4);
      expect(p.y + p.h).toBeLessThanOrEqual(596);
    }
  });

  it('never overlaps two bubbles, even for people standing together', () => {
    const many = [req('a', 400, 300, 1), req('b', 404, 302, 2), req('c', 396, 298, 3, true)];
    const { placed } = layoutBubbles(many, VIEW, { cap: 3, gap: 4, tail: 8 });
    expect(placed).toHaveLength(3);
    for (let i = 0; i < placed.length; i++) for (let j = i + 1; j < placed.length; j++) expect(overlap(placed[i]!, placed[j]!)).toBe(false);
    expect(placed.some((p) => p.lifted)).toBe(true);
  });

  it('shows at most `cap` ordinary bubbles, in priority order, and counts the rest', () => {
    const five = [5, 4, 3, 2, 1].map((p, i) => req(`b${i}`, 100 + i * 140, 300, p));
    const { placed, collapsed } = layoutBubbles(five, VIEW, { cap: 3, gap: 4, tail: 8 });
    expect(placed.map((p) => p.id)).toEqual(['b4', 'b3', 'b2']);
    expect(collapsed).toEqual(['b1', 'b0']);
  });

  it('always shows required bubbles ("needs you"), even past the cap', () => {
    const list = [req('x', 100, 300, 3), req('y', 300, 300, 3), req('z', 500, 300, 3), req('ask', 700, 300, 0, true)];
    const { placed, collapsed } = layoutBubbles(list, VIEW, { cap: 2, gap: 4, tail: 8 });
    expect(placed.map((p) => p.id)).toContain('ask');
    expect(placed).toHaveLength(3);
    expect(collapsed).toEqual(['z']);
  });

  it('keeps clear of boxes already on screen (tags, beacons)', () => {
    const block = { x: 300, y: 200, w: 200, h: 100 };
    const { placed } = layoutBubbles([req('a', 400, 300)], VIEW, { cap: 3, gap: 4, tail: 8, obstacles: [block] });
    expect(overlap(placed[0]!, block)).toBe(false);
  });

  it('drops an optional bubble that finds no room rather than overlapping', () => {
    const wall = { x: 0, y: 0, w: 800, h: 600 };
    const { placed, collapsed } = layoutBubbles([req('a', 400, 300)], VIEW, { cap: 3, gap: 4, tail: 8, obstacles: [wall] });
    expect(placed).toHaveLength(0);
    expect(collapsed).toEqual(['a']);
  });

  it("prefers a spot that leaves other people's heads uncovered, but uses one over a head rather than none (UI-26)", () => {
    const headAbove = { x: 380, y: 240, w: 40, h: 20 };
    const { placed } = layoutBubbles([req('a', 400, 300)], VIEW, { cap: 3, gap: 4, tail: 8, soft: [headAbove] });
    expect(overlap(placed[0]!, headAbove)).toBe(false);
    const everywhere = { x: 0, y: 0, w: 800, h: 600 };
    const forced = layoutBubbles([req('b', 400, 300)], VIEW, { cap: 3, gap: 4, tail: 8, soft: [everywhere] });
    expect(forced.placed).toHaveLength(1);
  });

  it('shows one ordinary bubble per room, so a boardroom of helpers does not bury its table in cards (BRD-10)', () => {
    const room = (id: string, x: number, group: string): BubbleRequest => ({ ...req(id, x, 300), group });
    const list = [room('a', 100, 'board'), room('b', 300, 'board'), room('c', 500, 'board'), room('d', 700, 'lobby')];
    const { placed, collapsed } = layoutBubbles(list, VIEW, { cap: 3, gap: 4, tail: 8, perGroup: 1 });
    expect(placed.map((p) => p.id).sort()).toEqual(['a', 'd']);
    expect(collapsed.sort()).toEqual(['b', 'c']);
  });

  it('never caps a required bubble by room', () => {
    const list = [{ ...req('a', 100, 300), group: 'g' }, { ...req('ask', 400, 300, 0, true), group: 'g' }];
    const { placed } = layoutBubbles(list, VIEW, { cap: 3, gap: 4, tail: 8, perGroup: 1 });
    expect(placed.map((p) => p.id).sort()).toEqual(['a', 'ask']);
  });
});

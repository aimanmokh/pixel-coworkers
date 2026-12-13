import { describe, expect, it } from 'vitest';
import { layoutTags, type TagSpec } from '../src/web/scene-tags';

const tag = (name: string, x: number, y: number, highlight = false): TagSpec => ({ x, y, name, colour: '#f00', status: '#0f0', highlight, context: null });
const VIEW = { width: 800, height: 600, margin: 4 };

describe('name tag layout', () => {
  it('spells out names when zoomed in, and never overlaps two tags', () => {
    const out = layoutTags([tag('Adam', 400, 300), tag('Haris', 405, 302)], 'name', 1, [], VIEW);
    expect(out).toHaveLength(2);
    const [a, b] = out.map((t) => t.box);
    expect(a!.y + a!.h <= b!.y || b!.y + b!.h <= a!.y || a!.x + a!.w <= b!.x || b!.x + b!.w <= a!.x).toBe(true);
  });

  it('leaves out a tag that would be cut by the edge of the view (UI-05)', () => {
    expect(layoutTags([tag('Haris', 400, 1)], 'name', 1, [], VIEW)).toHaveLength(0);
    expect(layoutTags([tag('Haris', 400, 598)], 'name', 1, [], VIEW)).toHaveLength(0);
    expect(layoutTags([tag('Haris', 2, 300)], 'name', 1, [], VIEW)).toHaveLength(0);
  });

  it('falls back to a chip, then to nothing, when names find no room', () => {
    const wall = { x: 0, y: 0, w: 800, h: 600 };
    expect(layoutTags([tag('Adam', 400, 300)], 'name', 1, [wall], VIEW)).toHaveLength(0);
  });
});

describe('name tags keep off furniture (PPL-10)', () => {
  const at = (over: Partial<TagSpec>): TagSpec => ({ ...tag('Adam', 400, 300), headY: 260, ...over });

  it('sits under the feet when the floor there is clear', () => {
    const [t] = layoutTags([at({ covered: false })], 'name', 1, [], VIEW);
    expect(t!.box.y).toBe(300);
    expect(t!.leader).toBeNull();
  });

  it('goes above the head when the spot under the feet is covered', () => {
    const [t] = layoutTags([at({ covered: true })], 'name', 1, [], VIEW);
    expect(t!.box.y + t!.box.h).toBeLessThanOrEqual(260);
    expect(t!.box.y + t!.box.h).toBeGreaterThanOrEqual(255);
  });

  it('uses the chip above the head too when zoomed out', () => {
    const [t] = layoutTags([at({ covered: true })], 'dot', 1, [], VIEW);
    expect(t!.kind).toBe('chip');
    expect(t!.box.y + t!.box.h).toBeLessThanOrEqual(260);
  });

  it('draws a 1 px leader when pushed more than 16 px from the person', () => {
    const block = { x: 300, y: 230, w: 200, h: 92 };
    const [t] = layoutTags([at({ covered: true })], 'name', 1, [block], VIEW);
    expect(t!.box.y).toBeGreaterThan(316);
    expect(t!.leader).not.toBeNull();
    const [x0, y0, x1, y1] = t!.leader!;
    expect(x0).toBe(x1);
    expect(Math.min(y0, y1)).toBe(300);
    expect(Math.max(y0, y1)).toBe(t!.box.y);
  });

  it('never strays far from its person', () => {
    const block = { x: 360, y: 200, w: 80, h: 140 };
    for (const covered of [true, false]) {
      for (const p of layoutTags([at({ covered })], 'name', 1, [block], VIEW)) {
        const dist = Math.min(Math.abs(p.box.y - 300), Math.abs(260 - (p.box.y + p.box.h)));
        expect(dist).toBeLessThanOrEqual(40);
      }
    }
  });
});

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

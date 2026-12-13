import { describe, expect, it } from 'vitest';
import type { Timers } from '../src/core/editor/live-check';
import type { LayoutDoc, Tile } from '../src/core/layout-doc';
import { docPlan } from '../src/core/layout-doc/world';
import { BLANK } from '../src/core/templates/blank';
import type { ToolPointer } from '../src/web/editor/api';
import { EditorController } from '../src/web/editor/editor';
import { createBuildingTools } from '../src/web/editor/tools/building-tools';
import { FurnitureTool } from '../src/web/editor/tools/furniture';
import { FrameDiff } from '../src/web/editor-ui/frame-diff';

const timers: Timers = { set: (fn) => fn, clear: () => undefined };
const ptr = (tile: Tile, more: Partial<ToolPointer> = {}): ToolPointer => ({ tile, at: [tile.x + 0.5, tile.y + 0.5], piece: null, button: 0, shift: false, alt: false, mod: false, ...more });

/** The editor chrome as editor-ui wires it: the furniture tool forces a re-render, and each frame previews a changed draft. */
function setup(): { c: EditorController; tool: FurnitureTool; frame: () => void; previewed: () => LayoutDoc | null } {
  const c = new EditorController(BLANK, { timers });
  for (const t of Object.values(createBuildingTools())) c.register(t);
  const tool = new FurnitureTool(c);
  c.register(tool);
  const diff = new FrameDiff<LayoutDoc>();
  tool.onChange(() => diff.invalidate());
  let shown: LayoutDoc | null = null;
  const frame = (): void => {
    if (diff.next(c.doc(), [c.selection(), c.tool(), tool.armed()]).doc) shown = c.doc();
  };
  return { c, tool, frame, previewed: () => shown };
}

describe('the editor preview follows every draft change', () => {
  it('shows a piece placed with one click on a blank building (placing also disarms the tool)', () => {
    const { c, tool, frame, previewed } = setup();
    frame();
    tool.arm('recycleBins');
    frame();
    c.pointerDown(ptr({ x: 4, y: 7 }));
    c.pointerUp(ptr({ x: 4, y: 7 }));
    expect(tool.armed()).toBeNull();
    frame();
    expect(previewed()).toBe(c.doc());
    expect(docPlan(previewed()!).furniture.map((f) => f.kind)).toContain('recycleBins');
  });

  it.each(['plant', 'desk'] as const)('shows a placed %s', (kind) => {
    const { c, tool, frame, previewed } = setup();
    frame();
    tool.arm(kind);
    c.pointerDown(ptr({ x: 6, y: 5 }));
    frame();
    expect(docPlan(previewed()!).furniture.some((f) => f.kind === kind || f.kind === 'deskBack')).toBe(true);
  });

  it('shows a wall drawn with W', () => {
    const { c, frame, previewed } = setup();
    frame();
    c.setTool('wall');
    c.pointerDown(ptr({ x: 3, y: 4 }));
    c.pointerMove(ptr({ x: 9, y: 4 }));
    c.pointerUp(ptr({ x: 9, y: 4 }));
    frame();
    expect(c.doc().walls.length).toBeGreaterThan(BLANK.walls.length);
    expect(previewed()).toBe(c.doc());
  });

  it('shows a floor painted with F', () => {
    const { c, frame, previewed } = setup();
    frame();
    c.setTool('floor');
    c.pointerDown(ptr({ x: 5, y: 13 }));
    c.pointerUp(ptr({ x: 5, y: 13 }));
    frame();
    expect(c.doc()).not.toBe(BLANK);
    expect(previewed()).toBe(c.doc());
  });

  it('shows a room drawn with M', () => {
    const { c, frame, previewed } = setup();
    frame();
    c.setTool('room');
    c.pointerDown(ptr({ x: 2, y: 2 }));
    c.pointerMove(ptr({ x: 8, y: 6 }));
    c.pointerUp(ptr({ x: 8, y: 6 }));
    frame();
    expect(c.doc().rooms.length).toBe(BLANK.rooms.length + 1);
    expect(previewed()).toBe(c.doc());
  });

  it('does not count the first frame as a change, and still forces a re-render when asked', () => {
    const diff = new FrameDiff<object>();
    const doc = {};
    expect(diff.next(doc, [1])).toEqual({ doc: false, any: true });
    expect(diff.next(doc, [1])).toEqual({ doc: false, any: false });
    diff.invalidate();
    expect(diff.next(doc, [1])).toEqual({ doc: false, any: true });
  });
});

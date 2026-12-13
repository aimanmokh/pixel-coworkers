import { describe, expect, it } from 'vitest';
import type { Timers } from '../src/core/editor/live-check';
import { defaultDoc, type LayoutDoc, type Tile } from '../src/core/layout-doc';
import { pieceRect } from '../src/core/pieces';
import type { ToolPointer } from '../src/web/editor/api';
import { EditorController } from '../src/web/editor/editor';
import { FurnitureTool } from '../src/web/editor/tools/furniture';

const empty: LayoutDoc = { ...defaultDoc(), furniture: [] };
const timers: Timers = { set: (fn) => fn, clear: () => undefined };
const ptr = (tile: Tile, more: Partial<ToolPointer> = {}): ToolPointer => ({ tile, at: [tile.x + 0.5, tile.y + 0.5], piece: null, button: 0, shift: false, alt: false, mod: false, ...more });
const key = (k: string, shiftKey = false): KeyboardEvent => ({ key: k, shiftKey, ctrlKey: false, metaKey: false, altKey: false }) as KeyboardEvent;

function setup(): { c: EditorController; tool: FurnitureTool } {
  const c = new EditorController(empty, { timers });
  const tool = new FurnitureTool(c);
  c.register(tool);
  return { c, tool };
}

describe('the furniture tool (P)', () => {
  it('arms a piece from the catalog, shows a ghost under the pointer and places it on click', () => {
    const { c, tool } = setup();
    tool.arm('desk');
    expect(c.tool()).toBe('furniture');
    c.pointerMove(ptr({ x: 10, y: 20 }));
    expect(tool.ghost()).toMatchObject({ kind: 'desk', x: 9, y: 20 });
    expect(tool.fits()).toBe(true);
    c.pointerDown(ptr({ x: 10, y: 20 }));
    c.pointerUp(ptr({ x: 10, y: 20 }));
    expect(c.doc().furniture).toHaveLength(1);
    expect([...c.selection().pieces]).toEqual([c.doc().furniture[0]!.id]);
    expect(tool.armed()).toBeNull();
    expect(c.tool()).toBe('select');
    expect(c.canUndo()).toBe(true);
  });

  it('keeps placing with Shift held', () => {
    const { c, tool } = setup();
    tool.arm('plant');
    c.pointerDown(ptr({ x: 10, y: 20 }, { shift: true }));
    c.pointerDown(ptr({ x: 12, y: 20 }, { shift: true }));
    expect(c.doc().furniture.map((p) => p.id)).toEqual(['p1', 'p2']);
    expect(tool.armed()?.kind).toBe('plant');
  });

  it('turns the ghost with R and Shift+R, and changes size with S', () => {
    const { c, tool } = setup();
    tool.arm('table');
    expect(c.keydown(key('r'))).toBe(true);
    expect(tool.armed()?.rot).toBe(90);
    c.keydown(key('R', true));
    c.keydown(key('R', true));
    expect(tool.armed()?.rot).toBe(270);
    c.keydown(key('s'));
    c.pointerMove(ptr({ x: 10, y: 20 }));
    expect(pieceRect(tool.ghost()!)).toMatchObject({ w: 1, h: 3 });
    tool.setSize(3);
    c.pointerMove(ptr({ x: 10, y: 20 }));
    expect(pieceRect(tool.ghost()!)).toMatchObject({ w: 2, h: 6 });
  });

  it('refuses to place where the piece does not fit, and says why', () => {
    const { c, tool } = setup();
    tool.arm('plant');
    c.pointerDown(ptr({ x: 10, y: 20 }, { shift: true }));
    c.pointerMove(ptr({ x: 10, y: 20 }));
    expect(tool.fits()).toBe(false);
    c.pointerDown(ptr({ x: 10, y: 20 }));
    expect(c.doc().furniture).toHaveLength(1);
    expect(c.status()).toMatch(/overlaps/);
  });

  it('places on release after a drag from the catalog', () => {
    const { c, tool } = setup();
    tool.arm('sofa', { drag: true });
    c.pointerMove(ptr({ x: 10, y: 14 }));
    c.pointerUp(ptr({ x: 10, y: 14 }));
    expect(c.doc().furniture.map((p) => p.kind)).toEqual(['sofa']);
  });

  it('stops with Esc and when another tool is chosen', () => {
    const { c, tool } = setup();
    tool.arm('desk');
    expect(c.keydown(key('Escape'))).toBe(true);
    expect(tool.armed()).toBeNull();
    expect(c.tool()).toBe('select');
    tool.arm('desk');
    c.setTool('select');
    expect(tool.armed()).toBeNull();
    expect(tool.ghost()).toBeNull();
  });

  it('leaves Ctrl, Cmd and Alt chords to the editor: Ctrl+S saves instead of changing the size (QA-09)', () => {
    const { c, tool } = setup();
    tool.arm('table', { size: 3 });
    for (const mod of ['ctrlKey', 'metaKey', 'altKey'] as const) {
      expect(tool.keydown({ ...key('s'), [mod]: true } as KeyboardEvent)).toBe(false);
      expect(tool.keydown({ ...key('r'), [mod]: true } as KeyboardEvent)).toBe(false);
    }
    expect(tool.armed()).toMatchObject({ size: 3, rot: 0 });
    expect(c.tool()).toBe('furniture');
  });

  it('only offers R for pieces that turn (QA-22)', () => {
    const { c, tool } = setup();
    tool.arm('pod');
    expect(c.status()).not.toMatch(/R turns/);
    tool.arm('desk');
    expect(c.status()).toMatch(/R turns/);
  });

  it('lets other keys through when nothing is armed', () => {
    const { tool } = setup();
    expect(tool.keydown(key('r'))).toBe(false);
  });
});

describe('one placing hint at a time (QA-42)', () => {
  it('leaves "Placing an armchair" to the status line and says only how to place it', () => {
    const { c, tool } = setup();
    tool.arm('armchair');
    expect(c.status()).not.toMatch(/placing/i);
    expect(c.status()).toMatch(/^Click the floor to place it\./);
  });
});

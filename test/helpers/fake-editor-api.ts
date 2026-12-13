import { docIssues, execute, newHistory, planTransform, seal, type History, type LayoutDoc } from '../../src/core/layout-doc';
import type { Tile } from '../../src/core/path';
import type { EditorApi, Selection, ToolPointer } from '../../src/web/editor/api';

/** A minimal EditorApi over a real history, for driving tools in tests (no canvas, no debounce). */
export interface FakeApi extends EditorApi {
  readonly said: string[];
  history(): History<LayoutDoc>;
}

export function fakeApi(doc: LayoutDoc, snap: EditorApi['snap'] = { walls: true, pieces: false }): FakeApi {
  let h = newHistory(doc);
  let selection: Selection = { pieces: new Set(), rooms: new Set() };
  const said: string[] = [];
  return {
    said,
    history: () => h,
    doc: () => h.doc,
    run: (cmd) => {
      h = execute(h, cmd);
    },
    seal: () => {
      h = seal(h);
    },
    selection: () => selection,
    select: (ids, mode) => {
      const rooms = new Set(mode === 'replace' ? [] : selection.rooms);
      for (const id of ids.rooms ?? []) {
        if (mode === 'toggle' && rooms.has(id)) rooms.delete(id);
        else if (mode === 'remove') rooms.delete(id);
        else rooms.add(id);
      }
      selection = { pieces: new Set(mode === 'replace' ? [] : selection.pieces), rooms };
    },
    issues: () => docIssues(h.doc),
    transform: () => planTransform(h.doc.footprint, h.doc.orientation),
    snap,
    say: (m) => {
      said.push(m);
    },
    redraw: () => undefined,
  };
}

/** A pointer at a tile (fractional position at its centre unless given). */
export function ptr(t: Tile, more: Partial<Omit<ToolPointer, 'tile'>> = {}): ToolPointer {
  return { tile: t, at: [t.x + 0.5, t.y + 0.5], piece: null, button: 0, shift: false, alt: false, mod: false, ...more };
}

export const key = (k: string): KeyboardEvent => ({ key: k, preventDefault: () => undefined }) as unknown as KeyboardEvent;

import { describe, expect, it } from 'vitest';
import type { OpResult } from '../src/core/editor/building-ops';
import { addDoor, addWall, addWindow, eraseWall, removeDoor, removeWindow } from '../src/core/editor/building-walls';
import { docIssues, type LayoutDoc } from '../src/core/layout-doc';
import { boxDoc } from './helpers/building-docs';

function ok(r: OpResult): LayoutDoc {
  if (!r.ok) throw new Error(r.reason);
  return r.doc;
}

const structural = (doc: LayoutDoc): string[] => docIssues(doc).filter((i) => i.code !== 'office' && i.severity === 'error').map((i) => i.code);

describe('walls', () => {
  it('draws a straight run along the longer axis, inside the building only', () => {
    const doc = ok(addWall(boxDoc(), { x: 4, y: 0 }, { x: 5, y: 5 }, 'glass'));
    expect(doc.walls.at(-1)).toEqual({ x: 4, y: 2, len: 4, axis: 'y', kind: 'glass' });
    expect(structural(doc)).toEqual([]);
  });

  it('does not double up on tiles that are already wall', () => {
    const doc = ok(addWall(boxDoc(), { x: 3, y: 4 }, { x: 3, y: 8 }, 'wall'));
    expect(doc.walls.slice(1)).toEqual([
      { x: 3, y: 4, len: 2, axis: 'y', kind: 'wall' }, { x: 3, y: 7, len: 2, axis: 'y', kind: 'wall' },
    ]);
    expect(addWall(boxDoc(), { x: 1, y: 6 }, { x: 4, y: 6 }, 'wall').ok).toBe(false);
  });

  it('never walls over the entrance', () => {
    const doc = ok(addWall(boxDoc(), { x: 1, y: 9 }, { x: 10, y: 9 }, 'wall'));
    expect(doc.walls.slice(1).map((w) => [w.x, w.len])).toEqual([[1, 4], [6, 5]]);
  });

  it('erases part of a run and the doorways in it', () => {
    const doc = ok(eraseWall(boxDoc(), { x: 4, y: 6 }, { x: 6, y: 6 }));
    expect(doc.walls).toEqual([{ x: 1, y: 6, len: 3, axis: 'x', kind: 'wall' }, { x: 7, y: 6, len: 4, axis: 'x', kind: 'wall' }]);
    expect(doc.doorways).toEqual([]);
    expect(eraseWall(boxDoc(), { x: 1, y: 3 }, { x: 5, y: 3 }).ok).toBe(false);
  });
});

describe('doors', () => {
  it('cuts a two-tile door into a real wall, toward the pointer', () => {
    const doc = ok(addDoor(boxDoc(), { x: 2, y: 6 }, 2, { x: 1.2, y: 6.5 }));
    expect(doc.doorways.slice(2)).toEqual([{ x: 1, y: 6 }, { x: 2, y: 6 }]);
    expect(structural(doc)).toEqual([]);
  });

  it('cuts a one-tile door', () => {
    expect(ok(addDoor(boxDoc(), { x: 9, y: 6 }, 1)).doorways.slice(2)).toEqual([{ x: 9, y: 6 }]);
  });

  it('refuses a door that is not on a wall', () => {
    const r = addDoor(boxDoc(), { x: 3, y: 3 }, 1);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toMatch(/wall/);
  });

  it('removes a whole door frame', () => {
    expect(ok(removeDoor(boxDoc(), { x: 5, y: 6 })).doorways).toEqual([]);
    expect(removeDoor(boxDoc(), { x: 2, y: 6 }).ok).toBe(false);
  });
});

describe('windows', () => {
  it('adds a window along an outer edge, stopping where the edge ends', () => {
    const doc = ok(addWindow(boxDoc(), { x: 10, y: 7 }, 'east', 5));
    expect(doc.windows.at(-1)).toEqual({ x: 10, y: 7, len: 3, side: 'east' });
    expect(structural(doc)).toEqual([]);
  });

  it('refuses a window on an inside edge', () => {
    expect(addWindow(boxDoc(), { x: 4, y: 4 }, 'south', 2).ok).toBe(false);
  });

  it('skips glass that is already there and removes a pane', () => {
    const doc = ok(addWindow(boxDoc(), { x: 1, y: 2 }, 'north', 6));
    expect(doc.windows).toEqual([{ x: 2, y: 2, len: 3, side: 'north' }, { x: 1, y: 2, len: 1, side: 'north' }, { x: 5, y: 2, len: 2, side: 'north' }]);
    expect(ok(removeWindow(boxDoc(), { x: 3, y: 2 }, 'north')).windows).toEqual([{ x: 2, y: 2, len: 1, side: 'north' }, { x: 4, y: 2, len: 1, side: 'north' }]);
    expect(removeWindow(boxDoc(), { x: 8, y: 2 }, 'north').ok).toBe(false);
  });
});

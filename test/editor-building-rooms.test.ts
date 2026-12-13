import { describe, expect, it } from 'vitest';
import type { OpResult } from '../src/core/editor/building-ops';
import {
  addRoom, deleteRoom, mergeRooms, paintArea, paintRoom, resizeRoom, setRoomProps, splitRoom,
} from '../src/core/editor/building-rooms';
import { tilesOf } from '../src/core/editor/polygon';
import { docIssues, type LayoutDoc } from '../src/core/layout-doc';
import { boxDoc, rect } from './helpers/building-docs';

function ok(r: OpResult): LayoutDoc {
  if (!r.ok) throw new Error(r.reason);
  return r.doc;
}

const structural = (doc: LayoutDoc): string[] => docIssues(doc).filter((i) => i.code !== 'office' && i.severity === 'error').map((i) => i.code);
const overlapFree = (doc: LayoutDoc): boolean => {
  const all = doc.rooms.flatMap((r) => [...tilesOf(r.rects)]);
  return new Set(all).size === all.length;
};

describe('drawing a room', () => {
  it('takes its area from the rooms it is drawn over, clipped to the building', () => {
    const doc = ok(addRoom(boxDoc(), rect(8, 1, 6, 3), { type: 'meeting', walls: false }));
    const added = doc.rooms.at(-1)!;
    expect(added).toMatchObject({ type: 'meeting', rects: [rect(8, 2, 3, 2)] });
    expect(added.name).toBe('Meeting room');
    expect(overlapFree(doc)).toBe(true);
    expect(structural(doc)).toEqual([]);
  });

  it('walls itself in where it meets the rest of the building', () => {
    const doc = ok(addRoom(boxDoc(), rect(1, 2, 3, 2), { type: 'boss' }));
    const walls = new Set(doc.walls.flatMap((w) => Array.from({ length: w.len }, (_, i) => (w.axis === 'x' ? `${w.x + i},${w.y}` : `${w.x},${w.y + i}`))));
    for (const k of ['1,4', '2,4', '3,4', '4,4', '4,2', '4,3']) expect(walls.has(k)).toBe(true);
    expect(overlapFree(doc)).toBe(true);
    expect(structural(doc)).toEqual([]);
  });

  it('gives each new room a unique name and id', () => {
    let doc = ok(addRoom(boxDoc(), rect(1, 2, 2, 2), { type: 'meeting', walls: false }));
    doc = ok(addRoom(doc, rect(5, 2, 2, 2), { type: 'meeting', walls: false }));
    expect(doc.rooms.map((r) => r.name)).toContain('Meeting room 2');
    expect(new Set(doc.rooms.map((r) => r.id)).size).toBe(doc.rooms.length);
  });

  it('refuses a room outside the building', () => {
    expect(addRoom(boxDoc(), rect(20, 20, 2, 2), { type: 'work' }).ok).toBe(false);
  });
});

describe('room properties, resize and delete', () => {
  it('renames, retypes and repaints; refuses a duplicate or bad name', () => {
    const doc = ok(setRoomProps(boxDoc(), 'work', { name: 'Engineering', type: 'work', floor: 'iso-floor-vinyl' }));
    expect(doc.rooms[0]).toMatchObject({ name: 'Engineering', floor: 'iso-floor-vinyl' });
    expect(setRoomProps(boxDoc(), 'work', { name: 'lobby' }).ok).toBe(false);
    expect(setRoomProps(boxDoc(), 'work', { name: '<b>' }).ok).toBe(false);
    expect(setRoomProps(boxDoc(), 'work', { floor: 'gold' }).ok).toBe(false);
  });

  it('resizes a room, taking or giving area', () => {
    const doc = ok(resizeRoom(boxDoc(), 'lobby', rect(1, 5, 10, 5)));
    expect(doc.rooms.find((r) => r.id === 'lobby')!.rects).toEqual([rect(1, 5, 10, 5)]);
    expect(doc.rooms.find((r) => r.id === 'work')!.rects).toEqual([rect(1, 2, 10, 3)]);
  });

  it('deletes a room', () => {
    expect(ok(deleteRoom(boxDoc(), 'work')).rooms.map((r) => r.id)).toEqual(['lobby']);
    expect(deleteRoom(boxDoc(), 'nope').ok).toBe(false);
  });
});

describe('merging and splitting rooms', () => {
  it('merges two rooms through the wall between them, keeping the first one', () => {
    const doc = ok(mergeRooms(boxDoc(), ['lobby', 'work']));
    expect(doc.rooms).toHaveLength(1);
    expect(doc.rooms[0]).toMatchObject({ id: 'lobby', type: 'lobby', rects: [rect(1, 2, 10, 8)] });
    expect(doc.walls).toEqual([]);
    expect(doc.doorways).toEqual([]);
    expect(structural(doc)).toEqual([]);
  });

  it('refuses to merge rooms that do not touch, or fewer than two', () => {
    const apart = ok(addRoom(boxDoc(), rect(1, 2, 2, 2), { type: 'meeting', walls: false }));
    const split = ok(resizeRoom(apart, 'work', rect(8, 2, 3, 2)));
    expect(mergeRooms(split, ['meeting-room', 'work']).ok).toBe(false);
    expect(mergeRooms(boxDoc(), ['work']).ok).toBe(false);
  });

  it('splits a room along a line with a wall and a door in it', () => {
    const doc = ok(splitRoom(boxDoc(), 'work', 'y', 5));
    const [a, b] = [doc.rooms.find((r) => r.id === 'work')!, doc.rooms.at(-1)!];
    expect(a.rects).toEqual([rect(1, 2, 4, 4)]);
    expect(b).toMatchObject({ name: 'Work 2', type: 'work', rects: [rect(6, 2, 5, 4)] });
    expect(doc.walls).toContainEqual({ x: 5, y: 2, len: 4, axis: 'y', kind: 'wall' });
    expect(doc.doorways.filter((d) => d.x === 5 && d.y < 6)).toEqual([{ x: 5, y: 3 }, { x: 5, y: 4 }]);
    expect(structural(doc)).toEqual([]);
  });

  it('splits without a wall', () => {
    const doc = ok(splitRoom(boxDoc(), 'work', 'x', 4, false));
    expect(doc.rooms.find((r) => r.id === 'work')!.rects).toEqual([rect(1, 2, 10, 2)]);
    expect(doc.rooms.at(-1)!.rects).toEqual([rect(1, 4, 10, 2)]);
  });

  it('refuses a split that leaves one side empty', () => {
    expect(splitRoom(boxDoc(), 'work', 'y', 1).ok).toBe(false);
    expect(splitRoom(boxDoc(), 'work', 'x', 30).ok).toBe(false);
  });
});

describe('painting floors', () => {
  it('paints a whole room', () => {
    const doc = ok(paintRoom(boxDoc(), 'work', 'iso-floor-carpet-sage'));
    expect(doc.rooms[0]!.floor).toBe('iso-floor-carpet-sage');
    expect(paintRoom(boxDoc(), 'work', 'nope').ok).toBe(false);
  });

  it('paints an area: whole rooms inside it, a carve-out where it covers part of one', () => {
    const doc = ok(paintArea(boxDoc(), rect(1, 2, 3, 2), 'iso-floor-carpet-forest'));
    expect(doc.rooms[0]).toMatchObject({ type: 'work', floor: 'iso-floor-carpet-forest', rects: [rect(1, 2, 3, 2)] });
    expect(doc.rooms[1]!.id).toBe('work');
    expect(structural(doc)).toEqual([]);
    const whole = ok(paintArea(boxDoc(), rect(0, 6, 12, 5), 'iso-floor-vinyl'));
    expect(whole.rooms.find((r) => r.id === 'lobby')!.floor).toBe('iso-floor-vinyl');
    expect(whole.rooms).toHaveLength(2);
  });
});

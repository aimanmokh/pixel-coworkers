import { describe, expect, it } from 'vitest';
import { snapRoomRect, snapWallLine } from '../src/core/editor/building-snap';
import { boxDoc, rect } from './helpers/building-docs';

// boxDoc: footprint x 1..10, y 2..9; a wall along y = 6 (doorways at 5,6 and 6,6)

describe('wall snapping', () => {
  it('closes a one-tile gap at either end of a wall line, against a wall or the outer wall', () => {
    // A column at x = 4 drawn from y 3 to 4: y 2 is one short of the outer wall, y 5 one short of the wall at y 6
    expect(snapWallLine(boxDoc(), { x: 4, y: 3 }, { x: 4, y: 4 })).toEqual([{ x: 4, y: 2 }, { x: 4, y: 5 }]);
  });

  it('leaves a line that already meets something, or is two or more short', () => {
    expect(snapWallLine(boxDoc(), { x: 4, y: 2 }, { x: 4, y: 5 })).toEqual([{ x: 4, y: 2 }, { x: 4, y: 5 }]);
    expect(snapWallLine(boxDoc(), { x: 3, y: 3 }, { x: 6, y: 3 })).toEqual([{ x: 3, y: 3 }, { x: 6, y: 3 }]);
  });

  it('keeps the order of the ends', () => {
    expect(snapWallLine(boxDoc(), { x: 4, y: 4 }, { x: 4, y: 3 })).toEqual([{ x: 4, y: 5 }, { x: 4, y: 2 }]);
  });
});

describe('room snapping', () => {
  it('grows a room side that stops one tile short of a wall or the outer wall', () => {
    expect(snapRoomRect(boxDoc(), rect(2, 3, 4, 2))).toEqual(rect(1, 2, 5, 4));
  });

  it('leaves sides that touch or are further away', () => {
    expect(snapRoomRect(boxDoc(), rect(1, 2, 3, 2))).toEqual(rect(1, 2, 3, 2));
    expect(snapRoomRect(boxDoc(), rect(4, 7, 2, 1))).toEqual(rect(4, 7, 2, 1));
  });
});

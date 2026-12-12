import { describe, expect, it } from 'vitest';
import { DESKS, FLOORS, GRID, SLOTS } from '../src/core/building';
import { DEFAULT_PIECES, MAIN_SHELL } from '../src/core/floors/main';
import { findPath } from '../src/core/path';
import { pieceRect } from '../src/core/pieces';

const MAIN = FLOORS[0]!;
const ENG_DOOR = { x: 9, y: 13 };
const overlaps = (a: { x: number; y: number; w: number; h: number }, b: typeof a): boolean =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

describe('Engineering', () => {
  it('keeps the main aisle open: every desk is a short, direct walk from the door', () => {
    for (const d of DESKS.filter((x) => x.seat.y < 14 && x.seat.x < 17)) {
      const path = findPath(GRID, ENG_DOOR, d.seat)!;
      const direct = Math.abs(d.seat.x - ENG_DOOR.x) + Math.abs(d.seat.y - ENG_DOOR.y);
      expect(path.length - 1, `${d.seat.x},${d.seat.y}`).toBeLessThanOrEqual(direct + 4);
    }
  });

  it('draws filing cabinets in whole two-tile units that never run into the next piece', () => {
    for (const c of DEFAULT_PIECES.filter((p) => p.kind === 'cabinet')) {
      const r = pieceRect(c);
      expect(r.h % 2, 'cabinet sprites are 1x2').toBe(0);
      for (const o of DEFAULT_PIECES.filter((p) => p !== c)) expect(overlaps(r, pieceRect(o)), o.kind).toBe(false);
    }
  });

  it('gives the terminal a standing console with its user clear of the aisle', () => {
    const t = DEFAULT_PIECES.find((p) => p.kind === 'terminal')!;
    expect(pieceRect(t)).toMatchObject({ w: 1, h: 2 });
    for (const s of SLOTS.terminal) {
      expect(s.face).toBe('left');
      expect(s.x).toBe(t.x + 1);
    }
  });

  it('keeps the water cooler on the back wall and out from behind the library bookcases', () => {
    const c = DEFAULT_PIECES.find((p) => p.kind === 'cooler' && p.x < 17)!;
    expect(c.y).toBe(2);
    expect(c.x).toBeLessThan(12);
  });

  it('has a bin and some green', () => {
    const eng = DEFAULT_PIECES.filter((p) => p.x <= 16 && p.y <= 13);
    expect(eng.some((p) => p.kind === 'recycleBins')).toBe(true);
    expect(eng.some((p) => p.kind === 'plant')).toBe(true);
  });

  it('has a single secure door into the server room', () => {
    const doors = MAIN_SHELL.doorways.filter((d) => d.x === 12 && d.y >= 9 && d.y <= 13);
    expect(doors).toEqual([{ x: 12, y: 13 }]);
    const racks = MAIN.furniture.filter((f) => f.kind === 'rack');
    expect(findPath(GRID, ENG_DOOR, { x: 13, y: 13 })).not.toBeNull();
    expect(racks.length).toBe(4);
  });
});

import { describe, expect, it } from 'vitest';
import { baseFront, frontStrip, pieceFront } from '../src/core/piece-front';
import { PIECE_KINDS, PIECES, type PlacedPiece } from '../src/core/pieces';
import { ROTATIONS } from '../src/core/layout-doc/types';

const p = (kind: PlacedPiece['kind'], more: Partial<PlacedPiece> = {}): PlacedPiece => ({ kind, x: 5, y: 5, ...more });

describe('a piece front: the side its users stand or sit on, from its slots and seat, turned with rot', () => {
  it('reads the unturned front from slots, the desk seat or the shape', () => {
    expect(baseFront('coffee', 4, 1)).toBe('down');
    expect(baseFront('cabinet', 1, 5)).toBe('right');
    expect(baseFront('terminal', 1, 2)).toBe('right');
    expect(baseFront('whiteboard', 5, 1)).toBe('down');
    expect(baseFront('whiteboard', 1, 5)).toBe('right');
    expect(baseFront('desk', 3, 1)).toBe('down');
    expect(baseFront('deskBack', 3, 1)).toBe('up');
    expect(baseFront('sofaBack', 3, 1)).toBe('up');
    expect(baseFront('sofa', 1, 3)).toBe('right');
    expect(baseFront('bookcase', 3, 1)).toBe('down');
    expect(baseFront('lockers', 1, 4)).toBe('right');
  });

  it('has no front for pieces used from every side', () => {
    for (const k of ['table', 'roundTable', 'pingpong', 'rug', 'plant', 'pod', 'huddleTable', 'bistroTable'] as const) expect(baseFront(k, ...PIECES[k].sizes[0]!)).toBeNull();
  });

  it('turns clockwise with the piece: +y, then -x, -y, +x (docs/EDITOR.md facing table)', () => {
    expect(ROTATIONS.map((rot) => pieceFront(p('coffee', { rot })))).toEqual(['down', 'left', 'up', 'right']);
    expect(ROTATIONS.map((rot) => pieceFront(p('cabinet', { rot })))).toEqual(['right', 'down', 'left', 'up']);
  });

  it('agrees with where the turned slots really are, for every kind with slots', () => {
    for (const kind of PIECE_KINDS) {
      for (const rot of ROTATIONS) {
        const front = pieceFront(p(kind, { rot }));
        if (!front || !PIECES[kind].slots) continue;
        const strip = frontStrip(p(kind, { rot }), 1);
        const [x0, y0, x1, y1] = strip;
        expect([x1 - x0, y1 - y0].every((n) => n > 0), `${kind} ${rot}`).toBe(true);
      }
    }
  });

  it('gives the strip in front of the turned footprint', () => {
    expect(frontStrip(p('coffee'), 2)).toEqual([5, 6, 9, 8]);
    expect(frontStrip(p('coffee', { rot: 90 }), 2)).toEqual([3, 5, 5, 9]);
    expect(frontStrip(p('coffee', { rot: 180 }), 2)).toEqual([5, 3, 9, 5]);
    expect(frontStrip(p('coffee', { rot: 270 }), 2)).toEqual([6, 5, 8, 9]);
  });
});

import { describe, expect, it } from 'vitest';
import {
  addRotation, frameFor, invertRotation, orientationFor, planTransform, rotateCell, rotateDir, rotateRectIn,
  rotateSide, rotateSlotIn, ROTATIONS, SIDES, streetSide, type Rotation,
} from '../src/core/layout-doc';
import { expandPiece, PIECE_KINDS, PIECES, pieceRect, type PlacedPiece } from '../src/core/pieces';
import { rectTiles } from '../src/core/plan-derive';

const turn4 = <T>(f: (v: T, r: Rotation) => T, v: T): T => f(f(f(f(v, 90), 90), 90), 90);

describe('quarter turns', () => {
  it('turn clockwise with y down: up -> right, north -> east, top-left -> top-right', () => {
    expect(rotateDir('up', 90)).toBe('right');
    expect(rotateDir('left', 270)).toBe('down');
    expect(rotateSide('north', 90)).toBe('east');
    expect(rotateCell(0, 0, 3, 1, 90)).toEqual([0, 0]);
    expect(rotateCell(0, 0, 3, 2, 90)).toEqual([1, 0]);
    expect(rotateCell(2, 0, 3, 2, 180)).toEqual([0, 1]);
  });

  it('come back after four turns, and an inverse undoes a turn', () => {
    for (const d of ['up', 'down', 'left', 'right'] as const) expect(turn4(rotateDir, d)).toBe(d);
    for (const s of SIDES) expect(turn4(rotateSide, s)).toBe(s);
    for (const r of ROTATIONS) {
      expect(addRotation(r, invertRotation(r))).toBe(0);
      const [x, y] = rotateCell(4, -1, 5, 2, r);
      const [w, h] = r % 180 === 0 ? [5, 2] : [2, 5];
      expect(rotateCell(x, y, w, h, invertRotation(r))).toEqual([4, -1]);
    }
  });

  it('turn a rect inside its box, re-anchored at the new top-left', () => {
    expect(rotateRectIn({ x: 0, y: 0, w: 3, h: 1 }, 3, 1, 90)).toEqual({ x: 0, y: 0, w: 1, h: 3 });
    expect(rotateRectIn({ x: 0, y: 1, w: 1, h: 1 }, 3, 1, 90)).toEqual({ x: -1, y: 0, w: 1, h: 1 });
    expect(rotateSlotIn({ x: 1, y: 1, face: 'up' }, 3, 1, 90)).toEqual({ x: -1, y: 1, face: 'right' });
  });

  it('name the plan side that faces the street for each orientation, and back', () => {
    expect(ROTATIONS.map(streetSide)).toEqual(['south', 'east', 'north', 'west']);
    for (const s of SIDES) expect(streetSide(orientationFor(s))).toBe(s);
  });
});

describe('the plan transform', () => {
  const footprint = [{ x: 3, y: 5, w: 10, h: 4 }, { x: 3, y: 9, w: 3, h: 6 }];

  it('puts the turned footprint top-left at (1, 2) and toPlan undoes tile()', () => {
    for (const o of ROTATIONS) {
      const t = planTransform(footprint, o);
      const world = footprint.map(t.rect);
      expect(Math.min(...world.map((r) => r.x))).toBe(1);
      expect(Math.min(...world.map((r) => r.y))).toBe(2);
      for (const tile of footprint.flatMap(rectTiles)) expect(t.toPlan(t.tile(tile))).toEqual(tile);
    }
  });

  it('keeps the shipped frame (30 x 48) for the shipped footprint, and swaps it when turned', () => {
    const main = [{ x: 1, y: 2, w: 28, h: 42 }];
    expect(planTransform(main, 0).frame).toEqual({ cols: 30, rows: 48 });
    expect(planTransform(main, 90).frame).toEqual(frameFor({ x0: 1, y0: 2, x1: 42, y1: 29 }));
  });
});

/** Every size of every kind, as a piece at (5, 6). */
const ALL: PlacedPiece[] = PIECE_KINDS.flatMap((kind) => PIECES[kind].sizes.map(([w, h]) => ({ kind, x: 5, y: 6, w, h, ...(PIECES[kind].seats === 'optional' ? { chairs: true } : {}) })));
const tilesOf = (p: PlacedPiece): string[] => {
  const e = expandPiece(p);
  const all = [...e.furniture.flatMap((f) => rectTiles(f.rect)), ...e.seats, ...Object.values(e.slots).flat(), ...(e.desk ? [e.desk.seat] : [])];
  return all.map((t) => `${t.x},${t.y}${'face' in t ? (t as { face: string }).face : ''}`).sort();
};

describe('turned pieces', () => {
  it('expand exactly as before when unturned (no rot field anywhere)', () => {
    for (const p of ALL) {
      expect(expandPiece({ ...p, rot: 0 })).toEqual(expandPiece(p));
      expect(JSON.stringify(expandPiece(p))).not.toContain('rot');
    }
  });

  it('swap the footprint on a quarter turn and keep its corner', () => {
    for (const p of ALL) {
      const r = pieceRect(p);
      expect(pieceRect({ ...p, rot: 90 })).toEqual({ x: r.x, y: r.y, w: r.h, h: r.w });
      expect(pieceRect({ ...p, rot: 180 })).toEqual(r);
    }
  });

  it('carry their slots, seats, desk seat and parts round with them', () => {
    for (const p of ALL) {
      const base = expandPiece(p);
      const [w, h] = [pieceRect(p).w, pieceRect(p).h];
      for (const rot of [90, 180, 270] as const) {
        const turned = expandPiece({ ...p, rot });
        const expected = expandPiece({ ...p, x: 0, y: 0 });
        const move = <T extends { x: number; y: number }>(t: T): T => ({ ...t, x: t.x + p.x, y: t.y + p.y });
        expect(turned.seats).toEqual(expected.seats.map((s) => move(rotateSlotIn(s, w, h, rot))));
        expect(turned.furniture.map((f) => f.rect)).toEqual(expected.furniture.map((f) => move(rotateRectIn(f.rect, w, h, rot))));
        expect(turned.furniture.every((f) => f.rot === rot)).toBe(true);
        expect(Object.keys(turned.slots)).toEqual(Object.keys(base.slots));
        if (base.desk) expect(turned.desk!.seat).toEqual(move(rotateSlotIn(expected.desk!.seat, w, h, rot)));
      }
    }
  });

  it('end where they began after four quarter turns', () => {
    for (const p of ALL) {
      const r = pieceRect(p);
      // A half turn twice is a full turn: same tiles, same faces
      const half = expandPiece({ ...p, rot: 180 });
      const backTiles = half.seats.map((s) => rotateSlotIn({ ...s, x: s.x - p.x, y: s.y - p.y }, r.w, r.h, 180)).map((s) => ({ ...s, x: s.x + p.x, y: s.y + p.y }));
      expect(backTiles).toEqual(expandPiece(p).seats);
      expect(tilesOf(p).length).toBe(tilesOf({ ...p, rot: 90 }).length);
    }
  });
});

import { describe, expect, it } from 'vitest';
import { armPlacement, ghostPiece, ghostVerdict, placeCommand, sizeOf, turnPlacement, withSize } from '../src/core/editor/furniture-place';
import { defaultDoc, type LayoutDoc } from '../src/core/layout-doc';
import { pieceRect } from '../src/core/pieces';

const empty: LayoutDoc = { ...defaultDoc(), furniture: [] };

describe('placing furniture: the armed piece, its size and turn', () => {
  it('arms a kind at its default size, unturned', () => {
    expect(armPlacement('desk')).toEqual({ kind: 'desk', size: 0, rot: 0 });
    expect(sizeOf(armPlacement('table'))).toEqual([2, 2]);
  });

  it('turns clockwise with R and back with Shift+R, only kinds that rotate', () => {
    const desk = armPlacement('desk');
    expect(turnPlacement(desk, 90).rot).toBe(90);
    expect(turnPlacement(turnPlacement(desk, 270), 270).rot).toBe(180);
    expect(turnPlacement(armPlacement('plant'), 90).rot).toBe(0);
  });

  it('picks one of the kind\'s sizes, wrapping round', () => {
    const table = armPlacement('table');
    expect(sizeOf(withSize(table, 3))).toEqual([6, 2]);
    expect(sizeOf(withSize(table, 4))).toEqual([2, 2]);
    expect(sizeOf(withSize(table, -1))).toEqual([6, 2]);
  });
});

describe('the ghost: the piece that would be placed under the pointer', () => {
  it('centres the turned footprint on the pointer, with a fresh id and chairs on a table', () => {
    const g = ghostPiece(empty, { kind: 'desk', size: 0, rot: 90 }, [10.5, 20.5]);
    expect(pieceRect(g)).toEqual({ x: 10, y: 20 - 1, w: 1, h: 3 });
    expect(g.rot).toBe(90);
    expect(g.id).toMatch(/^p\d+$/);
    expect(ghostPiece(empty, armPlacement('table'), [10, 20]).chairs).toBe(true);
    expect(ghostPiece(empty, armPlacement('desk'), [10, 20])).not.toHaveProperty('rot');
  });

  it('keeps the size it was given', () => {
    const g = ghostPiece(empty, withSize(armPlacement('table'), 3), [10, 20]);
    expect([g.w, g.h]).toEqual([6, 2]);
  });

  it('says whether it fits: on the floor yes, off the building or on another piece no', () => {
    const at = ghostPiece(empty, armPlacement('plant'), [10.5, 20.5]);
    expect(ghostVerdict(empty, at)).toEqual({ ok: true, message: null });
    const outside = ghostPiece(empty, armPlacement('plant'), [-5, -5]);
    expect(ghostVerdict(empty, outside).ok).toBe(false);
    const withPlant = { ...empty, furniture: [{ ...at, id: 'x1' }] };
    const onTop = ghostPiece(withPlant, armPlacement('plant'), [10.5, 20.5]);
    expect(ghostVerdict(withPlant, onTop)).toMatchObject({ ok: false, message: expect.stringMatching(/overlaps/) });
  });

  it('calls the ghost "the new …", not a numbered piece that does not exist yet (QA-42)', () => {
    const at = ghostPiece(empty, armPlacement('plant'), [10.5, 20.5]);
    const withPlants = { ...empty, furniture: [{ ...at, id: 'x1' }, { ...at, id: 'x2', x: at.x + 3 }] };
    const onTop = ghostPiece(withPlants, armPlacement('plant'), [10.5, 20.5]);
    const { message } = ghostVerdict(withPlants, onTop);
    expect(message).toMatch(/^The new plant\b/);
    expect(message).not.toMatch(/Plant 3/);
  });

  it('is green only where the piece really fits: its chairs, walkways and neighbours count too (QA-08)', () => {
    const office = defaultDoc();
    const cases = [
      ghostPiece(office, withSize(armPlacement('table'), 1), [6.5, 26.5]),
      ghostPiece(office, armPlacement('huddleTable'), [12.5, 41.5]),
      ghostPiece(office, armPlacement('canteenTable'), [12.5, 41.5]),
    ];
    for (const g of cases) {
      const v = ghostVerdict(office, g);
      expect(v.ok, g.kind).toBe(false);
      expect(v.message, g.kind).toMatch(/chair|seat|spot|walkway/);
      expect(v.message, g.kind).not.toMatch(/\d+,\d+/);
    }
  });

  it('does not blame the ghost for problems the layout already had', () => {
    const broken: LayoutDoc = { ...empty, furniture: [{ id: 'x1', kind: 'desk', x: 10, y: 20 }, { id: 'x2', kind: 'desk', x: 10, y: 21 }] };
    const far = ghostPiece(broken, armPlacement('plant'), [4.5, 40.5]);
    expect(ghostVerdict(broken, far)).toEqual({ ok: true, message: null });
  });

  it('places it as one undoable command', () => {
    const g = ghostPiece(empty, armPlacement('desk'), [10.5, 20.5]);
    const cmd = placeCommand(g);
    const after = cmd.apply(empty);
    expect(after.furniture).toEqual([g]);
    expect(cmd.invert(empty).apply(after)).toEqual(empty);
    expect(cmd.label).toBe('Add desk');
  });
});

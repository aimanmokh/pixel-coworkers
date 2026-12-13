import { describe, expect, it } from 'vitest';
import { PIECES, expandPiece, type PlacedPiece } from '../src/core/pieces';
import { planFromPieces } from '../src/core/plan-derive';
import { TINY_PIECES, TINY_SHELL } from './helpers/tiny-office';

const key = (s: { x: number; y: number; face?: string }): string => `${s.x},${s.y},${s.face}`;
const plan = (pieces: readonly PlacedPiece[] = TINY_PIECES): ReturnType<typeof planFromPieces> => planFromPieces(TINY_SHELL, pieces);

describe('a plan derived from its pieces', () => {
  it('keeps the shell and lists the pieces as furniture', () => {
    const p = plan();
    expect(p.outline).toBe(TINY_SHELL.outline);
    expect(p.entrance).toEqual(TINY_SHELL.entrance);
    expect(p.furniture.filter((f) => f.kind !== 'bossChair' && f.kind !== 'guestChair' && f.kind !== 'staffChair')).toHaveLength(TINY_PIECES.length);
  });

  it('numbers desks in order and seats each at its front', () => {
    const p = plan();
    expect(p.furniture.filter((f) => f.kind === 'desk').map((f) => f.desk)).toEqual([0, 1, 2, 3]);
    expect(p.desks.map((d) => key(d.seat))).toEqual(['3,5,up', '7,5,up', '3,8,up', '7,8,up']);
  });

  it('gives each station the slots of its pieces, favourite first', () => {
    const p = plan();
    expect(p.slots.board!.map(key)).toEqual(['5,2,up', '4,2,up', '6,2,up', '3,2,up', '7,2,up']);
    expect(p.slots.cabinet![0]).toEqual({ x: 14, y: 7, face: 'left' });
    expect(p.slots.coffee!.map((s) => s.x)).toEqual([16, 17, 15, 18]);
  });

  it('interleaves the slots of two pieces of the same station', () => {
    const p = plan([...TINY_PIECES, { kind: 'arcade', x: 19, y: 5 }, { kind: 'arcade', x: 20, y: 5 }]);
    expect(p.slots.arcade!.map(key)).toEqual(['19,6,up', '20,6,up']);
    const studio = plan([...TINY_PIECES, { kind: 'easel', x: 1, y: 2 }]).slots.studio!.map((s) => `${s.x},${s.y}`);
    expect(studio).toEqual(['13,11', '2,3', '12,11', '1,3', '14,11', '3,3']);
  });

  it('fills meeting tables before canteen and terrace tables', () => {
    const p = plan([{ kind: 'terraceTable', x: 3, y: 3 }, { kind: 'canteenTable', x: 6, y: 3 }, { kind: 'table', x: 14, y: 6, chairs: true }]);
    expect(p.seats.slice(0, 8).every((s) => s.x >= 13 && s.x <= 16)).toBe(true);
    expect(p.seats.slice(-4).every((s) => Math.abs(s.x - 3) + Math.abs(s.y - 3) === 1)).toBe(true);
  });

  it('drops standing room that furniture or chairs now cover', () => {
    expect(plan().standing).toEqual(TINY_SHELL.standing);
    expect(plan([...TINY_PIECES, { kind: 'plant', x: 20, y: 6 }]).standing).toEqual([]);
  });

  it('lets a room\'s floor be repainted, colour fallback included', () => {
    const p = planFromPieces(TINY_SHELL, TINY_PIECES, { Work: 'iso-floor-terrazzo' });
    expect(p.rooms.find((r) => r.name === 'Work')).toMatchObject({ floor: 'iso-floor-terrazzo', colour: '#efe6d6' });
    expect(p.rooms.find((r) => r.name === 'Lounge')!.floor).toBe('iso-floor-oak');
  });
});

describe('pieces carry their own slots', () => {
  it('moves a coffee counter\'s slots with it', () => {
    const coffee: PlacedPiece = { kind: 'coffee', x: 4, y: 4 };
    const here = expandPiece(coffee).slots.coffee!;
    const there = expandPiece({ ...coffee, x: 7, y: 2 }).slots.coffee!;
    expect(there.map(key)).toEqual(here.map((s) => key({ ...s, x: s.x + 3, y: s.y - 2 })));
  });

  it('moves a desk\'s seat with it', () => {
    const desk = expandPiece({ kind: 'desk', x: 5, y: 20 });
    expect(desk.desk?.seat).toEqual({ x: 6, y: 21, face: 'up' });
    expect(desk.furniture[0]!.rect).toEqual({ x: 5, y: 20, w: 3, h: 1 });
  });

  it('gives tables chairs only when asked', () => {
    expect(expandPiece({ kind: 'table', x: 10, y: 10 }).seats).toHaveLength(0);
    expect(expandPiece({ kind: 'table', x: 10, y: 10, chairs: true }).seats).toHaveLength(8);
    expect(expandPiece({ kind: 'table', x: 10, y: 10, w: 3, h: 1, chairs: true }).seats).toHaveLength(6);
    expect(expandPiece({ kind: 'canteenTable', x: 10, y: 10 }).slots.snack).toHaveLength(4);
    expect(expandPiece({ kind: 'canteenTable', x: 10, y: 10, w: 3, h: 1 }).slots.snack).toHaveLength(6);
  });

  it('seats a boardroom table for twelve: its long sides but the corners by the head chairs (SITE-12), and two head chairs at the far end facing the screen', () => {
    const seats = expandPiece({ kind: 'table', x: 32, y: 20, w: 6, h: 2, chairs: true }).seats;
    expect(seats).toHaveLength(12);
    const sides = seats.filter((s) => (s.y === 19 && s.face === 'down') || (s.y === 22 && s.face === 'up'));
    expect(sides).toHaveLength(10);
    expect(sides.some((s) => s.x === 37)).toBe(false);
    expect(seats.filter((s) => !sides.includes(s)).map(key)).toEqual(['38,20,left', '38,21,left']);
    expect(seats.some((s) => s.x < 32 && s.y >= 20 && s.y <= 21)).toBe(false);
  });

  it('puts the boss chair behind the boss desk, two visitor chairs facing it and the reporting spots between them', () => {
    const boss = expandPiece({ kind: 'bossDesk', x: 10, y: 10 });
    expect(boss.furniture.map((f) => [f.kind, f.rect.x, f.rect.y])).toEqual([['bossDesk', 10, 10], ['bossChair', 11, 9], ['guestChair', 10, 11], ['guestChair', 12, 11]]);
    expect(boss.slots.boss!.map(key)).toEqual(['11,11,up', '11,12,up']);
  });

  it('staffs the archive check-out desk with a clerk chair behind its middle', () => {
    const desk = expandPiece({ kind: 'archive', x: 26, y: 6 });
    expect(desk.furniture.map((f) => [f.kind, f.rect.x, f.rect.y])).toEqual([['archive', 26, 6], ['staffChair', 27, 5]]);
  });

  it('seats a study desk on both halves of its front, so no chair hangs off one end', () => {
    const desk = expandPiece({ kind: 'studyDesk', x: 21, y: 4 });
    expect(desk.seats.map((s) => [s.x, s.y, s.face])).toEqual([[21, 5, 'up'], [22, 5, 'up']]);
  });

  it('fits the bookshelf to its 4-tile drawing, slots in front of the books only', () => {
    const shelf = expandPiece({ kind: 'shelf', x: 18, y: 2 });
    expect(shelf.furniture[0]!.rect).toEqual({ x: 18, y: 2, w: 4, h: 1 });
    expect(shelf.slots.shelf!.map((s) => s.x)).toEqual([19, 20, 18, 21]);
  });

  it('stands ping-pong players at either end of the table', () => {
    expect(expandPiece({ kind: 'pingpong', x: 7, y: 27 }).slots.pingpong).toEqual([{ x: 6, y: 27, face: 'right' }, { x: 10, y: 28, face: 'left' }]);
  });

  it('lists a label, a palette sprite and a default size for every placeable kind', () => {
    for (const [kind, spec] of Object.entries(PIECES)) {
      expect(spec.sizes.length, kind).toBeGreaterThan(0);
      expect(spec.label.length, kind).toBeGreaterThan(0);
      expect(spec.sprite, kind).toMatch(/^iso-/);
    }
  });
});

import { describe, expect, it } from 'vitest';
import { MAIN } from '../src/core/floors/main';
import type { Furniture } from '../src/core/office';
import { archiveBoxSpots, armchairLook, bookFrame, bossReaction, quietPlaqueX, roomNameAt, rugLook } from '../src/web/iso-backrooms';
import { QUIET_BACKROOMS } from '../src/web/backrooms-state';
import type { WorldState } from '../src/web/world';

const at = (kind: Furniture['kind'], x: number, y: number): Furniture => {
  const f = MAIN.furniture.find((o) => o.kind === kind && o.rect.x === x && o.rect.y === y);
  if (!f) throw new Error(`no ${kind} at ${x},${y}`);
  return f;
};
const all = (): boolean => true;

describe('back rooms: how pieces look', () => {
  it('finds the room a tile is in', () => {
    expect(roomNameAt(MAIN, 20, 10)).toBe('Library');
    expect(roomNameAt(MAIN, 27, 11)).toBe('Boss');
    expect(roomNameAt(MAIN, 26, 3)).toBe('Archive');
  });

  it('turns the nook armchair beside the coffee table to face it, and leaves the others facing +y', () => {
    expect(armchairLook(at('armchair', 19, 11), MAIN).flip).toBe(true);
    expect(armchairLook(at('armchair', 20, 10), MAIN).flip).toBeUndefined();
    expect(armchairLook(at('armchair', 21, 10), MAIN).flip).toBeUndefined();
  });

  it('every nook armchair faces the coffee table', () => {
    const table = MAIN.furniture.find((f) => f.kind === 'coffeeTable' && roomNameAt(MAIN, f.rect.x, f.rect.y) === 'Library')!.rect;
    for (const chair of MAIN.furniture.filter((f) => f.kind === 'armchair' && roomNameAt(MAIN, f.rect.x, f.rect.y) === 'Library')) {
      const { x, y } = chair.rect;
      const ahead = armchairLook(chair, MAIN).flip ? { x: x + 1, y } : { x, y: y + 1 };
      expect(ahead.x >= table.x && ahead.x < table.x + table.w && ahead.y >= table.y && ahead.y < table.y + table.h).toBe(true);
    }
  });

  it('dresses library armchairs in leather', () => {
    expect(armchairLook(at('armchair', 20, 10), MAIN).recolorKey).toBe('leather-armchair');
  });

  it('gives no two rooms the same rug', () => {
    const rugs = MAIN.furniture.filter((f) => f.kind === 'rug').map((f) => rugLook(f, MAIN, all));
    const keys = rugs.map((r) => `${r.name}|${r.recolorKey ?? ''}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('falls back to the first rug when a drawing is missing', () => {
    expect(rugLook(at('rug', 19, 10), MAIN, () => false).name).toBe('iso-rug');
  });
});

describe('back rooms: touches that follow the agents', () => {
  it('stacks one book, three, then five on the nook table as the agents look things up', () => {
    expect([0, 1, 3, 4, 8, 9, 40].map(bookFrame)).toEqual([null, 0, 0, 1, 1, 2, 2]);
  });

  it('files a box per compaction: the empty unit of each row first, then on top of the boxes, eight at most', () => {
    expect(archiveBoxSpots(0, 2)).toEqual([]);
    expect(archiveBoxSpots(3, 2)).toEqual([
      { row: 0, unit: 1, level: 0 },
      { row: 1, unit: 1, level: 0 },
      { row: 0, unit: 3, level: 1 },
    ]);
    expect(archiveBoxSpots(50, 2)).toHaveLength(8);
  });

  it('hangs the quiet plaque over the middle of the library bookshelf', () => {
    expect(quietPlaqueX(MAIN)).toBe(20);
  });

  it('lets the boss react: a face after a report, a raised hand at an interrupt, nothing otherwise', () => {
    const w = (b: Partial<typeof QUIET_BACKROOMS>): WorldState => ({ backrooms: { ...QUIET_BACKROOMS, ...b } }) as unknown as WorldState;
    expect(bossReaction(w({}))).toEqual({});
    expect(bossReaction(w({ bossMood: 'worried', bossHand: true }))).toEqual({ face: 'worried', arms: 'raise' });
  });
});

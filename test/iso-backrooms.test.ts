import { describe, expect, it } from 'vitest';
import { MAIN } from '../src/core/floors/main';
import type { Furniture } from '../src/core/office';
import { archiveBoxSpots, archiveUnitTile, armchairLook, bookFrame, bossReaction, quietPlaqueSpot, roomNameAt, rugLook } from '../src/web/iso-backrooms';
import { QUIET_BACKROOMS } from '../src/web/backrooms-state';
import type { WorldState } from '../src/web/world';

const all = (): boolean => true;
const inRoom = (room: string) => (f: Furniture): boolean => roomNameAt(MAIN, f.rect.x, f.rect.y) === room;
const first = (kind: Furniture['kind'], room: string): Furniture => MAIN.furniture.find((f) => f.kind === kind && inRoom(room)(f))!;
const nookTable = (): Furniture['rect'] => first('coffeeTable', 'Library').rect;
/** The nook armchairs: the one beside the coffee table (to its -x), and those behind it (-y). */
const nook = (): { beside: Furniture; behind: Furniture[] } => {
  const t = nookTable();
  const chairs = MAIN.furniture.filter((f) => f.kind === 'armchair' && inRoom('Library')(f));
  return { beside: chairs.find((c) => c.rect.x === t.x - 1 && c.rect.y === t.y)!, behind: chairs.filter((c) => c.rect.y === t.y - 1) };
};

describe('back rooms: how pieces look', () => {
  it('finds the room a tile is in', () => {
    for (const name of ['Library', 'Boss', 'Archive']) {
      const room = MAIN.rooms.find((r) => r.name === name)!.rect;
      expect(roomNameAt(MAIN, room.x + 1, room.y + 1)).toBe(name);
    }
    expect(roomNameAt(MAIN, first('bossDesk', 'Boss').rect.x, first('bossDesk', 'Boss').rect.y)).toBe('Boss');
  });

  // Seen from the +x/+y side, storage against the -x and -y walls hides only wall; the archive's middle stays open floor.
  it('lines the archive filing rows up against its back walls, the check-out desk clear of them', () => {
    const room = MAIN.rooms.find((r) => r.name === 'Archive')!.rect;
    const rows = MAIN.furniture.filter((f) => f.kind === 'archiveRow' && inRoom('Archive')(f));
    expect(rows.length).toBeGreaterThanOrEqual(2);
    const backedAlongItsLength = (r: Furniture['rect']): boolean => (r.w > r.h ? r.y === room.y : r.x === room.x);
    for (const r of rows) expect(backedAlongItsLength(r.rect), `row at ${r.rect.x},${r.rect.y}`).toBe(true);
    const desk = first('archive', 'Archive').rect;
    for (const r of rows) expect(desk.y > r.rect.y + r.rect.h, `desk in front of the row at ${r.rect.x},${r.rect.y}`).toBe(true);
  });

  it('turns the nook armchair beside the coffee table to face it, and leaves the others facing +y', () => {
    const { beside, behind } = nook();
    expect(armchairLook(beside, MAIN).flip).toBe(true);
    expect(behind).toHaveLength(2);
    for (const c of behind) expect(armchairLook(c, MAIN).flip).toBeUndefined();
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
    expect(armchairLook(nook().behind[0]!, MAIN).recolorKey).toBe('leather-armchair');
  });

  it('gives no two rooms the same rug', () => {
    const rugs = MAIN.furniture.filter((f) => f.kind === 'rug').map((f) => rugLook(f, MAIN, all));
    const keys = rugs.map((r) => `${r.name}|${r.recolorKey ?? ''}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('falls back to the first rug when a drawing is missing', () => {
    expect(rugLook(first('rug', 'Library'), MAIN, () => false).name).toBe('iso-rug');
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

  it('hangs the quiet plaque above the books on a tall wall: over the left-wall bookcase when the shelf is not on the back wall', () => {
    const left = MAIN.furniture.find((f) => f.kind === 'bookcase' && f.rect.x === 1 && inRoom('Library')(f))!.rect;
    expect(quietPlaqueSpot(MAIN)).toEqual({ side: 'left', t: left.y + left.h / 2 });
    const shelf = { kind: 'shelf' as const, rect: { x: 5, y: 2, w: 4, h: 1 } };
    const backShelf = { ...MAIN, rooms: [{ ...MAIN.rooms.find((r) => r.name === 'Library')!, rect: { x: 1, y: 2, w: 12, h: 15 } }], furniture: [shelf] };
    expect(quietPlaqueSpot(backShelf)).toEqual({ side: 'back', t: 7 });
  });

  it('lets the boss react: a face after a report, a raised hand at an interrupt, nothing otherwise', () => {
    const w = (b: Partial<typeof QUIET_BACKROOMS>): WorldState => ({ backrooms: { ...QUIET_BACKROOMS, ...b } }) as unknown as WorldState;
    expect(bossReaction(w({}))).toEqual({});
    expect(bossReaction(w({ bossMood: 'worried', bossHand: true }))).toEqual({ face: 'worried', arms: 'raise' });
  });
});

describe('archive boxes on a row turned end-on (BACK-01)', () => {
  it('stack along the row, never out over the aisle', () => {
    expect(archiveUnitTile({ x: 2, y: 2, w: 1, h: 4 }, 3)).toEqual([2.15, 5.15]);
    expect(archiveUnitTile({ x: 2, y: 2, w: 4, h: 1 }, 3)).toEqual([5.15, 2.15]);
  });
});

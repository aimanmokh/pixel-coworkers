import { describe, expect, it } from 'vitest';
import { GRID } from '../src/core/building';
import { MAIN } from '../src/core/floors/main';
import { MIN_SIGN_TILES, roomAt, roomSigns } from '../src/core/room-signs';

const signs = roomSigns(MAIN, GRID.blocked);
const byName = new Map(signs.map((s) => [s.name, s]));
const furnitureAt = (x: number, y: number): boolean =>
  MAIN.furniture.some((f) => x >= f.rect.x && x < f.rect.x + f.rect.w && y >= f.rect.y && y < f.rect.y + f.rect.h) ||
  MAIN.seats.some((s) => s.x === x && s.y === y) ||
  MAIN.desks.some((d) => d.seat.x === x && d.seat.y === y);
/** Tiles the words cover: the font is 6 px a letter, a tile 16 px along x. */
const wordTiles = (s: (typeof signs)[number]): number[] => {
  const half = ((s.name.length * 6 - 1) * s.scale) / 16 / 2;
  const out: number[] = [];
  for (let x = Math.floor(s.x - half); x <= Math.floor(s.x + half - 0.01); x++) out.push(x);
  return out;
};

describe('room names on the floor (UI-04)', () => {
  it('labels every room big enough, and no corridor, terrace or small room', () => {
    expect([...byName.keys()].sort()).toEqual(['Archive', 'Boardroom', 'Boss', 'Canteen', 'Engineering', 'Game lounge', 'Library', 'Lobby', 'Studio']);
    for (const small of ['Server room', 'Mail & print', 'Terrace', 'Corridor']) expect(byName.has(small), small).toBe(false);
  });

  for (const room of MAIN.rooms) {
    const sign = signs.find((s) => s.name === room.name);
    if (!sign) continue;
    it(`${room.name}: every tile under the words is its own open floor (no furniture, chair, rug or other room)`, () => {
      for (const x of wordTiles(sign)) {
        const y = Math.floor(sign.y);
        expect(roomAt(MAIN, x, y), `${x},${y}`).toBe(room.name);
        expect(GRID.blocked(x, y), `${x},${y} blocked`).toBe(false);
        expect(furnitureAt(x, y), `${x},${y} furnished`).toBe(false);
      }
    });
  }

  it('reads big (2x) wherever a room has the floor for it', () => {
    for (const name of ['Engineering', 'Library', 'Canteen', 'Game lounge', 'Boardroom', 'Studio', 'Lobby']) expect(byName.get(name)!.scale, name).toBe(2);
  });

  it('keeps the Canteen name off the carved-out terrace, on the open floor between kitchen and tables (CAN-01)', () => {
    const canteen = byName.get('Canteen')!;
    for (const x of wordTiles(canteen)) expect(roomAt(MAIN, x, Math.floor(canteen.y))).toBe('Canteen');
    expect(Math.floor(canteen.y)).toBeGreaterThanOrEqual(7);
  });

  it('puts Engineering on its clear front strip: the middle aisle (y 7) is hidden by the desk pods in front of it (ENG-16)', () => {
    expect(Math.floor(byName.get('Engineering')!.y)).toBe(12);
  });

  it('never sets a name on a row whose front wall or front furniture would hide it, where the room has a clear row (ENG-16, LIB-14)', () => {
    const standingAt = (x: number, y: number): boolean => MAIN.furniture.some((f) => f.kind !== 'rug' && x >= f.rect.x && x < f.rect.x + f.rect.w && y >= f.rect.y && y < f.rect.y + f.rect.h);
    for (const name of ['Engineering', 'Boss', 'Canteen', 'Game lounge', 'Lobby']) {
      const s = byName.get(name)!;
      const y = Math.floor(s.y);
      for (const x of wordTiles(s)) expect(roomAt(MAIN, x, y + 1), `${name} front wall at ${x}`).toBe(name);
      const hidden = wordTiles(s).filter((x) => standingAt(x, y + 1) || standingAt(x + 1, y + 1));
      expect(hidden.length, `${name} letters behind furniture`).toBeLessThanOrEqual(2);
    }
  });

  it('labels the Boss office off its rug, and the Lobby name on the open terrazzo in front of the pod (LIB-14)', () => {
    // The boss office's open floor is its rug (LIB-03), so its name reads small on the bare boards.
    const boss = byName.get('Boss')!;
    expect(boss.scale).toBe(1);
    for (const x of wordTiles(boss)) expect(roomAt(MAIN, x, Math.floor(boss.y))).toBe('Boss');
    const lobby = byName.get('Lobby')!;
    expect(Math.floor(lobby.y)).toBeGreaterThanOrEqual(23);
    for (const x of wordTiles(lobby)) expect(roomAt(MAIN, x, Math.floor(lobby.y))).toBe('Lobby');
  });

  it('skips rooms under the size limit', () => {
    expect(MIN_SIGN_TILES).toBe(25);
  });
});

import { describe, expect, it } from 'vitest';
import { BOSS_SEAT, DESKS, ROOM_SIGNS, DOOR, FLOOR_WALLS, FLOORS, GRID, HIRE_SEATS, insideFloor, SLOTS, STANDING, PLANNING } from '../src/core/building';
import { BREAK_SPOTS, COLS, ROWS, type BreakSpot, type SlotStation } from '../src/core/office';
import { findPath } from '../src/core/path';

const key = (t: { x: number; y: number }): string => `${t.x},${t.y}`;
const MAIN = FLOORS[0]!;
const STATIONS: SlotStation[] = ['cabinet', 'terminal', 'shelf', 'board', 'boss', 'mail', 'archive', 'kiosk', 'print', 'studio', 'coffee', 'coatrack'];

describe('the office floor', () => {
  it('is a single storey', () => {
    expect(FLOORS).toHaveLength(1);
  });

  it('has the rooms of a real office', () => {
    const names = MAIN.rooms.map((r) => r.name.toLowerCase()).join(' ');
    for (const room of ['engineering', 'boss', 'library', 'lobby', 'boardroom', 'canteen', 'lounge', 'terrace']) expect(names).toContain(room);
  });

  it('makes one deliberate move: an open-air terrace carved out of a back corner, away from the street', () => {
    const terrace = MAIN.rooms.find((r) => r.outdoor)!;
    expect(terrace.rect.y).toBe(2);
    expect(terrace.rect.x + terrace.rect.w).toBe(COLS - 1);
  });

  it('is one simple volume: every tile of its bounding box is inside', () => {
    let tiles = 0;
    let minX = COLS, maxX = 0, minY = ROWS, maxY = 0;
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        if (!insideFloor(x, y)) continue;
        tiles++;
        minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
      }
    }
    expect(tiles).toBe((maxX - minX + 1) * (maxY - minY + 1));
  });

  it('enters from the street through a door on the front edge', () => {
    expect(GRID.blocked(DOOR.x, DOOR.y)).toBe(false);
    expect(insideFloor(DOOR.x, DOOR.y + 1)).toBe(false);
  });

  it('gives every station some slots', () => {
    for (const s of STATIONS) expect(SLOTS[s]?.length, s).toBeGreaterThan(0);
  });

  it('reaches every desk, station, seat and standing spot from the street door', () => {
    const spots = [...Object.values(SLOTS).flat(), ...DESKS.map((d) => d.seat), ...HIRE_SEATS, ...STANDING];
    for (const s of spots) {
      expect(GRID.blocked(s.x, s.y), key(s)).toBe(false);
      expect(findPath(GRID, DOOR, s), key(s)).not.toBeNull();
    }
  });

  it('keeps everyday tools a short walk from every desk', () => {
    for (const station of ['cabinet', 'terminal', 'shelf', 'board', 'boss'] as const) {
      for (const d of DESKS) expect(findPath(GRID, d.seat, SLOTS[station][0]!)!.length, `${station} from ${key(d.seat)}`).toBeLessThanOrEqual(46);
    }
  });

  it('fills the boardroom from the screen end, alternating sides, so a small meeting sits round the screen', () => {
    const board = MAIN.rooms.find((r) => r.name === 'Boardroom')!.rect;
    const seats = HIRE_SEATS.filter((s) => s.x >= board.x && s.x < board.x + board.w && s.y >= board.y && s.y < board.y + board.h);
    expect(seats).toHaveLength(12);
    const table = MAIN.furniture.find((f) => f.kind === 'table' && f.rect.w >= 6)!.rect;
    const screen = MAIN.furniture.find((f) => f.kind === 'tvStand' && f.rect.x >= board.x && f.rect.x < board.x + board.w)!.rect;
    // The screen is on the short wall at the table's low-x end: the first four chairs are that end's, both sides.
    expect(screen.x).toBeLessThan(table.x);
    const x0 = table.x;
    const pair = (x: number): string[] => [`${x},${table.y - 1}`, `${x},${table.y + table.h}`];
    expect(seats.slice(0, 2).map(key).sort()).toEqual(pair(x0).sort());
    expect(seats.slice(2, 4).map(key).sort()).toEqual(pair(x0 + 1).sort());
  });

  it('spreads standing room out: no two spots side by side, none next to a station or the front door (UI-20)', () => {
    const near = (a: { x: number; y: number }, b: { x: number; y: number }): boolean => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) <= 1;
    const stations = Object.values(SLOTS).flat();
    for (const [i, s] of STANDING.entries()) {
      for (const t of STANDING.slice(i + 1)) expect(near(s, t), `${s.x},${s.y} by ${t.x},${t.y}`).toBe(false);
      for (const t of stations) expect(near(s, t), `${s.x},${s.y} by a station at ${t.x},${t.y}`).toBe(false);
      expect(Math.abs(s.x - DOOR.x) + Math.abs(s.y - DOOR.y), `${s.x},${s.y} by the door`).toBeGreaterThanOrEqual(3);
    }
    expect(STANDING.length).toBeGreaterThanOrEqual(5);
  });

  it('seats 12 leads and at least 40 hired agents (plus standing room), all on distinct tiles', () => {
    expect(DESKS).toHaveLength(12);
    expect(HIRE_SEATS.length).toBeGreaterThanOrEqual(40);
    expect(HIRE_SEATS.length + STANDING.length).toBeGreaterThanOrEqual(48);
    const spots = [...HIRE_SEATS, ...STANDING, ...DESKS.map((d) => d.seat)];
    expect(new Set(spots.map(key)).size).toBe(spots.length);
  });

  it('never puts a station slot on a seat', () => {
    const seats = new Set([...HIRE_SEATS, ...STANDING, ...DESKS.map((d) => d.seat)].map(key));
    const work = Object.entries(SLOTS).filter(([name]) => !BREAK_SPOTS.includes(name as BreakSpot));
    for (const s of work.flatMap(([, v]) => v)) expect(seats.has(key(s)), key(s)).toBe(false);
  });

  it('blocks interior walls but leaves doorways open', () => {
    for (const w of FLOOR_WALLS[0]!) expect(GRID.blocked(w.x, w.y), key(w)).toBe(!w.door);
  });

  it('blocks the boss chair, and hangs the whiteboard over the planning spot', () => {
    expect(GRID.blocked(BOSS_SEAT.x, BOSS_SEAT.y)).toBe(true);
    const board = PLANNING!.board;
    const along = (s: { x: number; y: number }): number => (PLANNING!.side === 'left' ? s.y : s.x);
    for (const s of SLOTS.board) expect(along(s) >= board.from && along(s) < board.from + board.len).toBe(true);
    if (PLANNING!.side === 'left') for (const s of SLOTS.board) expect([s.x, s.face]).toEqual([1, 'left']);
  });

  it('puts each room sign on open floor inside the room (a wall plate hangs on its wall instead)', () => {
    for (const sign of ROOM_SIGNS.filter((s) => s.kind !== 'plate')) {
      const [x, y] = [Math.floor(sign.x), Math.floor(sign.y)];
      expect(GRID.blocked(x, y), sign.name).toBe(false);
      const room = MAIN.rooms.find((r) => r.name === sign.name)!;
      const inRoom = [room.rect, ...(room.more ?? [])].some((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
      expect(inRoom, sign.name).toBe(true);
    }
    expect(ROOM_SIGNS.length).toBeGreaterThanOrEqual(9);
  });

  it('fills seats in an order where early arrivals never block later ones', () => {
    const order = HIRE_SEATS.slice(0, 16);
    order.forEach((seat, i) => {
      const taken = new Set(order.slice(0, i).map(key));
      const grid = { ...GRID, blocked: (x: number, y: number) => GRID.blocked(x, y) || taken.has(`${x},${y}`) };
      expect(findPath(grid, DOOR, seat), key(seat)).not.toBeNull();
    });
  });
});

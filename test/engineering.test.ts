import { describe, expect, it } from 'vitest';
import { DESKS, FLOORS, GRID, PLANNING, SLOTS } from '../src/core/building';
import { DEFAULT_PIECES, MAIN_SHELL } from '../src/core/floors/main';
import type { Rect, Slot } from '../src/core/office';
import { Reservations } from '../src/core/reservations';
import { findPath } from '../src/core/path';
import { pieceRect, type PlacedPiece } from '../src/core/pieces';

const MAIN = FLOORS[0]!;
const roomRect = (name: string): Rect => MAIN.rooms.find((r) => r.name === name)!.rect;
const ENG = roomRect('Engineering');
const SERVER = roomRect('Server room');
const within = (r: Rect, x: number, y: number): boolean => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
const inEngineering = (p: PlacedPiece): boolean => within(ENG, p.x, p.y) && !within(SERVER, p.x, p.y);
/** The door from the spine, on Engineering's +x wall, and the tile inside it. */
const spineDoor = MAIN_SHELL.doorways.find((d) => d.x === ENG.x + ENG.w && d.y >= ENG.y && d.y < ENG.y + ENG.h)!;
const ENG_DOOR = { x: spineDoor.x - 1, y: spineDoor.y };
const overlaps = (a: Rect, b: Rect): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

describe('Engineering', () => {
  // The pods line up a tile off the left wall (ENG-07), so the back pod is reached round its end along that strip.
  it('keeps the aisles open: every desk is a short, direct walk from the spine door (round the server room for the back pod)', () => {
    for (const d of DESKS) {
      const path = findPath(GRID, ENG_DOOR, d.seat)!;
      const direct = Math.abs(d.seat.x - ENG_DOOR.x) + Math.abs(d.seat.y - ENG_DOOR.y);
      expect(path.length - 1, `${d.seat.x},${d.seat.y}`).toBeLessThanOrEqual(direct + 10);
    }
  });

  it('puts all twelve desks in Engineering, in three pods of four', () => {
    expect(DESKS).toHaveLength(12);
    for (const d of DESKS) expect(within(ENG, d.seat.x, d.seat.y), `${d.seat.x},${d.seat.y}`).toBe(true);
  });

  it('stands the planning spot along the tall left wall, under the planning wall, inside Engineering', () => {
    expect(PLANNING?.side).toBe('left');
    for (const s of SLOTS.board) {
      expect([s.x, s.face]).toEqual([1, 'left']);
      expect(within(ENG, s.x, s.y)).toBe(true);
    }
  });

  it('draws filing cabinets in whole two-tile units that never run into the next piece', () => {
    for (const c of DEFAULT_PIECES.filter((p) => p.kind === 'cabinet')) {
      const r = pieceRect(c);
      expect(Math.max(r.w, r.h) % 2, 'cabinet sprites are 1x2').toBe(0);
      for (const o of DEFAULT_PIECES.filter((p) => p !== c)) expect(overlaps(r, pieceRect(o)), o.kind).toBe(false);
    }
  });

  it('gives the terminal a standing console with its user clear of the aisle', () => {
    const t = DEFAULT_PIECES.find((p) => p.kind === 'terminal')!;
    expect(pieceRect(t)).toMatchObject({ w: 1, h: 2 });
    // Turned to face the spine side of the room, its users stand just left of it, facing right.
    for (const s of SLOTS.terminal) {
      expect(s.face).toBe('right');
      expect(s.x).toBe(t.x - 1);
    }
  });

  it('lets two agents check builds side by side at the terminal, each on a reachable slot of their own', () => {
    expect(SLOTS.terminal).toHaveLength(2);
    const [a, b] = SLOTS.terminal as [Slot, Slot];
    expect(Math.abs(a.x - b.x) + Math.abs(a.y - b.y)).toBe(1);
    const r = new Reservations(SLOTS, (x, y) => GRID.blocked(x, y));
    const claims = ['one', 'two'].map((who) => r.claim('terminal', who)!);
    expect(claims.every((c) => !c.waiting)).toBe(true);
    expect(new Set(claims.map((c) => `${c.slot.x},${c.slot.y}`)).size).toBe(2);
    for (const s of [a, b]) expect(findPath(GRID, ENG_DOOR, s), `${s.x},${s.y}`).not.toBeNull();
  });

  it('has a water cooler, a bin and some green of its own', () => {
    const eng = DEFAULT_PIECES.filter(inEngineering);
    for (const kind of ['cooler', 'recycleBins', 'plant'] as const) expect(eng.some((p) => p.kind === kind), kind).toBe(true);
  });

  it('has a single secure door into the server room, at least four racks and the cooling', () => {
    const doors = MAIN_SHELL.doorways.filter((d) => (d.x === SERVER.x - 1 && d.y >= SERVER.y && d.y < SERVER.y + SERVER.h) || (d.y === SERVER.y + SERVER.h && d.x >= SERVER.x - 1 && d.x < SERVER.x + SERVER.w));
    expect(doors).toHaveLength(1);
    const inside = MAIN.furniture.filter((f) => within(SERVER, f.rect.x, f.rect.y));
    expect(inside.filter((f) => f.kind === 'rack').length).toBeGreaterThanOrEqual(4);
    expect(inside.some((f) => f.kind === 'coolingCabinet')).toBe(true);
    expect(findPath(GRID, ENG_DOOR, { x: SERVER.x, y: doors[0]!.y })).not.toBeNull();
  });

  // Seen from the +x/+y side, a tall piece hides whatever shares its screen columns behind it (ENG: the lockers once hid the racks).
  // The staff lockers back onto the server room's front wall by the owner's choice, so they are allowed.
  it('stands nothing else tall in front of the server room on screen, so its racks and the people at them show', () => {
    const TALL = new Set(['cabinet', 'bookcase', 'shelf', 'fridge', 'vending', 'archiveRow', 'materialShelf', 'cooler']);
    const columns = (r: Rect): [number, number] => [r.x - (r.y + r.h), r.x + r.w - r.y];
    const [s0, s1] = columns(SERVER);
    for (const p of DEFAULT_PIECES.filter((q) => TALL.has(q.kind) && inEngineering(q))) {
      const r = pieceRect(p);
      const [c0, c1] = columns(r);
      const inFront = r.x + r.y > SERVER.x + SERVER.y && c0 < s1 && s0 < c1;
      expect(inFront, `${p.kind} at ${p.x},${p.y}`).toBe(false);
    }
  });

  it('sits the server room in the back corner by the spine', () => {
    expect(SERVER.y).toBe(ENG.y);
    expect(SERVER.x + SERVER.w).toBe(ENG.x + ENG.w);
  });
});

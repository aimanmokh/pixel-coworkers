import { describe, expect, it } from 'vitest';
import { AFFORDANCES, perchOf, pieceSpots, USE_STATIONS, useSlots, type UseStation } from '../src/core/affordances';
import { DESKS, DOOR, FLOORS, GRID, HIRE_SEATS, SLOTS, STANDING } from '../src/core/building';
import type { FurnitureKind, SlotStation } from '../src/core/office';
import { findPath } from '../src/core/path';
import { PIECES, type PieceKind } from '../src/core/pieces';
import { BREAKS, WORK_ROUTES } from '../src/core/routes';

const MAIN = FLOORS[0]!;
const key = (t: { x: number; y: number }): string => `${t.x},${t.y}`;
const inRect = (t: { x: number; y: number }, r: { x: number; y: number; w: number; h: number }): boolean =>
  t.x >= r.x && t.x < r.x + r.w && t.y >= r.y && t.y < r.y + r.h;
const roomOf = (t: { x: number; y: number }): string =>
  MAIN.rooms.find((r) => [r.rect, ...(r.more ?? [])].some((q) => inRect(t, q)))?.name ?? '';

/** Stations someone is sent to by a work route, a break, or the daily routine (arrival, coffee, boss). */
const ROUTINE: readonly SlotStation[] = ['coatrack', 'lockers', 'reception', 'coffee', 'boss', 'terminal', 'print', 'archive'];
const USED = new Set<SlotStation>([...WORK_ROUTES.flatMap((r) => r.to), ...BREAKS.flatMap((b) => b.steps.map((s) => s.station)), ...ROUTINE]);

/** Pieces that are pure dressing on purpose: plants, lamps, rugs, the logo wall, credenzas. */
const DRESSING = new Set<FurnitureKind>(['plant', 'planter', 'floorLamp', 'rug', 'logoWall', 'credenza', 'bookstack', 'coffeeTable', 'tvStand', 'podGlass', 'staffChair', 'bossChair', 'guestChair', 'glass', 'bench', 'pergola', 'umbrellaStand']);

describe('the affordance table', () => {
  it('gives every use station a look and a capacity', () => {
    for (const s of USE_STATIONS) {
      expect(AFFORDANCES[s].perPiece, s).toBeGreaterThan(0);
      expect(AFFORDANCES[s].kinds.length, s).toBeGreaterThan(0);
    }
  });

  it('sends someone to every use station, from work, a break or the daily routine', () => {
    for (const s of USE_STATIONS) expect(USED.has(s), s).toBe(true);
  });

  it('leaves no furniture on the default floor unused except deliberate dressing', () => {
    const owned = new Set<FurnitureKind>([
      ...USE_STATIONS.flatMap((s) => AFFORDANCES[s].kinds),
      ...(Object.entries(PIECES) as [PieceKind, (typeof PIECES)[PieceKind]][]).filter(([, p]) => p.station || p.seats).map(([k]) => k),
      'desk', 'deskBack', 'dogbed', 'tvStand',
    ]);
    const dead = [...new Set(MAIN.furniture.map((f) => f.kind))].filter((k) => !owned.has(k) && !DRESSING.has(k));
    expect(dead).toEqual([]);
  });

  it('puts every use spot on reachable open floor, never on a chair, desk seat, doorway or another station', () => {
    const kept = new Set([...HIRE_SEATS, ...STANDING, ...DESKS.map((d) => d.seat), ...MAIN.doorways].map(key));
    const seen = new Map<string, string>();
    for (const s of USE_STATIONS) {
      for (const t of SLOTS[s] ?? []) {
        expect(GRID.blocked(t.x, t.y), `${s} ${key(t)}`).toBe(false);
        expect(kept.has(key(t)), `${s} ${key(t)}`).toBe(false);
        expect(findPath(GRID, DOOR, t), `${s} ${key(t)}`).not.toBeNull();
        expect(seen.get(key(t)), `${s} ${key(t)}`).toBeUndefined();
        seen.set(key(t), s);
      }
    }
  });

  it('caps each piece at its capacity and skips tiles that cannot be stood on', () => {
    const r = { x: 5, y: 5, w: 4, h: 1 };
    expect(pieceSpots(AFFORDANCES.filing, r, () => true)).toHaveLength(2);
    expect(pieceSpots(AFFORDANCES.filing, r, (t) => t.x !== 5)[0]).toEqual({ x: 6, y: 6, face: 'up' });
    expect(pieceSpots(AFFORDANCES.brief, { x: 1, y: 1, w: 3, h: 1 }, () => true)).toEqual([]);
  });

  it('stands people at a bank of lockers on its door side, whichever way it is turned', () => {
    const along = (r: { x: number; y: number; w: number; h: number }) => pieceSpots(AFFORDANCES.lockers, r, () => true);
    expect(along({ x: 5, y: 5, w: 4, h: 1 }).map((s) => [s.x, s.y, s.face])).toEqual([[5, 6, 'up'], [6, 6, 'up'], [7, 6, 'up']]);
    expect(along({ x: 1, y: 5, w: 1, h: 4 }).map((s) => [s.x, s.y, s.face])).toEqual([[2, 5, 'left'], [2, 6, 'left'], [2, 7, 'left']]);
  });

  it('follows the furniture: a moved piece moves its spots', () => {
    const at = (x: number): readonly unknown[] => useSlots([{ kind: 'vending', rect: { x, y: 4, w: 1, h: 1 } }], () => true).vending!;
    expect(at(3)).not.toEqual(at(9));
  });

  it('puts the TV watchers on the sofa side facing the screen, and turns them round when they sit', () => {
    for (const t of SLOTS.tv ?? []) {
      expect(t.face).toBe('down');
      expect(perchOf(t).face).toBe('up');
      expect(perchOf(t).dy).toBeGreaterThan(0);
    }
  });

  it('gives every room on the default floor something to do', () => {
    const rooms = new Set(Object.values(SLOTS).flat().map(roomOf));
    for (const d of DESKS) rooms.add(roomOf(d.seat));
    for (const r of MAIN.rooms) if (!/corridor/i.test(r.name)) expect(rooms.has(r.name), r.name).toBe(true);
  });

  it('only sends people to stations that exist on the default floor', () => {
    for (const s of USED) expect(SLOTS[s as UseStation]?.length ?? 0, s).toBeGreaterThan(0);
  });
});

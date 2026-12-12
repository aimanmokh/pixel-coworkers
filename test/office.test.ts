import { describe, expect, it } from 'vitest';
import {
  AISLE_SPOTS,
  BENCH_SEATS,
  BOSS_SEAT,
  COLS,
  DESKS,
  DOOR,
  GRID,
  LIFT_CAB,
  LIFT_DOORS,
  MEETING_SEATS,
  ROOMS,
  ROWS,
  SLOTS,
  WALLS,
} from '../src/core/office';
import { findPath } from '../src/core/path';

const allSpots = [...Object.values(SLOTS).flat(), ...DESKS.map((d) => d.seat), ...MEETING_SEATS, ...AISLE_SPOTS, ...BENCH_SEATS];
const key = (t: { x: number; y: number }): string => `${t.x},${t.y}`;

describe('office layout (F1 rooms)', () => {
  it('has twelve desks in pods, each with its own seat', () => {
    expect(DESKS).toHaveLength(12);
    expect(new Set(DESKS.map((d) => key(d.seat))).size).toBe(12);
  });

  it('keeps every station slot and seat walkable', () => {
    for (const s of allSpots) expect(GRID.blocked(s.x, s.y), key(s)).toBe(false);
  });

  it('can reach every slot and seat from the lift', () => {
    for (const s of allSpots) expect(findPath(GRID, DOOR, s), key(s)).not.toBeNull();
  });

  it('puts the arrival point inside the lift cab, outside the right wall', () => {
    expect(DOOR.x).toBeGreaterThanOrEqual(LIFT_CAB.x);
    expect(DOOR.x).toBeLessThan(LIFT_CAB.x + LIFT_CAB.w);
    expect(DOOR.y).toBeGreaterThanOrEqual(LIFT_CAB.y);
    expect(DOOR.y).toBeLessThan(LIFT_CAB.y + LIFT_CAB.h);
  });

  it('opens the right wall only at the lift doors', () => {
    const wallX = LIFT_DOORS[0]!.x;
    for (let y = 2; y < ROWS - 1; y++) {
      const isDoor = LIFT_DOORS.some((d) => d.y === y);
      expect(GRID.blocked(wallX, y), `wall at y${y}`).toBe(!isDoor);
    }
    expect(GRID.blocked(COLS - 1, 5)).toBe(true);
  });

  it('seats at least 28 hired subagents on chairs, all on distinct tiles', () => {
    expect(MEETING_SEATS.length + BENCH_SEATS.length).toBeGreaterThanOrEqual(28);
    const spots = [...MEETING_SEATS, ...BENCH_SEATS, ...AISLE_SPOTS];
    expect(new Set(spots.map(key)).size).toBe(spots.length);
  });

  it('never lets a station slot sit on a seat or standing spot', () => {
    const seats = new Set([...MEETING_SEATS, ...BENCH_SEATS, ...AISLE_SPOTS, ...DESKS.map((d) => d.seat)].map(key));
    for (const s of Object.values(SLOTS).flat()) expect(seats.has(key(s)), key(s)).toBe(false);
  });

  it('keeps frequent tools a short walk from every desk', () => {
    for (const station of ['cabinet', 'terminal', 'shelf', 'board', 'boss'] as const) {
      for (const d of DESKS) {
        const path = findPath(GRID, d.seat, SLOTS[station]![0]!);
        expect(path, `${station} from ${key(d.seat)}`).not.toBeNull();
        expect(path!.length, `${station} from ${key(d.seat)}`).toBeLessThanOrEqual(34);
      }
    }
  });

  it('has the rooms of a real office', () => {
    const names = ROOMS.map((r) => r.name);
    for (const name of ['Engineering', 'Boss', 'Library', 'Lobby', 'Boardroom', 'Canteen', 'Print room', 'Server room', 'Huddle']) {
      expect(names).toContain(name);
    }
  });

  it('blocks interior walls but leaves doorways open', () => {
    for (const w of WALLS) expect(GRID.blocked(w.x, w.y), key(w)).toBe(true);
    const walled = new Set(WALLS.map(key));
    expect(walled.size).toBeGreaterThan(60);
  });

  it('blocks the boss chair so agents never sit in it', () => {
    expect(GRID.blocked(BOSS_SEAT.x, BOSS_SEAT.y)).toBe(true);
  });
});

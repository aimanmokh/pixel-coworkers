import { describe, expect, it } from 'vitest';
import { DESKS, DOOR, FLOORS, GRID, HIRE_SEATS, levelOf, SLOTS, STANDING } from '../src/core/building';
import type { SlotStation } from '../src/core/office';
import { findPath } from '../src/core/path';

const key = (t: { x: number; y: number }): string => `${t.x},${t.y}`;

describe('Bullpen Tower', () => {
  it('has three storeys: ground, F1 and F2', () => {
    expect(FLOORS.map((f) => f.level)).toEqual([0, 1, 2]);
  });

  it('enters from the street on the ground floor', () => {
    expect(levelOf(DOOR)).toBe(0);
    expect(GRID.blocked(DOOR.x, DOOR.y)).toBe(false);
  });

  it('gives every station exactly one floor', () => {
    const stations: SlotStation[] = ['cabinet', 'terminal', 'shelf', 'board', 'boss', 'mail', 'archive', 'kiosk', 'print', 'studio', 'coffee', 'coatrack'];
    for (const s of stations) {
      expect(SLOTS[s]?.length, s).toBeGreaterThan(0);
      expect(new Set(SLOTS[s]!.map(levelOf)).size, s).toBe(1);
    }
  });

  it('reaches every desk, station, seat and standing spot from the street, using the lift', () => {
    const spots = [...Object.values(SLOTS).flat(), ...DESKS.map((d) => d.seat), ...HIRE_SEATS, ...STANDING];
    for (const s of spots) expect(findPath(GRID, DOOR, s), `${key(s)} (floor ${levelOf(s)})`).not.toBeNull();
  });

  it('keeps the everyday stations on the desks floor', () => {
    const deskLevel = levelOf(DESKS[0]!.seat);
    for (const s of ['cabinet', 'terminal', 'shelf', 'board', 'boss'] as const) expect(levelOf(SLOTS[s][0]!), s).toBe(deskLevel);
  });

  it('seats at least 12 leads and 60 hired agents, all on distinct tiles', () => {
    expect(DESKS.length).toBeGreaterThanOrEqual(12);
    expect(HIRE_SEATS.length).toBeGreaterThanOrEqual(60);
    expect(new Set([...HIRE_SEATS, ...STANDING].map(key)).size).toBe(HIRE_SEATS.length + STANDING.length);
  });

  it('routes a trip to another floor through the lift', () => {
    const path = findPath(GRID, DOOR, SLOTS.studio[0]!)!;
    const levels = path.map(levelOf);
    expect(levels.at(-1)).toBe(2);
    expect(levels).toContain(0);
  });
});

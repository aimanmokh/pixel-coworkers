import { describe, expect, it } from 'vitest';
import { AISLE_SPOTS, ANNEX_SEATS, BOSS_SEAT, DESKS, DOOR, GRID, MEETING_SEATS, SLOTS } from '../src/core/office';
import { findPath } from '../src/core/path';

const allSpots = [...Object.values(SLOTS).flat(), ...DESKS.map((d) => d.seat), ...MEETING_SEATS, ...AISLE_SPOTS, ...ANNEX_SEATS];

describe('office layout', () => {
  it('has six desks with unique seats', () => {
    expect(DESKS).toHaveLength(6);
    expect(new Set(DESKS.map((d) => `${d.seat.x},${d.seat.y}`)).size).toBe(6);
  });

  it('keeps every station slot and seat walkable', () => {
    for (const s of allSpots) expect(GRID.blocked(s.x, s.y), `${s.x},${s.y}`).toBe(false);
  });

  it('can reach every slot and seat from the door', () => {
    for (const s of allSpots) expect(findPath(GRID, DOOR, s), `${s.x},${s.y}`).not.toBeNull();
  });

  it('seats at least 40 hired subagents on chairs, all on distinct tiles', () => {
    expect(MEETING_SEATS.length + ANNEX_SEATS.length).toBeGreaterThanOrEqual(40);
    const spots = [...MEETING_SEATS, ...ANNEX_SEATS, ...AISLE_SPOTS];
    expect(new Set(spots.map((s) => `${s.x},${s.y}`)).size).toBe(spots.length);
  });

  it('blocks the boss chair so agents never sit in it', () => {
    expect(GRID.blocked(BOSS_SEAT.x, BOSS_SEAT.y)).toBe(true);
  });
});

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DEFAULT_PIECES, MAIN, MAIN_SHELL } from '../src/core/floors/main';
import { PIECES, expandPiece, type PlacedPiece } from '../src/core/pieces';
import { planFromPieces } from '../src/core/plan-derive';

const key = (s: { x: number; y: number; face?: string }): string => `${s.x},${s.y},${s.face}`;
const sorted = (a: readonly { x: number; y: number; face?: string }[]): string[] => a.map(key).sort();

/** The office as it was hand-listed before furniture owned its slots. */
const BEFORE = JSON.parse(readFileSync(new URL('../fixtures/default-plan.json', import.meta.url), 'utf8')) as {
  slots: Record<string, string[]>;
  desks: string[];
  seats: string[];
  furniture: number;
};

describe('the default office, derived from its pieces', () => {
  it('has the same station slots as the hand-listed plan', () => {
    for (const [station, slots] of Object.entries(BEFORE.slots)) {
      expect(sorted((MAIN.slots as Record<string, readonly { x: number; y: number }[]>)[station] ?? []), station).toEqual(slots);
    }
  });

  it('has the same desks, hire seats and furniture count', () => {
    expect(sorted(MAIN.desks.map((d) => d.seat))).toEqual(BEFORE.desks);
    expect(sorted(MAIN.seats)).toEqual(BEFORE.seats);
    expect(MAIN.furniture.filter((f) => f.kind !== 'whiteboard')).toHaveLength(BEFORE.furniture);
  });

  it('keeps each station\'s favourite slot first', () => {
    expect(key(MAIN.slots.board![0]!)).toBe('15,2,up');
    expect(key(MAIN.slots.cabinet![0]!)).toBe('2,9,left');
    expect(key(MAIN.slots.coffee![0]!)).toBe('3,20,up');
    expect(MAIN.slots.studio!.map((s) => s.x)).toEqual([34, 38, 33, 37, 35, 39]);
  });

  it('numbers desks in order and gives the boss a chair behind the boss desk', () => {
    expect(MAIN.furniture.filter((f) => f.kind === 'desk').map((f) => f.desk)).toEqual(MAIN.desks.map((_, i) => i));
    const chair = MAIN.furniture.find((f) => f.kind === 'bossChair')!;
    expect(chair.rect).toMatchObject({ x: 27, y: 5 });
  });

  it('fills the meeting rooms before the canteen and the terrace', () => {
    const firstCanteen = MAIN.seats.findIndex((s) => s.x <= 12 && (s.y === 21 || s.y === 23));
    const lastBoard = MAIN.seats.reduce((n, s, i) => (s.x >= 29 && s.y >= 20 && s.y <= 23 ? i : n), -1);
    expect(lastBoard).toBeLessThan(firstCanteen);
  });
});

describe('pieces carry their own slots', () => {
  const at = (p: PlacedPiece, dx: number, dy: number): PlacedPiece => ({ ...p, x: p.x + dx, y: p.y + dy });

  it('moves a coffee counter\'s slots with it', () => {
    const coffee = DEFAULT_PIECES.find((p) => p.kind === 'coffee')!;
    const here = expandPiece(coffee);
    const there = expandPiece(at(coffee, 3, -2));
    expect(there.slots.coffee!.map(key)).toEqual(here.slots.coffee!.map((s) => key({ ...s, x: s.x + 3, y: s.y - 2 })));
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
  });

  it('puts the boss chair and the reporting spots around the boss desk', () => {
    const boss = expandPiece({ kind: 'bossDesk', x: 10, y: 10 });
    expect(boss.furniture.map((f) => f.kind)).toEqual(['bossDesk', 'bossChair']);
    expect(boss.slots.boss!.map(key)).toEqual(['11,11,up', '10,11,up', '12,11,up']);
  });

  it('interleaves the slots of two pieces of the same station', () => {
    const plan = planFromPieces(MAIN_SHELL, [
      ...DEFAULT_PIECES.filter((p) => p.kind !== 'arcade'),
      { kind: 'arcade', x: 1, y: 26 },
      { kind: 'arcade', x: 3, y: 26 },
    ]);
    expect(plan.slots.arcade!.map(key)).toEqual(['1,27,up', '3,27,up']);
  });

  it('lets a room\'s floor be repainted', () => {
    const plan = planFromPieces(MAIN_SHELL, DEFAULT_PIECES, { Library: 'iso-floor-oak' });
    expect(plan.rooms.find((r) => r.name === 'Library')!.floor).toBe('iso-floor-oak');
    expect(plan.rooms.find((r) => r.name === 'Engineering')!.floor).toBe('iso-floor-carpet-sage');
  });

  it('lists a preview sprite and a default size for every placeable kind', () => {
    for (const [kind, spec] of Object.entries(PIECES)) {
      expect(spec.sizes.length, kind).toBeGreaterThan(0);
      expect(spec.label.length, kind).toBeGreaterThan(0);
    }
  });
});

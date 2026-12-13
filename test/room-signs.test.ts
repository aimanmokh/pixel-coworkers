import { describe, expect, it } from 'vitest';
import { GRID } from '../src/core/building';
import type { FloorPlan } from '../src/core/floorplan';
import { MAIN } from '../src/core/floors/main';
import { PLATE_ADVANCE, PLATE_FOOT, PLATE_GLYPH, plateLines, plateSize } from '../src/core/room-plates';
import { hides, occluders, STAND_PX, CHAIR_PX, WALL_PX } from '../src/core/room-sign-cover';
import { GLYPH_PX, MIN_SIGN_TILES, roomAt, roomSigns, type RoomSign } from '../src/core/room-signs';
import type { Furniture, FurnitureKind } from '../src/core/office';
import { PIECES } from '../src/core/pieces';
import { canShowThrough, TALL_PX } from '../src/web/iso-fade';
import { riseAbove } from '../src/web/atlas';
import { chairFamily, furnitureSprite } from '../src/web/iso-furniture';
import { tileAt } from '../src/web/iso-proj';
import { LOW_WALL_H } from '../src/web/iso-walls';
import { GLYPH_H } from '../src/web/pixel-font';
import { signPixels } from '../src/web/room-decals';
import { TINY_ADVANCE, TINY_H } from '../src/web/tiny-font';

const signs = roomSigns(MAIN, GRID.blocked);
const byName = new Map(signs.map((s) => [s.name, s]));

/** Tiles under anything: furniture of any kind (rugs too) and every chair. */
function takenAt(plan: FloorPlan, x: number, y: number): boolean {
  const inRect = (r: { x: number; y: number; w: number; h: number }): boolean => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
  return plan.furniture.some((f) => inRect(f.rect)) || [...plan.seats, ...plan.desks.map((d) => d.seat)].some((s) => s.x === x && s.y === y);
}

/** Every reason a floor pixel of a sign is not clear: off its room, on furniture, a wall, or behind something on screen. */
function faults(plan: FloorPlan, sign: RoomSign, blocked: (x: number, y: number) => boolean): string[] {
  const all = occluders(plan);
  const out: string[] = [];
  for (const [sx, sy] of signPixels(sign)) {
    const [x, y] = tileAt(sx + 0.5, sy + 0.5);
    const [tx, ty] = [Math.floor(x), Math.floor(y)];
    if (roomAt(plan, tx, ty) !== sign.name) out.push(`${sx},${sy} off the room at ${tx},${ty}`);
    else if (takenAt(plan, tx, ty) || blocked(tx, ty)) out.push(`${sx},${sy} on furniture or wall at ${tx},${ty}`);
    else if (all.some((o) => hides(o, x, y))) out.push(`${sx},${sy} behind ${JSON.stringify(all.find((o) => hides(o, x, y)))}`);
  }
  return out;
}

/** Points of a wall plate (its foot line, bottom to top) that something stands in front of. */
function plateFaults(plan: FloorPlan, sign: RoomSign): string[] {
  const { w, h } = plateSize(sign.name);
  const all = occluders(plan);
  const foot = sign.foot ?? PLATE_FOOT;
  const out: string[] = [];
  for (let s = -w / 32; s <= w / 32 + 1e-9; s += w / 256) {
    const [x, y] = sign.axis === 'x' ? [sign.x + s, sign.y] : [sign.x, sign.y + s];
    for (const z of [foot, foot + h]) if (all.some((o) => hides({ ...o, px: o.px - z }, x, y))) out.push(`${x},${y} z${z}`);
  }
  return out;
}

describe('room names on the floor (UI-04, PPL-03)', () => {
  it('labels every room big enough, and no corridor, terrace or small room', () => {
    expect([...byName.keys()].sort()).toEqual(['Archive', 'Boardroom', 'Boss', 'Canteen', 'Engineering', 'Game lounge', 'Library', 'Lobby', 'Mail & print', 'Studio']);
    for (const small of ['Server room', 'Terrace', 'Corridor']) expect(byName.has(small), small).toBe(false);
  });

  for (const sign of signs.filter((s) => s.kind !== 'plate')) {
    it(`${sign.name}: no letter lies off its own open floor, or under or behind furniture, a chair, a wall or the facade`, () => {
      expect(signPixels(sign).length).toBeGreaterThan(20);
      expect(faults(MAIN, sign, GRID.blocked)).toEqual([]);
    });
  }

  for (const sign of signs.filter((s) => s.kind === 'plate')) {
    it(`${sign.name}: its wall plate hangs where nothing stands in front of it`, () => {
      expect(plateFaults(MAIN, sign)).toEqual([]);
    });
  }

  it('reads big where a room has the floor for it (Lobby, Canteen)', () => {
    for (const name of ['Lobby', 'Canteen']) expect(byName.get(name)!.scale, name).toBe(2);
  });

  it('matches the fonts and walls it measures against', () => {
    expect(GLYPH_PX).toBe(GLYPH_H);
    expect([PLATE_ADVANCE, PLATE_GLYPH]).toEqual([TINY_ADVANCE, TINY_H]);
    expect(WALL_PX).toBeGreaterThanOrEqual(LOW_WALL_H);
  });

  it('counts every piece at least as tall as its art', () => {
    const kinds = new Map<string, Furniture>(MAIN.furniture.map((f) => [`${f.kind}:${f.rect.w}x${f.rect.h}`, f]));
    for (const f of kinds.values()) {
      const sprite = furnitureSprite(f);
      if (!sprite) continue;
      expect(STAND_PX[f.kind] ?? 42, `${f.kind} (${sprite})`).toBeGreaterThanOrEqual(riseAbove(sprite));
    }
    for (const room of MAIN.rooms) expect(CHAIR_PX, room.name).toBeGreaterThanOrEqual(riseAbove(chairFamily(room)));
  });

  it('lists every catalogue piece in every size, at least as tall as its art, the bench included', () => {
    // The front desk, feature wall, mail desk, bench, display and umbrellas of the interior pass are measured, not defaulted.
    for (const kind of ['reception', 'logoWall', 'mailDesk', 'bench', 'tvStand', 'umbrellaStand', 'lockers'] as const) {
      expect(STAND_PX[kind], `${kind} has no STAND_PX entry`).toBeDefined();
    }
    for (const [kind, spec] of Object.entries(PIECES)) {
      for (const [w, h] of spec.sizes) {
        const sprite = kind === 'bench' ? 'iso-bench' : furnitureSprite({ kind: kind as FurnitureKind, rect: { x: 0, y: 0, w, h } });
        if (!sprite) continue;
        expect(STAND_PX[kind as FurnitureKind] ?? 42, `${kind} ${w}x${h} (${sprite})`).toBeGreaterThanOrEqual(riseAbove(sprite));
      }
    }
  });

  it('never shows anyone through the logo wall, however tall it stands (FRONT-07)', () => {
    expect(STAND_PX.logoWall!).toBeGreaterThanOrEqual(TALL_PX);
    expect(canShowThrough('logoWall', STAND_PX.logoWall!)).toBe(false);
    expect(canShowThrough('bookcase', STAND_PX.bookcase!)).toBe(true);
  });

  it('skips rooms under the size limit', () => {
    expect(MIN_SIGN_TILES).toBe(25);
  });
});

/** A bare 8 x 8 room in a 10 x 10 footprint: a wall on its left with a door, a wall along its front. */
function bareRoom(name: string, furniture: readonly Furniture[]): FloorPlan {
  return {
    level: 1,
    name: 'test',
    rooms: [{ name, rect: { x: 1, y: 1, w: 8, h: 8 }, floor: 'iso-floor-oak', colour: '#c6a475' }],
    outline: [{ x: 0, y: 0, w: 10, h: 10 }],
    wallRuns: [
      { x: 0, y: 0, len: 10, axis: 'y', kind: 'wall' },
      { x: 1, y: 9, len: 8, axis: 'x', kind: 'wall' },
    ],
    doorways: [{ x: 0, y: 4 }, { x: 0, y: 5 }],
    furniture,
    slots: {},
    desks: [],
    seats: [],
    standing: [],
    windows: [],
  };
}
const open = (): boolean => false;
/** Single bookshelves on every tile of these columns, front to back. */
const shelves = (xs: readonly number[]): Furniture[] => xs.flatMap((x) => [1, 2, 3, 4, 5, 6, 7, 8].map((y) => ({ kind: 'shelf' as const, rect: { x, y, w: 1, h: 1 } })));
const only = (plan: FloorPlan): RoomSign => roomSigns(plan, open)[0]!;

describe('room names fall back when the floor is full (PPL-03, FRONT-06)', () => {
  it('uses the big letters on open floor', () => {
    const plan = bareRoom('Den', []);
    expect([only(plan).kind, only(plan).scale]).toEqual(['floor', 2]);
    expect(faults(plan, only(plan), open)).toEqual([]);
  });

  it('drops to small letters when the big ones do not fit', () => {
    const plan = bareRoom('Meeting room', []);
    expect([only(plan).kind, only(plan).scale]).toEqual(['floor', 1]);
    expect(faults(plan, only(plan), open)).toEqual([]);
  });

  it('drops to two tiny lines when only a corner is clear', () => {
    const plan = bareRoom('Meeting room', [...shelves([6, 7]), { kind: 'shelf', rect: { x: 2, y: 4, w: 1, h: 1 } }]);
    expect(only(plan).kind).toBe('tiny');
    expect(faults(plan, only(plan), open)).toEqual([]);
  });

  it('hangs a plate on a wall by the door when no floor is clear, with nothing in front of it', () => {
    const plan = bareRoom('Den', shelves([3, 4, 5, 6, 7, 8]));
    const sign = only(plan);
    expect(sign.kind).toBe('plate');
    expect(Math.hypot(sign.x - 0.72, sign.y - 5)).toBeLessThan(3);
    expect(plateFaults(plan, sign)).toEqual([]);
  });

  it('splits a plate or tiny name into short lines', () => {
    expect(plateLines('Mail & print')).toEqual(['MAIL &', 'PRINT']);
    expect(plateLines('Game lounge')).toEqual(['GAME', 'LOUNGE']);
    expect(plateLines('Archive')).toEqual(['ARCHIVE']);
  });
});

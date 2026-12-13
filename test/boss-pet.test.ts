import { describe, expect, it } from 'vitest';
import { GRID } from '../src/core/building';
import { findPath, type Tile } from '../src/core/path';
import { pickAction, promptText, type Surroundings } from '../src/web/boss-interact';
import { OfficeDog } from '../src/web/dog';
import { petHearts } from '../src/web/dog-hearts';

const base: Surroundings = { tile: { x: 10, y: 10 }, people: [], seat: { x: 2, y: 2 }, slots: {} };

describe('E: pet dog', () => {
  it('offers to pet the dog within reach, diagonals included, and not from two tiles away', () => {
    expect(pickAction({ ...base, dog: { x: 11, y: 11 } })).toEqual({ kind: 'pet' });
    expect(pickAction({ ...base, dog: { x: 10, y: 10 } })).toEqual({ kind: 'pet' });
    expect(pickAction({ ...base, dog: { x: 12, y: 10 } })).toBeNull();
  });

  it('puts people first, then the dog, then the chair, then the furniture', () => {
    const dog = { x: 10, y: 9 };
    const person = { sid: 'ada', tile: { x: 11, y: 10 }, waiting: false };
    expect(pickAction({ ...base, dog, people: [person] })).toEqual({ kind: 'talk', sid: 'ada' });
    expect(pickAction({ ...base, dog, people: [{ ...person, waiting: true }] })).toEqual({ kind: 'answer', sid: 'ada' });
    expect(pickAction({ ...base, dog, seat: { x: 10, y: 11 } })).toEqual({ kind: 'pet' });
    expect(pickAction({ ...base, dog, slots: { coffee: [{ x: 10, y: 10, face: 'up' }] } })).toEqual({ kind: 'pet' });
  });

  it('words the prompt', () => {
    expect(promptText({ kind: 'pet' })).toBe('E: pet dog');
  });
});

/** An open tile (all eight neighbours free), and another open one at least `far` steps away, a short walk from it. */
function openTiles(far: number): { a: Tile; b: Tile } {
  const open: Tile[] = [];
  for (let y = 1; y < GRID.h - 1; y++) {
    for (let x = 1; x < GRID.w - 1; x++) {
      const clear = [-1, 0, 1].every((dy) => [-1, 0, 1].every((dx) => !GRID.blocked(x + dx, y + dy)));
      if (clear) open.push({ x, y });
    }
  }
  for (const a of open) {
    const walk = (t: Tile): number => findPath(GRID, a, t)?.length ?? Infinity;
    const b = open.find((t) => Math.abs(t.x - a.x) + Math.abs(t.y - a.y) >= far && walk(t) <= far + 4);
    if (b) return { a, b };
  }
  throw new Error('no open floor');
}

const centre = (t: Tile): { x: number; y: number } => ({ x: t.x + 0.5, y: t.y + 0.5 });
const gap = (dog: OfficeDog, p: { x: number; y: number }): number => Math.hypot(dog.x - p.x, dog.y - p.y);

/** A dog sitting just right of the boss, petted at t = 0. */
function petted(): { dog: OfficeDog; boss: { x: number; y: number }; b: Tile } {
  const { a, b } = openTiles(6);
  const dog = new OfficeDog();
  const boss = centre(a);
  Object.assign(dog, { x: boss.x + 1, y: boss.y, state: 'walk' });
  dog.pet(0, boss);
  return { dog, boss, b };
}

function run(dog: OfficeDog, from: number, ms: number, boss?: { x: number; y: number }, needsYou?: { id: string; tile: Tile }): number {
  let t = from;
  for (let i = 0; i < ms / 50; i++) dog.update(0.05, (t += 50), [], needsYou, boss);
  return t;
}

describe('petting the office dog', () => {
  it('wakes it, turns it to the boss and makes it sit and wag for about 4 s', () => {
    const dog = new OfficeDog();
    expect(dog.state).toBe('sleep');
    const boss = { x: dog.x - 1, y: dog.y };
    dog.pet(1000, boss);
    expect(dog.state).toBe('sit');
    expect(dog.dir).toBe('left');
    expect(dog.pets).toBe(1);
    expect(dog.petAt).toBe(1000);
    const at = { x: dog.x, y: dog.y };
    run(dog, 1000, 3800, boss);
    expect(dog.state).toBe('sit');
    expect({ x: dog.x, y: dog.y }).toEqual(at);
  });

  it('then follows the boss at heel, about a tile behind', () => {
    const { dog, b } = petted();
    let t = run(dog, 0, 4100, centre({ x: Math.floor(dog.x) - 1, y: Math.floor(dog.y) }));
    expect(dog.following(t)).toBe(true);
    const far = centre(b);
    t = run(dog, t, 8000, far);
    expect(dog.state).toBe('sit');
    expect(gap(dog, far)).toBeLessThanOrEqual(1.5);
    expect(gap(dog, far)).toBeGreaterThan(0.5);
  });

  it('stays put while the boss shuffles within a tile and a half', () => {
    const { dog, b } = petted();
    const far = centre(b);
    let t = run(dog, 0, 12_000, far);
    expect(dog.state).toBe('sit');
    const at = { x: dog.x, y: dog.y };
    t = run(dog, t, 1000, { x: far.x + 0.4, y: far.y });
    expect({ x: dog.x, y: dog.y }).toEqual(at);
    expect(dog.state).toBe('sit');
  });

  it('stops following after about 20 s and goes back to its routine', () => {
    const { dog, boss } = petted();
    const t = run(dog, 0, 4000 + 20_500, boss);
    expect(dog.following(t)).toBe(false);
    run(dog, t, 3000, boss);
    expect(dog.state).not.toBe('sit');
  });

  it('stops following when the boss leaves the mode', () => {
    const { dog } = petted();
    const t = run(dog, 0, 5000);
    expect(dog.following(t)).toBe(false);
  });

  it('still goes to sit with someone who waits on you while following', () => {
    const { dog, boss, b } = petted();
    let t = run(dog, 0, 5000, boss);
    const who = { id: 'ada', tile: b };
    t = run(dog, t, 10_000, boss, who);
    expect(dog.state).toBe('sit');
    expect(gap(dog, centre(b))).toBeLessThanOrEqual(1.01);
    expect(dog.following(t)).toBe(true);
  });
});

describe('hearts over a petted dog', () => {
  it('float up and fade, then are gone after about 1.2 s', () => {
    const early = petHearts(100);
    const later = petHearts(700);
    expect(early.length).toBeGreaterThan(0);
    const first = (h: ReturnType<typeof petHearts>) => h[0]!;
    expect(first(later).dy).toBeLessThan(first(early).dy);
    expect(first(later).alpha).toBeLessThan(first(early).alpha);
    expect(petHearts(-1)).toEqual([]);
    expect(petHearts(1700)).toEqual([]);
  });
});

import { afterEach, describe, expect, it } from 'vitest';
import { DOOR, FLOORS, insideFloor } from '../src/core/building';
import { bossGround } from '../src/web/boss-ground';
import { OfficeDog } from '../src/web/dog';
import { FAR_PAVEMENT, KERB_Y, PAVEMENT, ROAD } from '../src/web/street-layout';
import { resetSite, SITES } from './helpers/sites';

afterEach(resetSite);

type At = { x: number; y: number };
const inside = (p: At): boolean => insideFloor(Math.floor(p.x), Math.floor(p.y));
const gap = (a: At, b: At): number => Math.hypot(a.x - b.x, a.y - b.y);

function run(dog: OfficeDog, from: number, ms: number, boss: At | undefined, each?: () => void): number {
  let t = from;
  for (let i = 0; i < ms / 50; i++) {
    dog.update(0.05, (t += 50), [], undefined, boss);
    each?.();
  }
  return t;
}

/** A dog petted just inside the street door, with the boss. */
function petted(laneShut?: (x: number, y: number) => boolean): OfficeDog {
  const dog = new OfficeDog(laneShut);
  Object.assign(dog, { x: DOOR.x + 0.5, y: DOOR.y - 0.5, state: 'walk' });
  dog.pet(0, { x: DOOR.x + 0.5, y: DOOR.y - 1.5 });
  return dog;
}

const OFFICES = SITES.filter((s) => s.name !== 'template blank').map((s) => [s.name, s] as const);

describe.each(OFFICES)('the petted dog outside: %s', (_name, site) => {
  const boss = (): At => ({ x: DOOR.x + 0.5, y: PAVEMENT.to + 0.5 });

  it('follows the boss out of the door, over ground the boss may walk, and back in', () => {
    site.apply();
    const dog = petted();
    const { passable } = bossGround();
    let t = run(dog, 0, 12_000, boss(), () => {
      if (!inside(dog)) expect(passable(Math.floor(dog.x), Math.floor(dog.y))).toBe(true);
    });
    expect(inside(dog)).toBe(false);
    expect(gap(dog, boss())).toBeLessThanOrEqual(1.6);
    t = run(dog, t, 8000, { x: DOOR.x + 0.5, y: DOOR.y - 0.5 });
    expect(gap(dog, { x: DOOR.x + 0.5, y: DOOR.y - 0.5 })).toBeLessThanOrEqual(1.6);
    expect(dog.following(t)).toBe(true);
  });

  it('walks home to bed when the follow runs out outside', () => {
    site.apply();
    const dog = petted();
    const t = run(dog, 0, 24_500, boss());
    expect(dog.following(t)).toBe(false);
    expect(inside(dog)).toBe(false);
    run(dog, t, 30_000, boss());
    const bed = FLOORS[0]!.furniture.find((f) => f.kind === 'dogbed')?.rect;
    expect(inside(dog)).toBe(true);
    expect(dog.state).toBe('sleep');
    if (bed) expect(gap(dog, { x: bed.x + 0.5, y: bed.y + 0.5 })).toBeLessThan(0.01);
  });
});

describe('the dog at the zebra', () => {
  it('waits at the kerb while a vehicle drives over', () => {
    let shut = true;
    const dog = petted((_x, y) => shut && y >= ROAD.from && y <= ROAD.to);
    const over = { x: DOOR.x + 0.5, y: FAR_PAVEMENT.to + 0.5 };
    const t = run(dog, 0, 12_000, over);
    expect(Math.floor(dog.y)).toBe(KERB_Y);
    shut = false;
    run(dog, t, 5000, over);
    expect(gap(dog, over)).toBeLessThanOrEqual(1.6);
  });
});

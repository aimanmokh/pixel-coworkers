import { describe, expect, it } from 'vitest';
import type { Tile } from '../src/core/path';
import { bossSideSpot, nextVisit } from '../src/web/boss-visit';

const at = (x: number, y: number): Tile => ({ x, y });
const same = (a: Tile, b: Tile): boolean => a.x === b.x && a.y === b.y;
const steps = (a: Tile, b: Tile): number => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

/** An open 12x12 floor with walls round the edge; `taken` holds people (and the boss). */
function floor(taken: Tile[] = []) {
  const blocked = (t: Tile): boolean => t.x <= 0 || t.y <= 0 || t.x >= 11 || t.y >= 11;
  const isTaken = (t: Tile): boolean => taken.some((o) => same(o, t));
  return { blocked, taken: isTaken };
}

describe('where an agent stands to see the boss on foot', () => {
  it('a free tile right next to the boss, facing them', () => {
    const boss = at(5, 5);
    const f = floor([boss]);
    const spot = bossSideSpot(boss, at(5, 9), f.blocked, f.taken)!;
    expect(steps(spot, boss)).toBe(1);
    expect(spot).toEqual({ x: 5, y: 6, face: 'up' });
  });

  it('never on the boss, a wall, someone else or a no-wait tile', () => {
    const boss = at(1, 1);
    const noWait = at(2, 1);
    const f = floor([boss, at(1, 2)]);
    const spot = bossSideSpot(boss, at(5, 5), f.blocked, (t) => f.taken(t) || same(t, noWait))!;
    expect(f.blocked(spot) || f.taken(spot) || same(spot, noWait)).toBe(false);
  });

  it('several people fan out round the boss, one to a tile, then queue further out, and leave the boss a way out', () => {
    const boss = at(5, 5);
    const people: Tile[] = [boss];
    for (let i = 0; i < 6; i++) {
      const f = floor(people);
      const spot = bossSideSpot(boss, at(5, 10), f.blocked, f.taken);
      expect(spot).not.toBeNull();
      expect(people.some((p) => same(p, spot!))).toBe(false);
      people.push(spot!);
    }
    expect(people.slice(1, 4).every((p) => steps(p, boss) === 1)).toBe(true);
    expect(people.slice(4).some((p) => steps(p, boss) === 1)).toBe(false);
    const faceOk = (p: Tile & { face?: string }): boolean => p.face !== undefined;
    expect(people.slice(1).every(faceOk)).toBe(true);
  });

  it('turns to face the boss from wherever it stands', () => {
    const boss = at(5, 5);
    const f = floor([boss, at(5, 6)]);
    expect(bossSideSpot(boss, at(1, 5), f.blocked, f.taken)).toEqual({ x: 4, y: 5, face: 'right' });
  });
});

describe('when an agent on an errand to the boss changes course', () => {
  it('heads for the boss when the boss is up and about', () => {
    expect(nextVisit({ boss: at(3, 3), visiting: null, heading: at(9, 9), presented: false })).toEqual({ kind: 'boss', at: at(3, 3) });
  });

  it('keeps going to the desk while the boss is seated', () => {
    expect(nextVisit({ boss: null, visiting: null, heading: at(9, 4), presented: false })).toEqual({ kind: 'stay' });
  });

  it('follows the boss when they walk off', () => {
    expect(nextVisit({ boss: at(8, 3), visiting: at(3, 3), heading: at(3, 4), presented: false })).toEqual({ kind: 'boss', at: at(8, 3) });
  });

  it('stays put while within a tile of the boss (talking), even if the boss shifts a step', () => {
    expect(nextVisit({ boss: at(3, 4), visiting: at(3, 3), heading: at(4, 4), presented: true })).toEqual({ kind: 'stay' });
    expect(nextVisit({ boss: at(4, 3), visiting: at(3, 3), heading: at(3, 4), presented: false })).toEqual({ kind: 'stay' });
  });

  it('goes back to the desk when the boss sits down before they got there', () => {
    expect(nextVisit({ boss: null, visiting: at(3, 3), heading: at(3, 4), presented: false })).toEqual({ kind: 'desk' });
  });

  it('does not walk off to the desk once the report is given', () => {
    expect(nextVisit({ boss: null, visiting: at(3, 3), heading: at(3, 4), presented: true })).toEqual({ kind: 'stay' });
    expect(nextVisit({ boss: at(3, 3), visiting: null, heading: at(9, 4), presented: true })).toEqual({ kind: 'stay' });
  });
});

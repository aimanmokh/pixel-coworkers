import { describe, expect, it } from 'vitest';
import { TILE } from '../src/core/office';
import { BODY_R } from '../src/web/boss-motion';
import type { BossView } from '../src/web/boss-session';
import { bossWalkItems } from '../src/web/iso-boss';
import { sortItems, type Item } from '../src/web/iso-proj';

/** A bookcase four tiles wide, its front along y = 3 (and x = 6). */
const shelf: Item = { depth: 5 + 2 + 0.9, box: [2, 2, 6, 3], draw: () => undefined };

function bossAt(x: number, y: number): Item {
  const pose: BossView['pose'] = { dir: 'down', step: 0, seated: false, arms: 'down', frame: 0, headDown: false, lift: 0, blink: false };
  return bossWalkItems({ x: x * TILE, y: y * TILE + 6, pose, goal: null, prompt: null }, 0)[0]!;
}
const drawnLast = (boss: Item): Item => sortItems([boss, shelf]).at(-1)!;

describe('the boss right up against a tall piece', () => {
  it('is drawn over it all along its front', () => {
    for (let x = 2; x <= 6; x += 0.1) {
      const boss = bossAt(x, 3 + BODY_R);
      expect(drawnLast(boss)).toBe(boss);
    }
  });

  it('is drawn over it at its near end', () => {
    for (let y = 2; y <= 3; y += 0.1) {
      const boss = bossAt(6 + BODY_R, y);
      expect(drawnLast(boss)).toBe(boss);
    }
  });

  it('is hidden by it from behind', () => {
    for (let x = 2; x <= 6; x += 0.1) expect(drawnLast(bossAt(x, 2 - BODY_R))).toBe(shelf);
  });
});

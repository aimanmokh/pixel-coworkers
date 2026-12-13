import { describe, expect, it } from 'vitest';
import { HEART_SCALE, heartMarks, petHearts } from '../src/web/dog-hearts';

const dog = { feet: () => ({ x: 120, y: 100 }), dir: 'down' as const, state: 'sit' as const, petAt: 1000 };
const view = { scale: 3, ox: 10, oy: 20, dpr: 1, width: 800, height: 600 };

describe('pet hearts on the screen layer', () => {
  it('are drawn at twice the screen pixel, like the boss prompt, whatever the zoom', () => {
    expect(HEART_SCALE).toBe(2);
    const marks = heartMarks(dog, view, 1300);
    expect(marks.length).toBeGreaterThan(0);
    expect(marks.every((m) => m.px === 2)).toBe(true);
    expect(heartMarks(dog, { ...view, dpr: 2, scale: 1 }, 1300).every((m) => m.px === 4)).toBe(true);
  });

  it('start over the dog’s head and rise higher than the old scene-sized hearts', () => {
    const [first] = heartMarks(dog, view, 1100);
    const [later] = heartMarks(dog, view, 1900);
    const feetY = view.oy + 100 * view.scale;
    expect(first!.y).toBeLessThan(feetY);
    expect(first!.y - later!.y).toBeGreaterThan(14 * view.scale * 0.5);
  });

  it('are none for a sleeping dog or long after the pet', () => {
    expect(heartMarks({ ...dog, state: 'sleep' }, view, 1300)).toEqual([]);
    expect(heartMarks(dog, view, 5000)).toEqual([]);
    expect(petHearts(1700)).toEqual([]);
  });
});

describe('the boss prompt while the hearts rise', () => {
  it('steps aside for as long as any heart is in the air', async () => {
    const { heartsRising } = await import('../src/web/dog-hearts');
    expect(heartsRising(1000, 1000)).toBe(true);
    expect(heartsRising(1000, 2500)).toBe(true);
    expect(heartsRising(1000, 3000)).toBe(false);
    expect(heartsRising(-Infinity, 3000)).toBe(false);
  });
});

describe('how many hearts', () => {
  it('sends up five, a moment apart, so a pet reads at a glance', () => {
    const counts = [0, 300, 500, 700, 900].map((age) => petHearts(age).length);
    expect(Math.max(...counts)).toBe(5);
  });
});

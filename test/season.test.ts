import { describe, expect, it } from 'vitest';
import { forcedMonth } from '../src/web/preview';
import { seasonOf, streetTreeLook } from '../src/web/season';
import { TREES } from '../src/web/street-layout';

describe('?month= preview', () => {
  it('reads a calendar month 1..12 as the 0-based month', () => {
    expect(forcedMonth('?month=1')).toBe(0);
    expect(forcedMonth('?hour=13&month=10')).toBe(9);
    expect(forcedMonth('?month=12')).toBe(11);
  });
  it('ignores anything that is not a month', () => {
    for (const q of ['', '?month=', '?month=0', '?month=13', '?month=oct', '?month=1.5']) expect(forcedMonth(q)).toBeNull();
  });
});

describe('seasons', () => {
  it('splits the year into meteorological seasons', () => {
    expect([11, 0, 1].map(seasonOf)).toEqual(['winter', 'winter', 'winter']);
    expect([2, 3, 4].map(seasonOf)).toEqual(['spring', 'spring', 'spring']);
    expect([5, 6, 7].map(seasonOf)).toEqual(['summer', 'summer', 'summer']);
    expect([8, 9, 10].map(seasonOf)).toEqual(['autumn', 'autumn', 'autumn']);
  });
});

describe('street trees follow one rule per season', () => {
  const looks = (month: number) => TREES.map((t) => streetTreeLook(month, t.x, t.y));

  it('are all bare in winter, never bare and leafy side by side', () => {
    for (const m of [11, 0, 1]) expect(new Set(looks(m).map((l) => l.sprite))).toEqual(new Set(['iso-tree-bare']));
  });

  it('are all in blossom in spring', () => {
    for (const m of [2, 3, 4]) expect(new Set(looks(m).map((l) => l.sprite))).toEqual(new Set(['iso-tree-blossom']));
  });

  it('are all in leaf in summer, with two canopy shapes for variety and no autumn colour', () => {
    for (const m of [5, 6, 7]) {
      const ls = looks(m);
      expect(ls.every((l) => l.sprite === 'iso-tree' || l.sprite === 'iso-tree-b')).toBe(true);
      expect(ls.some((l) => l.autumn)).toBe(false);
    }
  });

  it('all turn in autumn', () => {
    for (const m of [8, 9, 10]) {
      const ls = looks(m);
      expect(ls.every((l) => l.autumn && l.sprite !== 'iso-tree-bare')).toBe(true);
    }
  });

  it('keep the same canopy shape in summer and autumn', () => {
    expect(looks(6).map((l) => l.sprite)).toEqual(looks(9).map((l) => l.sprite));
  });
});

describe('garden planting follows the season (SITE-03, SITE-07)', () => {
  it('flowers only in spring and summer', async () => {
    const { gardenPlantLook } = await import('../src/web/season');
    for (const m of [3, 4, 5, 6, 7]) expect(gardenPlantLook(m, false), `month ${m}`).toBeNull();
    for (const m of [8, 9, 10, 11, 0, 1]) {
      const look = gardenPlantLook(m, false)!;
      for (const bloom of ['u', 'v', 'M', 'N', 'G', 'H']) expect(look.recolor[bloom], `month ${m} ${bloom}`).toBeDefined();
    }
  });

  it('dulls the greens in winter and frosts them white under snow', async () => {
    const { gardenPlantLook } = await import('../src/web/season');
    const winter = gardenPlantLook(0, false)!;
    const snow = gardenPlantLook(0, true)!;
    expect(winter.recolor.K).toBeDefined();
    expect(snow.recolor.K).toBeDefined();
    const light = (hex: string): number => [1, 3, 5].reduce((a, i) => a + parseInt(hex.slice(i, i + 2), 16), 0);
    expect(light(snow.recolor.K!)).toBeGreaterThan(light(winter.recolor.K!) + 150);
    expect(snow.key).not.toBe(winter.key);
  });
});

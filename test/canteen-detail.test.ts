import { describe, expect, it } from 'vitest';
import {
  BIN_CAPACITY,
  binsFrame,
  CanteenLife,
  coffeeFrame,
  FRIDGE_OPEN_AFTER_MS,
  FRIDGE_OPEN_FOR_MS,
  inBloom,
  isLunch,
  MAX_MUGS,
  microwaveOn,
  OUT_OF_BLOOM,
  parasolOpen,
  planterFrame,
  tableFrame,
  vendingFrame,
} from '../src/web/canteen-life';
import { chairFamily, chairPose, chairRecolor, furnitureSprite } from '../src/web/iso-furniture';
import { railFrame, stringLightPoints } from '../src/web/iso-terrace';
import { FLOORS } from '../src/core/building';
import { SPRITES } from '../src/web/sprites/index';

describe('chairs face the way their sitter does', () => {
  it('turns a four-frame chair to its real side views', () => {
    expect(chairPose('up', 4)).toEqual({ frame: 0, flip: false, back: true });
    expect(chairPose('down', 4)).toEqual({ frame: 1, flip: false, back: false });
    expect(chairPose('right', 4)).toEqual({ frame: 2, flip: false, back: false });
    expect(chairPose('left', 4)).toEqual({ frame: 3, flip: false, back: true });
  });

  it('mirrors a two-frame chair for side seats instead', () => {
    expect(chairPose('right', 2)).toEqual({ frame: 1, flip: true, back: false });
    expect(chairPose('left', 2)).toEqual({ frame: 0, flip: true, back: true });
  });

  it('gives the kitchen chair (canteen, studio, terrace) both side views', () => {
    expect(SPRITES.get('iso-chair-kitchen')!.frames.length).toBe(4);
  });
});

const at = (id: string, where: 'coffee' | 'snack' | 'desk') => ({ id, atCoffee: where === 'coffee', atSnack: where === 'snack' });

describe('the canteen remembers breaks', () => {
  it('opens the fridge for the milk a moment after someone reaches the coffee machine, then shuts it', () => {
    const c = new CanteenLife();
    c.update([at('a', 'desk')], 0, 10);
    c.update([at('a', 'coffee')], 1000, 10);
    expect(c.state(1000).fridgeOpen).toBe(false);
    expect(c.state(1000 + FRIDGE_OPEN_AFTER_MS + 10).fridgeOpen).toBe(true);
    expect(c.state(1000 + FRIDGE_OPEN_AFTER_MS + FRIDGE_OPEN_FOR_MS + 10).fridgeOpen).toBe(false);
  });

  it('keeps the fridge shut while nobody new comes for coffee', () => {
    const c = new CanteenLife();
    c.update([at('a', 'desk')], 0, 10);
    expect(c.state(5000).fridgeOpen).toBe(false);
  });

  it('leaves a mug on the counter after each coffee, up to a few', () => {
    const c = new CanteenLife();
    for (let i = 0; i < MAX_MUGS + 3; i++) {
      c.update([at('a', 'coffee')], i * 2, 10);
      c.update([at('a', 'desk')], i * 2 + 1, 10);
    }
    expect(c.state(100).mugs).toBe(MAX_MUGS);
  });

  it('fills the bins with breaks, and the night cleaners clear mugs and bins before morning', () => {
    const c = new CanteenLife();
    for (let i = 0; i < BIN_CAPACITY; i++) {
      c.update([at(`p${i}`, 'snack')], i * 2, 13);
      c.update([at(`p${i}`, 'desk')], i * 2 + 1, 13);
    }
    expect(c.state(100).binsFull).toBe(true);
    c.update([], 200, 4.5);
    expect(c.state(200)).toMatchObject({ mugs: 0, binsFull: false });
  });

  it('knows lunch hour and when the parasol is up', () => {
    expect(isLunch(12.5)).toBe(true);
    expect(isLunch(15)).toBe(false);
    expect(parasolOpen(13, 'clear')).toBe(true);
    expect(parasolOpen(13, 'rain')).toBe(true);
    expect(parasolOpen(13, 'snow')).toBe(false);
    expect(parasolOpen(22, 'clear')).toBe(false);
  });
});

describe('terrace chairs', () => {
  it('are aluminium outdoors and keep their own finish indoors', () => {
    expect(chairRecolor({ name: 'Terrace', rect: { x: 0, y: 0, w: 1, h: 1 }, outdoor: true, floor: '', colour: '' })).toBeDefined();
    expect(chairRecolor({ name: 'Canteen', rect: { x: 0, y: 0, w: 1, h: 1 }, floor: '', colour: '' })).toBeUndefined();
  });
});

describe('canteen objects show their state', () => {
  it('brews with steam only while someone is at the machine, and the microwave runs at lunch', () => {
    expect(coffeeFrame(false, 0)).toBe(0);
    expect([coffeeFrame(true, 0), coffeeFrame(true, 500)].sort()).toEqual([1, 2]);
    expect(microwaveOn(12.5, 2, false, 1000)).toBe(true);
    expect(microwaveOn(12.5, 0, false, 1000)).toBe(false);
    expect(microwaveOn(16, 2, true, 1000)).toBe(false);
  });

  it('flickers the snack machine only now and then', () => {
    const dim = Array.from({ length: 700 }, (_, i) => vendingFrame(i * 100)).filter((f) => f === 1).length;
    expect(dim).toBeGreaterThan(0);
    expect(dim).toBeLessThan(35);
  });

  it('lays the tables differently, and serves trays to the occupied ones at lunch', () => {
    expect(new Set([32, 35, 38].map((x) => tableFrame(x, 10, false, false))).size).toBe(2);
    expect(tableFrame(32, 10, true, true)).toBe(0);
    expect(tableFrame(32, 10, true, false)).not.toBe(0);
    expect(tableFrame(32, 10, false, true)).not.toBe(0);
  });

  it('gives the canteen food-waste bins that fill up', () => {
    expect(binsFrame(false, true)).toBe(0);
    expect(binsFrame(true, false)).toBe(1);
    expect(binsFrame(true, true)).toBe(2);
  });

  it('blooms planters in spring and summer and caps them with snow', () => {
    expect(planterFrame(40, 2, false)).toBeLessThan(3);
    expect(planterFrame(40, 2, true)).toBeGreaterThanOrEqual(3);
    expect(inBloom(5)).toBe(true);
    expect(inBloom(11)).toBe(false);
  });
});

describe('festoon lights on the pergola', () => {
  it('hang inside the pergola, under its beams, sagging toward the middle', () => {
    const strands = stringLightPoints(37, 2, 4, 3);
    expect(strands).toHaveLength(3);
    for (const strand of strands) {
      for (const b of strand) {
        // Clamped under the roof, a little in from its ends (BACK-06)
        expect(b.x).toBeGreaterThanOrEqual(37.2);
        expect(b.x).toBeLessThanOrEqual(40.8 + 1e-9);
        expect(b.y).toBeGreaterThan(2);
        expect(b.y).toBeLessThan(5);
        expect(b.h).toBeLessThanOrEqual(44);
      }
      const mid = strand[Math.floor(strand.length / 2)]!;
      expect(mid.h).toBeLessThan(strand[0]!.h);
    }
  });
});

describe('terrace railings', () => {
  it('close the start of a run and post its end', () => {
    expect(railFrame(false, true)).toBe(1);
    expect(railFrame(true, true)).toBe(0);
    expect(railFrame(true, false)).toBe(2);
  });
});

describe('canteen tables (round 2: no picnic benches indoors)', () => {
  it('are café tables with a kitchen chair at every seat, in each of the table states', () => {
    const plan = FLOORS[0]!;
    const tables = plan.furniture.filter((f) => f.kind === 'canteenTable');
    expect(tables.length).toBeGreaterThan(0);
    for (const t of tables) {
      const sprite = furnitureSprite(t)!;
      expect(sprite).toMatch(/^iso-cafe-table-/);
      expect(SPRITES.get(sprite)!.frames).toHaveLength(3);
      const around = plan.seats.filter((s) => s.x >= t.rect.x && s.x < t.rect.x + t.rect.w && Math.abs(s.y - t.rect.y) === 1);
      expect(around).toHaveLength(2 * t.rect.w);
    }
    expect(chairFamily(plan.rooms.find((r) => r.name === 'Canteen'))).toBe('iso-chair-kitchen');
  });
});

describe('seasonal recolours', () => {
  it('map palette keys to real colours', () => {
    for (const v of Object.values(OUT_OF_BLOOM)) expect(v).toMatch(/^#[0-9a-f]{6}$/i);
  });
});

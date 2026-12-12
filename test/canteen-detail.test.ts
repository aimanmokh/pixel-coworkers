import { describe, expect, it } from 'vitest';
import { BIN_CAPACITY, CanteenLife, FRIDGE_OPEN_AFTER_MS, FRIDGE_OPEN_FOR_MS, isLunch, MAX_MUGS, parasolOpen } from '../src/web/canteen-life';
import { chairPose, chairRecolor } from '../src/web/iso-furniture';
import { SPRITES } from '../src/web/sprites/index';

describe('chairs face the way their sitter does', () => {
  it('turns a chair to face left or right when the sprite has side frames', () => {
    expect(chairPose('up', 4)).toEqual({ frame: 0, front: true });
    expect(chairPose('down', 4)).toEqual({ frame: 1, front: false });
    expect(chairPose('right', 4)).toEqual({ frame: 2, front: false });
    expect(chairPose('left', 4)).toEqual({ frame: 3, front: true });
  });

  it('falls back to the front view for side seats when a chair has only two frames', () => {
    expect(chairPose('right', 2)).toEqual({ frame: 1, front: false });
    expect(chairPose('left', 2)).toEqual({ frame: 1, front: false });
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

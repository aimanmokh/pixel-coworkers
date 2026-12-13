import { describe, expect, it } from 'vitest';
import type { Furniture } from '../src/core/office';
import { expandPiece, type PlacedPiece } from '../src/core/pieces';
import { deskView, furnitureSprite, runAxis, turnedLook } from '../src/web/iso-furniture';
import { FURNI_PALETTE } from '../src/web/sprites/furni-palette';

const main = (p: PlacedPiece): Furniture => expandPiece(p).furniture[0]!;
const at = (kind: PlacedPiece['kind'], more: Partial<PlacedPiece> = {}): Furniture => main({ kind, x: 4, y: 4, ...more });

describe('the renderer picks the sprite for the side a turned piece shows', () => {
  it('keeps every unturned piece on the sprite it had', () => {
    expect(furnitureSprite(at('desk'))).toBe('iso-desk');
    expect(furnitureSprite(at('deskBack'))).toBe('iso-desk-back');
    expect(furnitureSprite(at('sofa', { w: 1, h: 3 }))).toBe('iso-sofa-side');
    expect(furnitureSprite(at('tvStand', { w: 1, h: 3 }))).toBe('iso-boardroom-display');
    expect(furnitureSprite(at('tvStand', { w: 1, h: 2 }))).toBe('iso-tv-stand');
    expect(furnitureSprite(at('table', { w: 6, h: 2 }))).toBe('iso-boardroom-table');
    expect(furnitureSprite(at('canteenTable', { w: 3, h: 1 }))).toBe('iso-cafe-table-3');
    expect(furnitureSprite(at('pod'))).toBe('iso-pod5-back');
    expect(furnitureSprite(at('pod', { w: 4, h: 4 }))).toBe('iso-round-pod-back');
    expect(furnitureSprite(at('whiteboard'))).toBeUndefined();
    expect(turnedLook(at('desk'))).toBeUndefined();
  });

  it('keeps a filing row end-on drawn from its x-long sprite mirrored, its grey faces swapped back', () => {
    const t = turnedLook(at('archiveRow', { w: 1, h: 4 }));
    expect(t).toMatchObject({ flip: true, dx: 1 });
    expect(t!.recolor).toMatchObject({ h: FURNI_PALETTE.i, i: FURNI_PALETTE.h });
  });

  it('shows a desk turned away from its back view, and one turned sideways mirrored', () => {
    expect(furnitureSprite(at('desk', { rot: 180 }))).toBe('iso-desk-back');
    expect(deskView(at('desk', { rot: 180 }))).toBe('deskBack');
    expect(deskView(at('deskBack', { rot: 180 }))).toBe('desk');
    expect(furnitureSprite(at('desk', { rot: 270 }))).toBe('iso-desk');
    expect(turnedLook(at('desk', { rot: 270 }))).toMatchObject({ flip: true });
    expect(furnitureSprite(at('desk', { rot: 90 }))).toBe('iso-desk-back');
  });

  it('swaps the light over a finish recolour, so a white desk stays white when mirrored', () => {
    const white = { m: '#fbf6ee', n: '#efe6d6', p: '#ddd0bb', q: '#bfb09a' };
    const t = turnedLook(at('desk', { rot: 270 }), white)!;
    expect(t.recolor).toMatchObject({ m: white.m, n: white.p, p: white.n, q: white.q });
  });

  it('shows back views for the kit turned 180', () => {
    for (const [kind, sprite] of [['fridge', 'iso-fridge-back'], ['bookcase', 'iso-bookcase-back'], ['armchair', 'iso-armchair-back'], ['coffee', 'iso-coffee-counter-back'], ['sofa', 'iso-sofa-back']] as const) {
      expect(furnitureSprite(at(kind, { rot: 180 })), kind).toBe(sprite);
    }
  });

  it('lays runs of segments along their own sprite\'s axis', () => {
    expect(runAxis('iso-cabinet')).toBe('y');
    expect(runAxis('iso-cabinet-back')).toBe('x');
    expect(runAxis('iso-bench')).toBe('x');
    expect(runAxis('iso-glass')).toBe('y');
  });
});

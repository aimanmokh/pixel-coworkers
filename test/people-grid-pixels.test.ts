import { describe, expect, it } from 'vitest';
import { gridPixels } from '../src/web/people/draw';

describe('a composed person as raw pixels', () => {
  it('writes opaque RGBA for each coloured cell and leaves the rest transparent', () => {
    const px = gridPixels([[null, '#ff8000'], ['#0000ff', null]], 2, 2)!;
    expect([...px]).toEqual([0, 0, 0, 0, 255, 128, 0, 255, 0, 0, 255, 255, 0, 0, 0, 0]);
  });

  it('gives up on a colour that is not plain #rrggbb, so the caller can paint it the slow way', () => {
    expect(gridPixels([['rgba(1,2,3,0.5)']], 1, 1)).toBeNull();
  });
});

import { describe, expect, it } from 'vitest';
import { opaqueBounds, packHeadCrop, portraitCrop, portraitKey, PORTRAIT_PX, PortraitCache } from '../src/web/people/portrait-crop';

describe('portrait crop of a built-in person', () => {
  it('takes a 16 px square of head and shoulders from the head box at rest', () => {
    expect(portraitCrop([5, 5])).toEqual({ x: 4, y: 3, w: 16, h: 16 });
  });

  it('stays inside the 24x32 frame when the head sits at an edge', () => {
    const r = portraitCrop([0, 0]);
    expect(r).toEqual({ x: 0, y: 0, w: 16, h: 16 });
    expect(portraitCrop([20, 30])).toEqual({ x: 8, y: 16, w: 16, h: 16 });
  });

  it('is shown at a crisp 2x', () => {
    expect(PORTRAIT_PX).toBe(32);
  });
});

describe('portrait crop of a pack frame', () => {
  const rgba = (w: number, h: number, on: (x: number, y: number) => boolean): Uint8ClampedArray => {
    const px = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (on(x, y)) px[(y * w + x) * 4 + 3] = 255;
    return px;
  };

  it('finds the drawn pixels of a frame', () => {
    expect(opaqueBounds(rgba(8, 8, (x, y) => x >= 2 && x <= 5 && y >= 1 && y <= 6), 8, 8)).toEqual({ x: 2, y: 1, w: 4, h: 6 });
  });

  it('gives null for an empty frame', () => {
    expect(opaqueBounds(rgba(4, 4, () => false), 4, 4)).toBeNull();
  });

  it('takes a square from the top of the figure, centred, about the top 45 percent, snapped to a power of two so it scales crisply', () => {
    expect(packHeadCrop({ x: 10, y: 4, w: 20, h: 40 })).toEqual({ x: 12, y: 4, w: 16, h: 16 });
    expect(packHeadCrop({ x: 4, y: 2, w: 16, h: 27 })).toEqual({ x: 4, y: 2, w: 16, h: 16 });
    expect(packHeadCrop({ x: 0, y: 0, w: 64, h: 140 })).toEqual({ x: 0, y: 0, w: 64, h: 64 });
  });

  it('keeps the square centred on a narrow figure and never under 4 px', () => {
    expect(packHeadCrop({ x: 0, y: 0, w: 6, h: 40 })).toEqual({ x: -5, y: 0, w: 16, h: 16 });
    expect(packHeadCrop({ x: 3, y: 3, w: 2, h: 2 })).toEqual({ x: 2, y: 3, w: 4, h: 4 });
  });
});

describe('portrait cache key', () => {
  it('keys built-in people by their look', () => {
    expect(portraitKey('look-a', null)).toBe('built-in|look-a');
  });

  it('keys pack people by pack and variant, whatever their look', () => {
    expect(portraitKey('look-a', { id: 'cats', variant: 2 })).toBe('pack|cats|2');
    expect(portraitKey('look-b', { id: 'cats', variant: 2 })).toBe('pack|cats|2');
  });
});

describe('portrait cache', () => {
  it('renders each key once and reuses it', () => {
    const cache = new PortraitCache(10);
    let made = 0;
    const make = (): string => `img${++made}`;
    expect(cache.get('a', make)).toBe('img1');
    expect(cache.get('a', make)).toBe('img1');
    expect(made).toBe(1);
  });

  it('remembers a failed render as null, so the plain swatch shows and nothing retries every frame', () => {
    const cache = new PortraitCache(10);
    let tries = 0;
    const boom = (): string => {
      tries++;
      throw new Error('no body');
    };
    expect(cache.get('a', boom)).toBeNull();
    expect(cache.get('a', boom)).toBeNull();
    expect(tries).toBe(1);
    expect(cache.failures()).toEqual(['a: no body']);
  });

  it('drops the oldest entry past its limit', () => {
    const cache = new PortraitCache(2);
    let made = 0;
    const make = (): string => `img${++made}`;
    cache.get('a', make);
    cache.get('b', make);
    cache.get('c', make);
    expect(cache.size()).toBe(2);
    expect(cache.get('a', make)).toBe('img4');
  });
});

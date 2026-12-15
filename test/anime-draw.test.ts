import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { animeCacheSize, animeHead, animePortrait, drawAnime } from '../src/web/anime/draw';
import { Lru } from '../src/web/anime/lru';
import { ANIME_PRESETS } from '../src/web/anime/presets';
import { quantise } from '../src/web/anime/quantise';
import { ANIME_STILL, type AnimeLook, type AnimeState } from '../src/web/anime/types';

const look = ANIME_PRESETS[0]!;
const at = (over: Partial<AnimeState>): AnimeState => ({ ...ANIME_STILL, ...over });

const made = { canvases: 0, reads: 0 };
const drawn: unknown[][] = [];
const ctx = {
  imageSmoothingEnabled: true,
  drawImage: (...args: unknown[]) => void drawn.push(args),
  putImageData: () => undefined,
  getImageData: () => void made.reads++,
} as unknown as CanvasRenderingContext2D;

beforeAll(() => {
  vi.stubGlobal('document', {
    createElement: () => {
      made.canvases++;
      return { width: 0, height: 0, getContext: () => ctx, toDataURL: () => `data:image/png;${made.canvases}` };
    },
  });
  vi.stubGlobal('ImageData', class { constructor(readonly data: Uint8ClampedArray) {} });
});
afterAll(() => void vi.unstubAllGlobals());
beforeEach(() => void (drawn.length = 0));

describe('drawing an anime person', () => {
  it('lands the feet on the floor position', () => {
    drawAnime(ctx, look, ANIME_STILL, 100.4, 200.6);
    expect(drawn.at(-1)!.slice(1)).toEqual([88, 168]);
  });

  it('draws a known state with one drawImage and no new canvas, never reading back', () => {
    drawAnime(ctx, look, at({ body: 41 }), 0, 0);
    const before = made.canvases;
    drawn.length = 0;
    drawAnime(ctx, look, at({ body: 39, tick: 7 }), 0, 0);
    expect(made.canvases).toBe(before);
    expect(drawn).toHaveLength(1);
    expect(made.reads).toBe(0);
  });

  it('re-uses the head under a new body and the body under a new head', () => {
    drawAnime(ctx, look, at({ body: 200 }), 0, 0);
    const a = animeCacheSize();
    drawAnime(ctx, look, at({ body: 200, pose: 'cheer' }), 0, 0);
    const b = animeCacheSize();
    expect([b.heads - a.heads, b.bodies - a.bodies]).toEqual([0, 1]);
    drawAnime(ctx, look, at({ body: 200, mood: 'happy' }), 0, 0);
    expect(animeCacheSize().bodies).toBe(b.bodies);
  });

  it('keeps the cache bounded', () => {
    const lru = new Lru<number>(3);
    for (const k of ['a', 'b', 'c', 'a', 'd']) lru.get(k, () => 1);
    expect(lru.size).toBe(3);
    const remake = vi.fn(() => 2);
    expect(lru.get('a', remake)).toBe(1);
    lru.get('b', remake);
    expect(remake).toHaveBeenCalledTimes(1);
  });

  it('gives the head above the feet, lower for women and in a bow', () => {
    const tall = animeHead(ANIME_STILL, look);
    const woman = animeHead(ANIME_STILL, ANIME_PRESETS[3]!);
    expect(tall.top).toBeLessThan(tall.y);
    expect(woman.y).toBe(tall.y + 1);
    const bow = animeHead(at({ pose: 'bow', body: 90 }), look);
    expect(bow.x).toBeGreaterThan(0);
    expect(bow.y).toBeGreaterThan(tall.y);
  });

  it('makes a portrait once per look and mood', () => {
    expect(animePortrait(look)).toBe(animePortrait({ ...look } as AnimeLook));
    expect(animePortrait(look, 'happy')).not.toBe(animePortrait(look));
  });
});

describe('rounding a state', () => {
  it('snaps angles to 5 degrees and wraps the body', () => {
    expect(quantise(look, at({ body: 358, turn: -99 }))).toMatchObject({ body: 0, turn: -85 });
    expect(quantise(look, at({ body: -90 })).body).toBe(270);
  });
  it('wraps the walk and the arm loop, and ignores ticks when standing', () => {
    expect(quantise(look, at({ phase: 0.99 })).phase).toBe(0);
    expect(quantise(look, at({ pose: 'sit-type', tick: 5 })).tick).toBe(1);
    expect(quantise(look, at({ tick: 5 })).tick).toBe(0);
  });
});

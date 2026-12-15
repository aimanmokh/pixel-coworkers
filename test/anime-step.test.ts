import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AnimeFigure } from '../src/web/anime/draw';
import { Lru } from '../src/web/anime/lru';
import { ANIME_PRESETS } from '../src/web/anime/presets';
import { ANIME_STILL } from '../src/web/anime/types';
import { animeLookFor } from '../src/web/anime-life/engine';
import { AnimeLife } from '../src/web/anime-life/office-life';
import { lead } from './helpers/anime-people';

const STEP = 56;

describe('pixel-art frames of movement', () => {
  /** A second of walking drawn 60 times a second: how many different states it took. */
  function stamps(stepMs: number, sid = 'a'): Set<number> {
    const life = new AnimeLife(animeLookFor, undefined, () => false, stepMs);
    const a = lead(sid, { x: 100, y: 100, dir: 'right' });
    a.walking = true;
    const seen = new Set<number>();
    for (let i = 1; i <= 60; i++) {
      a.x += 1.17;
      life.stateOf(a, a.pose(), (i * 1000) / 60);
      seen.add(life.stampOf(sid));
    }
    return seen;
  }

  it('gives each person about 18 new states a second', () => {
    expect(stamps(STEP).size).toBeGreaterThanOrEqual(16);
    expect(stamps(STEP).size).toBeLessThanOrEqual(20);
    expect(stamps(0).size).toBe(60);
  });

  it('not everybody at the same moment', () => {
    expect([...stamps(STEP, 'a')]).not.toEqual([...stamps(STEP, 'b')]);
  });

  it('walks as far through the cycle as without them', () => {
    const phase = (stepMs: number): number => {
      const life = new AnimeLife(animeLookFor, undefined, () => false, stepMs);
      const a = lead('a', { x: 100, y: 100, dir: 'right' });
      a.walking = true;
      let total = 0;
      let last = 0;
      for (let i = 1; i <= 120; i++) {
        a.x += 1;
        const p = life.stateOf(a, a.pose(), (i * 1000) / 60).phase ?? 0;
        total += (p - last + 1) % 1;
        last = p;
      }
      return total;
    };
    expect(Math.abs(phase(STEP) - phase(0))).toBeLessThan(0.15);
  });
});

describe('the pictures of people', () => {
  let made = 0;
  let painted = 0;
  beforeEach(() => {
    made = 0;
    painted = 0;
    vi.stubGlobal('ImageData', class {});
    vi.stubGlobal('document', { createElement: () => (made++, { width: 0, height: 0, getContext: () => ({ putImageData: () => painted++ }) }) });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('are used again while nothing about the person changes', () => {
    const drawn: unknown[] = [];
    const ctx = { drawImage: (image: unknown) => drawn.push(image) } as unknown as CanvasRenderingContext2D;
    const figure = new AnimeFigure();
    const look = { ...ANIME_PRESETS[0]!, key: 'kept' };
    for (let i = 0; i < 10; i++) figure.draw(ctx, look, ANIME_STILL, 1, i, 0);
    expect(painted).toBe(1);
    figure.draw(ctx, look, { ...ANIME_STILL, body: 90 }, 2, 0, 0);
    expect(painted).toBe(2);
    expect(drawn).toHaveLength(11);
    expect(drawn[10]).not.toBe(drawn[0]);
  });

  it('a person whose picture was painted over gets theirs back', () => {
    const images: { who?: string }[] = [];
    const ctx = { drawImage: (image: { who?: string }) => images.push(image) } as unknown as CanvasRenderingContext2D;
    const still = new AnimeFigure();
    const other = new AnimeFigure();
    const look = { ...ANIME_PRESETS[0]!, key: 'still' };
    still.draw(ctx, look, ANIME_STILL, 1, 0, 0);
    for (let i = 0; i < 1600; i++) other.draw(ctx, { ...ANIME_PRESETS[1]!, key: `other-${i}` }, ANIME_STILL, i, 0, 0);
    const before = painted;
    still.draw(ctx, look, ANIME_STILL, 1, 0, 0);
    expect(painted).toBe(before + 1);
    expect(made).toBeLessThanOrEqual(1500);
  });
});

describe('the cache', () => {
  it('hands the oldest entry back to be used again', () => {
    const cache = new Lru<{ name: string }>(2);
    const spares: (string | undefined)[] = [];
    const get = (name: string): void => void cache.get(name, (spare) => (spares.push(spare?.name), { name }));
    ['a', 'b', 'a', 'c', 'd'].forEach(get);
    expect(spares).toEqual([undefined, undefined, 'b', 'a']);
    expect(cache.size).toBe(2);
  });
});

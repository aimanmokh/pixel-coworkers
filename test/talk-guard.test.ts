import { describe, expect, it } from 'vitest';
import { GUARD_MS, guardAfterLetGo, routeKey, type KeyLike, type TypingGuard } from '../src/web/talk-guard';

const key = (k: string, mods: Partial<KeyLike> = {}): KeyLike => ({ key: k, ctrlKey: false, metaKey: false, altKey: false, ...mods });

describe('typing guard after the talk box closes by itself', () => {
  it('lets every key through when no box closed by itself', () => {
    expect(routeKey(null, key('w'), 0)).toEqual({ swallow: false, guard: null });
  });

  it('swallows the letters still being typed, so WASD does not walk the boss', () => {
    let g: TypingGuard | null = guardAfterLetGo(1000);
    for (const [k, t] of [['w', 1050], ['a', 1200], ['s', 1500], ['d', 1800]] as const) {
      const r = routeKey(g, key(k), t);
      expect(r.swallow).toBe(true);
      g = r.guard;
    }
  });

  it('keeps swallowing while the typing goes on past the first 400 ms', () => {
    let g: TypingGuard | null = guardAfterLetGo(0);
    for (let t = 100; t <= 2000; t += 150) {
      const r = routeKey(g, key('e'), t);
      expect(r.swallow).toBe(true);
      g = r.guard;
    }
  });

  it('swallows space, Backspace and Enter as part of the typing', () => {
    const g = guardAfterLetGo(0);
    for (const k of [' ', 'Backspace', 'Enter']) expect(routeKey(g, key(k), 100).swallow).toBe(true);
  });

  it('ends after a pause in the typing', () => {
    const g = guardAfterLetGo(0);
    const r = routeKey(g, key('w'), GUARD_MS + 1);
    expect(r).toEqual({ swallow: false, guard: null });
  });

  it('ends at once on a non-text key such as an arrow or Escape', () => {
    for (const k of ['ArrowUp', 'Escape', 'Tab']) {
      expect(routeKey(guardAfterLetGo(0), key(k), 50)).toEqual({ swallow: false, guard: null });
    }
  });

  it('lets shortcuts with Ctrl, Meta or Alt through and ends the guard', () => {
    expect(routeKey(guardAfterLetGo(0), key('c', { ctrlKey: true }), 50)).toEqual({ swallow: false, guard: null });
    expect(routeKey(guardAfterLetGo(0), key('v', { metaKey: true }), 50)).toEqual({ swallow: false, guard: null });
  });

  it('lets Shift be pressed on its own without ending the guard', () => {
    const r = routeKey(guardAfterLetGo(0), key('Shift'), 50);
    expect(r.swallow).toBe(false);
    expect(routeKey(r.guard, key('W'), 100).swallow).toBe(true);
  });
});

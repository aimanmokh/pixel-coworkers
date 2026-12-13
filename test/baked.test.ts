import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { clearBaked, drawBaked } from '../src/web/baked';

interface FakeCanvas { width: number; height: number; painted: number; getContext(): { translate(x: number, y: number): void; moved: [number, number] | null } }

let made: FakeCanvas[] = [];

beforeEach(() => {
  made = [];
  (globalThis as { document?: unknown }).document = {
    createElement: () => {
      const c: FakeCanvas = { width: 0, height: 0, painted: 0, getContext: () => ctx };
      const ctx = { moved: null as [number, number] | null, translate(x: number, y: number) { ctx.moved = [x, y]; } };
      made.push(c);
      return c;
    },
  };
  clearBaked();
});
afterEach(() => delete (globalThis as { document?: unknown }).document);

function target(): { drawn: Array<[unknown, number, number]>; drawImage(c: unknown, x: number, y: number): void } {
  const drawn: Array<[unknown, number, number]> = [];
  return { drawn, drawImage: (c, x, y) => void drawn.push([c, x, y]) };
}

const bounds = { x0: 10.4, y0: 20.9, x1: 30.1, y1: 41 };

describe('pixel drawings baked once and stamped every frame', () => {
  it('paints into its own canvas once per key, then only blits', () => {
    const t = target();
    let paints = 0;
    for (let i = 0; i < 3; i++) drawBaked(t as unknown as CanvasRenderingContext2D, 'board', bounds, () => void paints++);
    expect(paints).toBe(1);
    expect(t.drawn).toHaveLength(3);
    expect(t.drawn[0]!.slice(1)).toEqual([10, 20]);
  });

  it('sizes the canvas to whole pixels round the bounds and paints in the same coordinates', () => {
    const t = target();
    drawBaked(t as unknown as CanvasRenderingContext2D, 'k', bounds, () => undefined);
    expect([made[0]!.width, made[0]!.height]).toEqual([22, 22]);
    expect(made[0]!.getContext().moved).toEqual([-10, -20]);
  });

  it('paints again when the key changes, and keeps different places apart', () => {
    const t = target();
    let paints = 0;
    const ctx = t as unknown as CanvasRenderingContext2D;
    drawBaked(ctx, 'a', bounds, () => void paints++);
    drawBaked(ctx, 'b', bounds, () => void paints++);
    drawBaked(ctx, 'a', { ...bounds, x0: 50, x1: 60 }, () => void paints++);
    expect(paints).toBe(3);
  });

  it('forgets the oldest drawings past its limit', () => {
    const t = target();
    let paints = 0;
    const ctx = t as unknown as CanvasRenderingContext2D;
    for (let i = 0; i < 700; i++) drawBaked(ctx, `k${i}`, bounds, () => void paints++);
    drawBaked(ctx, 'k0', bounds, () => void paints++);
    expect(paints).toBe(701);
  });
});

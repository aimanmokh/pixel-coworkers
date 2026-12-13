import { afterEach, describe, expect, it } from 'vitest';
import { applyDoc } from '../src/core/building';
import { defaultDoc } from '../src/core/layout-doc';
import { docPlan } from '../src/core/layout-doc/world';
import { CachedLayer, groundKey } from '../src/web/ground-layer';
import { setPreviewPlan } from '../src/web/shown-plan';

/** A canvas stand-in: counts the readback context it was asked for and every paint. */
function fakeCanvas(): { canvas: { width: number; height: number; getContext: (kind: string, opts?: { willReadFrequently?: boolean }) => unknown }; asked: unknown[] } {
  const asked: unknown[] = [];
  const g = { clearRect: () => undefined };
  return { canvas: { width: 0, height: 0, getContext: (_k, opts) => (asked.push(opts), g) }, asked };
}

describe('editing does not repaint the ground (QA-07, QA-47)', () => {
  afterEach(() => {
    setPreviewPlan(null);
    applyDoc(defaultDoc());
  });

  it('the ground key ignores the editor draft and follows the live office', () => {
    applyDoc(defaultDoc());
    const before = groundKey('t');
    setPreviewPlan(docPlan({ ...defaultDoc(), furniture: defaultDoc().furniture.slice(1) }));
    expect(groundKey('t')).toBe(before);
    applyDoc(defaultDoc());
    expect(groundKey('t')).not.toBe(before);
  });

  it('repaints only when its key changes, on a context made for readback', () => {
    const { canvas, asked } = fakeCanvas();
    const layer = new CachedLayer(() => canvas as unknown as HTMLCanvasElement, { willReadFrequently: true });
    let paints = 0;
    const draw = { drawImage: () => undefined } as unknown as CanvasRenderingContext2D;
    layer.draw(draw, 'a', () => void (paints += 1));
    layer.draw(draw, 'a', () => void (paints += 1));
    layer.draw(draw, 'b', () => void (paints += 1));
    expect(paints).toBe(2);
    expect(asked[0]).toEqual({ willReadFrequently: true });
  });
});

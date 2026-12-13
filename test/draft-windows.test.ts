import { afterEach, describe, expect, it } from 'vitest';
import { applyDoc, applyPlan, insideFloor } from '../src/core/building';
import { MAIN } from '../src/core/floors/main';
import { defaultDoc, type LayoutDoc } from '../src/core/layout-doc';
import { DraftPreview } from '../src/web/editor-ui/live-office';
import { leftWindowAt } from '../src/web/iso-shell';
import { LayoutLive } from '../src/web/layout-live';
import { setPreviewPlan } from '../src/web/shown-plan';

const westRows = (): number[] => Array.from({ length: 48 }, (_, y) => y).filter((y) => insideFloor(1, y) && leftWindowAt(1, y));
const withWest = (doc: LayoutDoc, y: number): LayoutDoc => ({ ...doc, windows: [...doc.windows, { x: doc.footprint[0]!.x, y, len: 2, side: 'west' }] });

describe('window-only changes are drawn (QA-05)', () => {
  afterEach(() => {
    setPreviewPlan(null);
    applyPlan(MAIN);
  });

  it('the editor preview draws the draft west windows before they are saved', () => {
    applyDoc(defaultDoc());
    const at = westRows()[0]!;
    const p = new DraftPreview();
    p.preview(withWest(defaultDoc(), at));
    expect(westRows()).toEqual([at, at + 1]);
    p.preview(null);
    p.dispose();
    expect(westRows()).not.toEqual([at, at + 1]);
  });

  it('Try it and Save put a window-only change live', () => {
    const applied: LayoutDoc[] = [];
    const live = new LayoutLive({ fetchDoc: async () => null, apply: (doc) => applied.push(doc), notice: () => undefined });
    live.show(defaultDoc(), 'default', 'default');
    live.show(withWest(defaultDoc(), 10), 'draft', 'default');
    expect(applied).toHaveLength(2);
  });
});

import { afterEach, describe, expect, it } from 'vitest';
import { applyDoc, applyPlan, insideFloor } from '../src/core/building';
import { MAIN } from '../src/core/floors/main';
import { defaultDoc } from '../src/core/layout-doc';
import { leftWindowAt } from '../src/web/iso-shell';

describe('windows in the tall left wall', () => {
  afterEach(() => applyPlan(MAIN));

  it('keeps the bay rhythm for a document without west windows', () => {
    const rows = (): number[] => Array.from({ length: 48 }, (_, y) => y).filter((y) => insideFloor(1, y) && leftWindowAt(1, y));
    const bays = rows();
    applyDoc(defaultDoc());
    expect(rows()).toEqual(bays);
  });

  it("draws exactly the document's west windows when it has them", () => {
    const rowsNow = (): number[] => Array.from({ length: 48 }, (_, y) => y).filter((y) => insideFloor(1, y) && leftWindowAt(1, y));
    const at = rowsNow()[0]!;
    const doc = defaultDoc();
    applyDoc({ ...doc, windows: [...doc.windows, { x: doc.footprint[0]!.x, y: at, len: 1, side: 'west' }] });
    const rows = rowsNow();
    expect(rows).toEqual([at]);
    expect(rows.length).toBeGreaterThan(0);
  });
});
